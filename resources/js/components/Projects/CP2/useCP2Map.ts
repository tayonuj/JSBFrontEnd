import { ref, watch } from "vue";
import {
    cp4PaletteHex,
    getCP4SupportMixColorMap,
} from "./cp4SupportMixColors";

const DISTRICT_VARIANTS: Record<string, string[]> = {
    ampara: ["Ampara"],
    batticaloa: ["Batticaloa", "Batticoloa"],
    kurunegala: ["Kurunegala", "kurunegala"],
    puttalam: ["Puttalam"],
    trincomalee: ["Trincomalee"],
};

const BENEFICIARY_VALUE_FIELD_BY_GENDER: Record<string, string> = {
    all: "Total",
    male: "Male",
    female: "Female",
};

const normalizeText = (value: unknown) =>
    String(value ?? "")
        .trim()
        .replace(/\s+/g, " ");

const normalizeTechnologyLabel = (value: unknown) =>
    normalizeText(value).replace(/Bcakpack Sprayer/gi, "Backpack Sprayer");

const normalizeName = (value: unknown) => normalizeText(value).toLowerCase();

const normalizeTechnologyName = (value: unknown) =>
    normalizeTechnologyLabel(value).toLowerCase();

const slugify = (value: unknown) =>
    normalizeText(value)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

const parseNumber = (value: unknown) => {
    const parsed = Number(String(value ?? "").replace(/,/g, "").trim());
    return Number.isFinite(parsed) ? parsed : 0;
};

const canonicalDistrictName = (value: unknown) => {
    const normalized = normalizeName(value);

    if (normalized === "batticoloa") return "Batticaloa";
    if (normalized === "kurunegala") return "Kurunegala";

    return normalizeText(value);
};

export function useCP2Map(props: any, currentDistrict: any) {
    const BENEFICIARY_WFS_URL =
        "/api/v1/geoserver/wfs";
    const BOUNDARY_WFS_URL =
        "/api/v1/geoserver/wfs";
    const DSD_BOUNDARY_WFS_URL =
        "/api/v1/geoserver/wfs";
    const BENEFICIARY_LAYER_NAME = "UNDP:JSB2";
    const DEFAULT_MAP_CENTER: [number, number] = [7.9, 80.6];
    const DEFAULT_MAP_BOUNDS: [[number, number], [number, number]] = [
        [6.8, 79.8],
        [9.8, 81.9],
    ];

    const DISTRICT_KEYS = ["District", "district", "DISTRICT"];
    const DSD_KEYS = ["DSD", "dsd", "Dsd"];
    const DSD_BOUNDARY_KEYS = ["DS_divisio", ...DSD_KEYS];
    const PROJECT_INPUT_KEYS = ["ProjectInp", "Project Input", "Technology"];
    const SOCIETY_KEYS = ["Name of th", "Name of the society"];
    const CONTACT_PERSON_KEYS = ["Contact Pe", "Contact Person"];
    const AI_LDO_KEYS = ["AI /LDO Di", "AI /LDO Division"];
    const PHONE_KEYS = ["Phone Numb", "Phone Number"];

    let map: any = null;
    let districtBoundaryLayer: any = null;
    let dsdBoundaryLayer: any = null;
    let beneficiaryClusterGroup: any = null;

    let boundaryRequestId = 0;
    let beneficiaryRequestId = 0;
    let isPopupOpen = false;
    let updateTimer: number | null = null;

    let boundaryAbortController: AbortController | null = null;
    let beneficiaryAbortController: AbortController | null = null;

    let lastBoundaryKey = "";
    let lastBoundaryZoomGroup = "";

    let lastBeneficiaryGeojson: any = null;
    let lastBeneficiaryBounds: any = null;
    let lastBeneficiaryFetchKey = "";

    const geoJsonCache = new Map<
        string,
        {
            timestamp: number;
            data: any;
        }
    >();

    const CACHE_TTL = 1000 * 60 * 10;

    const loadingProgress = ref(0);
    const isLoading = ref(false);

    const startLoading = (): number | null => {
        if (isLoading.value) return null;

        isLoading.value = true;
        loadingProgress.value = 10;

        const interval = window.setInterval(() => {
            if (loadingProgress.value < 90) {
                loadingProgress.value += 10;
            }
        }, 200);

        return interval;
    };

    const stopLoading = (interval: number | null) => {
        if (interval !== null) {
            window.clearInterval(interval);
        }

        loadingProgress.value = 100;

        window.setTimeout(() => {
            loadingProgress.value = 0;
            isLoading.value = false;
        }, 500);
    };

    const escapeCqlValue = (value: string) => String(value).replace(/'/g, "''");

    const getPropertyValue = (properties: any, keys: string[]) => {
        for (const key of keys) {
            const value = properties?.[key];

            if (value !== null && value !== undefined && String(value).trim() !== "") {
                return String(value).trim();
            }
        }

        return "";
    };

    const getSelectedDistrictIds = (): string[] => props.selectedDistricts || [];

    const getSelectedDistrictNames = (): string[] => {
        const ids: string[] = getSelectedDistrictIds();
        const all: any[] = props.districts || [];

        if (!ids.length) return [];

        return ids
            .map((id) => all.find((district) => district.id === id))
            .filter(Boolean)
            .map((district: any) => district.name);
    };

    const getDistrictVariants = (districtName: string) => {
        const districtId = slugify(canonicalDistrictName(districtName));
        return DISTRICT_VARIANTS[districtId] || [canonicalDistrictName(districtName)];
    };

    const buildDistrictCql = (selectedDistrictNames: string[]) => {
        const variants = selectedDistrictNames.flatMap(getDistrictVariants);

        if (variants.length === 1) {
            return `District = '${escapeCqlValue(variants[0])}'`;
        }

        if (variants.length > 1) {
            return `District IN (${variants
                .map((name) => `'${escapeCqlValue(name)}'`)
                .join(",")})`;
        }

        return "";
    };

    const getSelectedTechnologyLabel = () =>
        props.selectedProjectInput === "all"
            ? ""
            : props.projectInputOptions?.find(
                  (option: any) => option.id === props.selectedProjectInput
              )?.label || "";

    const getTechnologyFilterLabels = (label: string) => {
        const labels = [label];
        const sourceTypoLabel = label.replace(/Backpack Sprayer/gi, "Bcakpack Sprayer");

        if (sourceTypoLabel !== label) {
            labels.push(sourceTypoLabel);
        }

        return labels;
    };

    const getProjectInputValue = (properties: Record<string, any>) =>
        getPropertyValue(properties, PROJECT_INPUT_KEYS);

    const getProjectInputIdForFeature = (projectInput: unknown) => {
        const normalizedProjectInput = normalizeTechnologyName(projectInput);
        const option = (props.projectInputOptions || []).find(
            (item: any) => normalizeTechnologyName(item.label) === normalizedProjectInput
        );

        return option?.id || slugify(projectInput) || "default";
    };

    const buildBeneficiaryCql = (selectedDistrictNames: string[]) => {
        const cqlParts: string[] = [];
        const districtCql = buildDistrictCql(selectedDistrictNames);
        const selectedTechnologyLabel = getSelectedTechnologyLabel();

        if (districtCql) {
            cqlParts.push(districtCql);
        }

        if (selectedTechnologyLabel) {
            const labels = getTechnologyFilterLabels(selectedTechnologyLabel);

            cqlParts.push(
                labels.length === 1
                    ? `"ProjectInp" = '${escapeCqlValue(labels[0])}'`
                    : `"ProjectInp" IN (${labels
                          .map((label) => `'${escapeCqlValue(label)}'`)
                          .join(",")})`
            );
        }

        return cqlParts.join(" AND ");
    };

    const matchesBeneficiaryFilters = (
        properties: Record<string, any>,
        selectedDistrictNames: string[]
    ) => {
        const districtName = canonicalDistrictName(
            getPropertyValue(properties, DISTRICT_KEYS)
        );

        if (
            selectedDistrictNames.length &&
            !selectedDistrictNames
                .map((name) => normalizeName(canonicalDistrictName(name)))
                .includes(normalizeName(districtName))
        ) {
            return false;
        }

        const selectedTechnologyLabel = getSelectedTechnologyLabel();
        if (
            selectedTechnologyLabel &&
            normalizeTechnologyName(getProjectInputValue(properties)) !==
                normalizeTechnologyName(selectedTechnologyLabel)
        ) {
            return false;
        }

        return true;
    };

    const buildWfsUrl = (
        baseUrl: string,
        typeName: string,
        extraParams: Record<string, string | undefined>
    ) => {
        const params = new URLSearchParams({
            service: "WFS",
            version: "1.1.0",
            request: "GetFeature",
            typeName,
            outputFormat: "application/json",
            srsName: "EPSG:4326",
        });

        Object.entries(extraParams).forEach(([key, value]) => {
            if (value !== undefined && value !== "") {
                params.set(key, value);
            }
        });

        return `${baseUrl}?${params.toString()}`;
    };

    const fetchGeoJsonWithCache = async (
        url: string,
        label: string,
        signal?: AbortSignal
    ) => {
        const cached = geoJsonCache.get(url);
        const now = Date.now();

        if (cached && now - cached.timestamp < CACHE_TTL) {
            return cached.data;
        }

        const response = await fetch(url, { signal });
        const text = await response.text();

        if (!response.ok) {
            console.error(`${label} request failed`, response.status, response.statusText);
            console.error(text);
            return null;
        }

        if (text.trim().startsWith("<")) {
            console.error(`${label} returned XML instead of GeoJSON`);
            console.error(text);
            return null;
        }

        try {
            const data = JSON.parse(text);

            geoJsonCache.set(url, {
                timestamp: now,
                data,
            });

            return data;
        } catch (error) {
            console.error(`${label} JSON parse failed`, error);
            console.error(text);
            return null;
        }
    };

    const removeBoundaryLayers = () => {
        if (!map) return;

        if (districtBoundaryLayer && map.hasLayer(districtBoundaryLayer)) {
            map.removeLayer(districtBoundaryLayer);
        }

        if (dsdBoundaryLayer && map.hasLayer(dsdBoundaryLayer)) {
            map.removeLayer(dsdBoundaryLayer);
        }

        districtBoundaryLayer = null;
        dsdBoundaryLayer = null;
    };

    const clearBeneficiaryCluster = () => {
        if (!beneficiaryClusterGroup || !map) return;

        beneficiaryClusterGroup.clearLayers();

        if (map.hasLayer(beneficiaryClusterGroup)) {
            map.removeLayer(beneficiaryClusterGroup);
        }
    };

    const getZoomGroup = (zoom: number) => (zoom >= 9 ? "with-dsd" : "district-only");

    const getBlueShade = (count: number, maxCount: number) => {
        if (!count || maxCount <= 0) return "#f0fdf4";

        const ratio = count / maxCount;

        if (ratio >= 0.85) return "#14532d";
        if (ratio >= 0.65) return "#166534";
        if (ratio >= 0.45) return "#16a34a";
        if (ratio >= 0.25) return "#4ade80";
        if (ratio >= 0.1) return "#86efac";

        return "#bbf7d0";
    };

    const getBlueOpacity = (count: number, maxCount: number) => {
        if (!count || maxCount <= 0) return 0.08;

        const ratio = count / maxCount;
        return Math.min(0.75, 0.18 + ratio * 0.5);
    };

    const getSelectedBeneficiaryValue = (properties: Record<string, any>) => {
        const field = BENEFICIARY_VALUE_FIELD_BY_GENDER[props.selectedGender] || "Total";
        return parseNumber(properties?.[field]);
    };

    const loadBeneficiaryCounts = async (
        beneficiaryCql: string,
        signal?: AbortSignal
    ) => {
        const districtCounts = new Map<string, number>();
        const dsdCounts = new Map<string, number>();

        const url = buildWfsUrl(BENEFICIARY_WFS_URL, BENEFICIARY_LAYER_NAME, {
            CQL_FILTER: beneficiaryCql,
            propertyName: ["District", "DSD", "Male", "Female", "Total"].join(","),
        });

        const geojson = await fetchGeoJsonWithCache(
            url,
            "CP2 beneficiary count WFS",
            signal
        );

        if (!geojson?.features?.length) {
            return {
                districtCounts,
                dsdCounts,
                maxDistrictCount: 0,
                maxDsdCount: 0,
            };
        }

        for (const feature of geojson.features) {
            const properties = feature?.properties || {};
            const count = getSelectedBeneficiaryValue(properties);
            const districtName = canonicalDistrictName(
                getPropertyValue(properties, DISTRICT_KEYS)
            );
            const normalizedDistrict = normalizeName(districtName);

            if (normalizedDistrict) {
                districtCounts.set(
                    normalizedDistrict,
                    (districtCounts.get(normalizedDistrict) || 0) + count
                );
            }

            const dsdName = getPropertyValue(properties, DSD_KEYS);
            const normalizedDsd = normalizeName(dsdName);

            if (normalizedDsd) {
                dsdCounts.set(normalizedDsd, (dsdCounts.get(normalizedDsd) || 0) + count);
            }
        }

        const districtValues = Array.from(districtCounts.values());
        const dsdValues = Array.from(dsdCounts.values());

        return {
            districtCounts,
            dsdCounts,
            maxDistrictCount: districtValues.length ? Math.max(...districtValues) : 0,
            maxDsdCount: dsdValues.length ? Math.max(...dsdValues) : 0,
        };
    };

    const loadBoundaryLayers = async (
        selectedDistrictNames: string[],
        zoom: number,
        beneficiaryCql: string,
        force = false
    ) => {
        const L = (window as any).L;
        if (!map || !L) return;

        const districtCql = buildDistrictCql(selectedDistrictNames);
        const zoomGroup = getZoomGroup(zoom);
        const boundaryKey = `${beneficiaryCql || "all"}|${zoomGroup}|${props.selectedGender}`;

        if (
            !force &&
            boundaryKey === lastBoundaryKey &&
            zoomGroup === lastBoundaryZoomGroup
        ) {
            return;
        }

        lastBoundaryKey = boundaryKey;
        lastBoundaryZoomGroup = zoomGroup;

        const requestId = ++boundaryRequestId;

        if (boundaryAbortController) {
            boundaryAbortController.abort();
        }

        boundaryAbortController = new AbortController();
        removeBoundaryLayers();

        try {
            const countSummary = await loadBeneficiaryCounts(
                beneficiaryCql,
                boundaryAbortController.signal
            );

            if (requestId !== boundaryRequestId) return;

            const districtUrl = buildWfsUrl(
                BOUNDARY_WFS_URL,
                "AdminBoundaries:Districts",
                {
                    CQL_FILTER: districtCql,
                }
            );

            const districtGeojson = await fetchGeoJsonWithCache(
                districtUrl,
                "CP2 district boundary WFS",
                boundaryAbortController.signal
            );

            if (!districtGeojson || requestId !== boundaryRequestId) return;

            districtBoundaryLayer = L.geoJSON(districtGeojson, {
                pane: "boundaryPane",
                interactive: false,
                style: (feature: any) => {
                    const districtName = canonicalDistrictName(
                        getPropertyValue(feature?.properties || {}, DISTRICT_KEYS)
                    );

                    const count =
                        countSummary.districtCounts.get(normalizeName(districtName)) || 0;

                    const showDistrictFill = zoom < 9;

                    return {
                        color: "#000000",
                        weight: showDistrictFill ? 0.8 : 0.6,
                        opacity: 1,
                        fill: true,
                        fillColor: showDistrictFill
                            ? getBlueShade(count, countSummary.maxDistrictCount)
                            : "#ffffff",
                        fillOpacity: showDistrictFill
                            ? getBlueOpacity(count, countSummary.maxDistrictCount)
                            : 0,
                        dashArray: "5 4",
                    };
                },
            });

            districtBoundaryLayer.addTo(map);

            if (zoom >= 9) {
                const dsdUrl = buildWfsUrl(DSD_BOUNDARY_WFS_URL, "AdminBoundaries:DSD_NORMAL", {
                    CQL_FILTER: districtCql,
                });

                const dsdGeojson = await fetchGeoJsonWithCache(
                    dsdUrl,
                    "CP2 DSD boundary WFS",
                    boundaryAbortController.signal
                );

                if (!dsdGeojson || requestId !== boundaryRequestId) return;

                dsdBoundaryLayer = L.geoJSON(dsdGeojson, {
                    pane: "boundaryPane",
                    interactive: false,
                    style: (feature: any) => {
                        const dsdName = getPropertyValue(
                            feature?.properties || {},
                            DSD_BOUNDARY_KEYS
                        );

                        const count =
                            countSummary.dsdCounts.get(normalizeName(dsdName)) || 0;

                        return {
                            color: "#000000",
                            weight: 0.4,
                            opacity: 1,
                            fill: true,
                            fillColor: getBlueShade(count, countSummary.maxDsdCount),
                            fillOpacity: getBlueOpacity(count, countSummary.maxDsdCount),
                            dashArray: "3 3",
                        };
                    },
                });

                dsdBoundaryLayer.addTo(map);
            }
        } catch (error: any) {
            if (error?.name === "AbortError") return;
            console.error("Error loading CP2 boundary WFS", error);
        }
    };

    const buildPopupHtml = (properties: Record<string, any>) => {
        const sections = [
            {
                title: "Programme Record",
                fields: [
                    { key: "No", label: "Record No." },
                    { key: "ProjectInp", label: "Project Input" },
                    { key: "Technology", label: "Technology" },
                    { key: "Department", label: "Department" },
                    { key: "Name of th", label: "Name of the Society" },
                ],
            },
            {
                title: "Beneficiary Counts",
                fields: [
                    { key: "Male", label: "Male" },
                    { key: "Female", label: "Female" },
                    { key: "Youth", label: "Youth" },
                    { key: "Total", label: "Total" },
                ],
            },
            {
                title: "Contacts and Location",
                fields: [
                    { key: "Contact Pe", label: "Contact Person" },
                    { key: "Location", label: "Location" },
                    { key: "District", label: "District" },
                    { key: "DSD", label: "DS Division" },
                    { key: "GND", label: "GN Division" },
                    { key: "AI /LDO Di", label: "AI /LDO Division" },
                    { key: "Phone Numb", label: "Phone Number" },
                    { key: "WhatsApp", label: "WhatsApp" },
                    { key: "Lat", label: "Latitude" },
                    { key: "lng", label: "Longitude" },
                ],
            },
        ];

        const keyAliases: Record<string, string[]> = {
            ProjectInp: PROJECT_INPUT_KEYS,
            "Name of th": SOCIETY_KEYS,
            "Contact Pe": CONTACT_PERSON_KEYS,
            "AI /LDO Di": AI_LDO_KEYS,
            "Phone Numb": PHONE_KEYS,
        };

        const getValue = (key: string) =>
            getPropertyValue(properties, keyAliases[key] || [key]);

        const hasValue = (value: unknown) =>
            value !== null &&
            value !== undefined &&
            String(value).trim() !== "";

        const renderValue = (key: string, value: unknown) => {
            const displayValue =
                key === "ProjectInp" || key === "Technology"
                    ? normalizeTechnologyLabel(value)
                    : String(value ?? "");

            return displayValue.replace(/\n/g, "<br/>");
        };

        let html =
            `<div style="font-size:13px; line-height:1.45; max-height:320px; overflow:auto; min-width:280px;">`;

        sections.forEach((section) => {
            const rows = section.fields
                .filter(({ key }) => hasValue(getValue(key)))
                .map(
                    ({ key, label }) =>
                        `<div style="margin:0 0 6px;"><strong>${label}:</strong> ${renderValue(key, getValue(key))}</div>`
                );

            if (!rows.length) return;

            html += `
                <div style="margin:0 0 12px;">
                    <div style="font-weight:700; color:#1e3a8a; margin:0 0 6px; padding-bottom:4px; border-bottom:1px solid #dbeafe;">
                        ${section.title}
                    </div>
                    ${rows.join("")}
                </div>
            `;
        });

        html += `</div>`;
        return html;
    };

    const renderBeneficiaryPoints = (
        geojson: any,
        selectedDistrictNames: string[]
    ) => {
        const L = (window as any).L;
        if (!map || !L || !beneficiaryClusterGroup) return;

        const supportMixColorMap = getCP4SupportMixColorMap({
            projectInputOptions: props.projectInputOptions || [],
            selectedProjectInput: props.selectedProjectInput,
            selectedDistricts: props.selectedDistricts || [],
            districts: props.districts || [],
            selectedGender: props.selectedGender,
            selectedSystemHp: props.selectedSystemHp,
            statsFor: props.statsFor,
        });

        clearBeneficiaryCluster();

        const pointLayer = L.geoJSON(geojson, {
            filter: (feature: any) => {
                const properties = feature?.properties || {};
                return matchesBeneficiaryFilters(properties, selectedDistrictNames);
            },
            pointToLayer: (_feature: any, latlng: any) =>
                L.circleMarker(latlng, {
                    radius: 3.4,
                    weight: 0.8,
                    color: "#ffffff",
                    fillColor:
                        supportMixColorMap[
                            getProjectInputIdForFeature(
                                getProjectInputValue(_feature?.properties || {})
                            )
                        ] || cp4PaletteHex(0),
                    fillOpacity: 0.9,
                }),
            onEachFeature: (feature: any, layer: any) => {
                const properties = feature.properties || {};

                layer.bindPopup(buildPopupHtml(properties), {
                    maxWidth: 360,
                    autoPan: true,
                    keepInView: true,
                });
            },
        });

        beneficiaryClusterGroup.addLayer(pointLayer);

        if (!map.hasLayer(beneficiaryClusterGroup)) {
            map.addLayer(beneficiaryClusterGroup);
        }
    };

    const loadBeneficiaryPoints = async (selectedDistrictNames: string[]) => {
        if (!map || !beneficiaryClusterGroup) return;

        const requestId = ++beneficiaryRequestId;
        const bounds = map.getBounds();

        if (
            lastBeneficiaryGeojson &&
            lastBeneficiaryBounds &&
            lastBeneficiaryBounds.contains(bounds)
        ) {
            renderBeneficiaryPoints(lastBeneficiaryGeojson, selectedDistrictNames);
            return;
        }

        if (beneficiaryAbortController) {
            beneficiaryAbortController.abort();
        }

        beneficiaryAbortController = new AbortController();
        clearBeneficiaryCluster();

        const paddedBounds = bounds.pad(0.35);
        const bbox = [
            paddedBounds.getWest(),
            paddedBounds.getSouth(),
            paddedBounds.getEast(),
            paddedBounds.getNorth(),
            "EPSG:4326",
        ].join(",");

        const beneficiaryCql = buildBeneficiaryCql(selectedDistrictNames);
        const fetchKey = beneficiaryCql || bbox;

        if (lastBeneficiaryGeojson && lastBeneficiaryFetchKey === fetchKey) {
            renderBeneficiaryPoints(lastBeneficiaryGeojson, selectedDistrictNames);
            return;
        }

        const url = buildWfsUrl(BENEFICIARY_WFS_URL, BENEFICIARY_LAYER_NAME, {
            ...(beneficiaryCql
                ? { CQL_FILTER: beneficiaryCql }
                : { BBOX: bbox }),
        });

        const interval = startLoading();

        try {
            const geojson = await fetchGeoJsonWithCache(
                url,
                "CP2 beneficiary WFS",
                beneficiaryAbortController.signal
            );

            if (!geojson || requestId !== beneficiaryRequestId) {
                stopLoading(interval);
                return;
            }

            lastBeneficiaryGeojson = geojson;
            lastBeneficiaryBounds = paddedBounds;
            lastBeneficiaryFetchKey = fetchKey;

            renderBeneficiaryPoints(geojson, selectedDistrictNames);
            stopLoading(interval);
        } catch (error: any) {
            if (error?.name === "AbortError") {
                stopLoading(interval);
                return;
            }

            console.error("Error loading CP2 beneficiary WFS", error);
            stopLoading(interval);
        }
    };

    const refreshSize = () => {
        if (!map) return;

        window.setTimeout(() => {
            map.invalidateSize();
        }, 50);
    };

    const scheduleUpdateLayers = () => {
        if (isPopupOpen) return;

        if (updateTimer !== null) {
            window.clearTimeout(updateTimer);
        }

        updateTimer = window.setTimeout(() => {
            if (!isPopupOpen) {
                updateLayers();
            }
        }, 500);
    };

    const fitToSelectedDistricts = () => {
        const L = (window as any).L;
        if (!map || !L) return;

        const selectedIds = props.selectedDistricts || [];
        const targetDistricts = selectedIds.length
            ? (props.districts || []).filter((district: any) =>
                  selectedIds.includes(district.id)
              )
            : props.districts || [];

        if (!targetDistricts.length) {
            map.fitBounds(DEFAULT_MAP_BOUNDS, { padding: [20, 20] });
            return;
        }

        if (targetDistricts.length === 1) {
            const district = targetDistricts[0];
            map.setView([district.lat, district.lng], Math.max(map.getZoom() || 7, 9));
            return;
        }

        const bounds = L.latLngBounds(
            targetDistricts.map((district: any) => [district.lat, district.lng])
        );
        map.fitBounds(bounds.pad(1.2), { padding: [20, 20] });
    };

    const initMap = () => {
        const L = (window as any).L;
        if (!L || map) return;

        map = L.map("cp2-map", {
            center: DEFAULT_MAP_CENTER,
            zoom: 8,
            minZoom: 6,
            maxZoom: 14,
        });

        const LAny = L as any;

        if (LAny.Control && LAny.Control.FullScreen) {
            map.addControl(new LAny.Control.FullScreen({ position: "topleft" }));
        }

        L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
            {
                attribution: "Tiles &copy; Esri",
                maxZoom: 13,
            }
        ).addTo(map);

        if (!map.getPane("boundaryPane")) {
            map.createPane("boundaryPane");
            map.getPane("boundaryPane").style.zIndex = "450";
            map.getPane("boundaryPane").style.pointerEvents = "none";
        }

        if (LAny.markerClusterGroup) {
            beneficiaryClusterGroup = LAny.markerClusterGroup({
                disableClusteringAtZoom: 13,
                spiderfyOnEveryZoom: false,
                showCoverageOnHover: false,
                maxClusterRadius: 50,
                chunkedLoading: true,
                chunkInterval: 150,
                chunkDelay: 30,
                iconCreateFunction: (cluster: any) => {
                    const count = cluster.getChildCount();

                    let sizeClass = "sm";
                    if (count >= 100) sizeClass = "lg";
                    else if (count >= 25) sizeClass = "md";

                    return L.divIcon({
                        html: `<span>${count}</span>`,
                        className: `fp1-cluster fp1-cluster--${sizeClass}`,
                        iconSize: [34, 34],
                    });
                },
            });
        } else {
            beneficiaryClusterGroup = L.layerGroup();
        }

        map.on("zoomend", scheduleUpdateLayers);
        map.on("moveend", scheduleUpdateLayers);

        map.on("popupopen", () => {
            isPopupOpen = true;

            if (updateTimer !== null) {
                window.clearTimeout(updateTimer);
                updateTimer = null;
            }
        });

        map.on("popupclose", () => {
            isPopupOpen = false;
        });

        updateLayers(true);
    };

    const recenterOnDistricts = () => {
        if (!map) return;

        lastBeneficiaryGeojson = null;
        lastBeneficiaryBounds = null;
        lastBeneficiaryFetchKey = "";

        fitToSelectedDistricts();
    };

    const updateLayers = async (forceBoundaryReload = true) => {
        const L = (window as any).L;
        if (!map || !L) return;

        const zoom = map.getZoom() || 7;
        const selectedDistrictNames = getSelectedDistrictNames();
        const beneficiaryCql = buildBeneficiaryCql(selectedDistrictNames);

        if (props.showBoundaries) {
            await loadBoundaryLayers(
                selectedDistrictNames,
                zoom,
                beneficiaryCql,
                forceBoundaryReload
            );
        } else {
            boundaryRequestId++;
            lastBoundaryKey = "";
            lastBoundaryZoomGroup = "";
            removeBoundaryLayers();
        }

        if (!props.showBeneficiaries) {
            beneficiaryRequestId++;
            clearBeneficiaryCluster();
            return;
        }

        await loadBeneficiaryPoints(selectedDistrictNames);
    };

    watch(
        () => [
            props.selectedDistricts,
            props.selectedProjectInput,
            props.selectedGender,
            props.showBeneficiaries,
            props.showBoundaries,
        ],
        () => {
            updateLayers();
        },
        { deep: true }
    );

    return {
        initMap,
        updateLayers,
        recenterOnDistricts,
        loadingProgress,
        isLoading,
        refreshSize,
    };
}
