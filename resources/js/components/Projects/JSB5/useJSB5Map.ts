import { ref } from "vue";

export function useJSB5Map(props: any, currentDistrict: any, mapContainerRef?: any) {
  const BOUNDARY_WFS_URL = "/api/v1/geoserver/wfs";
  const DSD_BOUNDARY_WFS_URL = "/api/v1/geoserver/wfs";
  const BOUNDARY_PANE = "boundaryPane";
  const BENEFICIARY_PANE = "beneficiaryPane";
  const DISTRICT_KEYS = ["District", "district", "DISTRICT", "NAME_1"];
  const DSD_KEYS = ["DSD", "dsd", "Dsd", "NAME_2"];
  const DSD_BOUNDARY_KEYS = ["DS_divisio", ...DSD_KEYS];
  const DEFAULT_MAP_CENTER: [number, number] = [7.9, 80.6];
  const DEFAULT_MAP_BOUNDS: [[number, number], [number, number]] = [
    [6.35, 79.65],
    [9.7, 81.65],
  ];

  let map: any = null;
  let districtBoundaryLayer: any = null;
  let dsdBoundaryLayer: any = null;
  let beneficiaryClusterGroup: any = null;
  let boundaryAbortController: AbortController | null = null;
  let updateTimer: number | null = null;
  let isPopupOpen = false;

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

  const normalizeName = (value: unknown) =>
    String(value ?? "").trim().toLowerCase();

  const getPropertyValue = (properties: any, keys: string[]) => {
    for (const key of keys) {
      const value = properties?.[key];
      if (value !== null && value !== undefined && String(value).trim() !== "") {
        return String(value).trim();
      }
    }

    return "";
  };

  const escapeCqlValue = (value: string) => String(value).replace(/'/g, "''");

  const getSelectedDistrictNames = (): string[] => {
    const ids: string[] = props.selectedDistricts || [];
    const all: any[] = props.districts || [];

    if (!ids.length) {
      return [];
    }

    return ids
      .map((id) => all.find((district) => district.id === id))
      .filter(Boolean)
      .map((district: any) => district.name);
  };

  const buildDistrictCql = (selectedDistrictNames: string[]) => {
    if (selectedDistrictNames.length === 1) {
      return `District = '${escapeCqlValue(selectedDistrictNames[0])}'`;
    }

    if (selectedDistrictNames.length > 1) {
      return `District IN (${selectedDistrictNames
        .map((name) => `'${escapeCqlValue(name)}'`)
        .join(",")})`;
    }

    return "";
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

  const getShade = (count: number, maxCount: number) => {
    if (!count || maxCount <= 0) return "#f0fdf4";

    const ratio = count / maxCount;
    if (ratio >= 0.85) return "#14532d";
    if (ratio >= 0.65) return "#166534";
    if (ratio >= 0.45) return "#16a34a";
    if (ratio >= 0.25) return "#4ade80";
    if (ratio >= 0.1) return "#86efac";
    return "#bbf7d0";
  };

  const getOpacity = (count: number, maxCount: number) => {
    if (!count || maxCount <= 0) return 0.08;
    return Math.min(0.75, 0.18 + (count / maxCount) * 0.5);
  };

  const zoomInOneStepAfterFit = () => {
    if (!map) return;

    map.once("moveend", () => {
      if (!map) return;
      map.setZoom(Math.min(map.getZoom() + 1, map.getMaxZoom()));
    });
  };

  const getZoomGroup = (zoom: number) => (zoom >= 9 ? "with-dsd" : "district-only");

  const getCountSummary = () => {
    const districtCounts = new Map<string, number>();
    const dsdCounts = new Map<string, number>();

    (props.filteredRows || []).forEach((row: any) => {
      const districtName = normalizeName(row.district);
      const dsdName = normalizeName(row.dsd);

      if (districtName) {
        districtCounts.set(districtName, (districtCounts.get(districtName) || 0) + 1);
      }

      if (dsdName) {
        dsdCounts.set(dsdName, (dsdCounts.get(dsdName) || 0) + 1);
      }
    });

    const districtValues = Array.from(districtCounts.values());
    const dsdValues = Array.from(dsdCounts.values());

    return {
      districtCounts,
      dsdCounts,
      maxDistrictCount: districtValues.length ? Math.max(...districtValues) : 0,
      maxDsdCount: dsdValues.length ? Math.max(...dsdValues) : 0,
    };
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

  const loadBoundaryLayers = async (selectedDistrictNames: string[], zoom: number, force = false) => {
    const L = (window as any).L;
    if (!map || !L) return;

    const zoomGroup = getZoomGroup(zoom);
    const boundaryKey = `${selectedDistrictNames.join("|") || "all"}|${zoomGroup}|${props.selectedManagementSystem}|${props.selectedGender}|${props.filteredRows.length}`;

    if (!force && (loadBoundaryLayers as any)._lastBoundaryKey === boundaryKey) {
      return;
    }

    (loadBoundaryLayers as any)._lastBoundaryKey = boundaryKey;

    if (boundaryAbortController) {
      boundaryAbortController.abort();
    }

    boundaryAbortController = new AbortController();
    removeBoundaryLayers();
    const countSummary = getCountSummary();

    const districtCounts = new Map<string, number>();
    const districtIds = props.selectedDistricts?.length
      ? props.selectedDistricts
      : props.districts.map((district: any) => district.id);

    districtIds.forEach((districtId: string) => {
      districtCounts.set(
        normalizeName(props.districts.find((district: any) => district.id === districtId)?.name),
        props.statsFor(
          districtId,
          props.selectedManagementSystem,
          props.selectedGender
        ).beneficiaries
      );
    });

    const districtCql = buildDistrictCql(selectedDistrictNames);

    try {
      const districtResponse = await fetch(
        buildWfsUrl(BOUNDARY_WFS_URL, "AdminBoundaries:Districts", {
          CQL_FILTER: districtCql,
        }),
        { signal: boundaryAbortController.signal }
      );

      const districtGeojson = await districtResponse.json();

      districtBoundaryLayer = L.geoJSON(districtGeojson, {
        pane: BOUNDARY_PANE,
        interactive: false,
        style: (feature: any) => {
          const districtName = getPropertyValue(feature?.properties || {}, DISTRICT_KEYS);
          const count =
            countSummary.districtCounts.get(normalizeName(districtName)) ||
            districtCounts.get(normalizeName(districtName)) ||
            0;
          const showDistrictFill = zoom < 9;

          return {
            color: "#000000",
            weight: showDistrictFill ? 0.8 : 0.6,
            opacity: 1,
            fill: true,
            fillColor: showDistrictFill
              ? getShade(count, countSummary.maxDistrictCount)
              : "#ffffff",
            fillOpacity: showDistrictFill
              ? getOpacity(count, countSummary.maxDistrictCount)
              : 0,
            dashArray: "5 4",
          };
        },
      });

      districtBoundaryLayer.addTo(map);

      if (zoom >= 9) {
        const dsdResponse = await fetch(
          buildWfsUrl(DSD_BOUNDARY_WFS_URL, "AdminBoundaries:DSD_NORMAL", {
            CQL_FILTER: districtCql,
          }),
          { signal: boundaryAbortController.signal }
        );

        const dsdGeojson = await dsdResponse.json();

        dsdBoundaryLayer = L.geoJSON(dsdGeojson, {
          pane: BOUNDARY_PANE,
          interactive: false,
          style: (feature: any) => {
            const dsdName = getPropertyValue(feature?.properties || {}, DSD_BOUNDARY_KEYS);
            const count = countSummary.dsdCounts.get(normalizeName(dsdName)) || 0;

            return {
              color: "#000000",
              weight: 0.4,
              opacity: 1,
              fill: true,
              fillColor: getShade(count, countSummary.maxDsdCount),
              fillOpacity: getOpacity(count, countSummary.maxDsdCount),
              dashArray: "3 3",
            };
          },
        });

        dsdBoundaryLayer.addTo(map);
      }
    } catch (error: any) {
      if (error?.name !== "AbortError") {
        console.error("Error loading JSB5 boundaries", error);
      }
    }
  };

  const renderBeneficiaryPoints = (rows: any[]) => {
    const L = (window as any).L;
    if (!map || !L || !beneficiaryClusterGroup) return;

    clearBeneficiaryCluster();

    const pointLayers = rows
      .filter((row) => Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)))
      .map((row) => {
        const marker = L.circleMarker([row.latitude, row.longitude], {
          pane: BENEFICIARY_PANE,
          radius: 4,
          weight: 0.8,
          color: "#ffffff",
          fillColor: row.gender?.toLowerCase() === "female" ? "#2ea44f" : "#4b6cb7",
          fillOpacity: 0.92,
        });

        const popupHtml = `
          <div class="jsb5-map-popup">
            ${row.imageUrl ? `<img src="${row.imageUrl}" alt="${row.name}" class="jsb5-map-popup__image" />` : ""}
            <div class="jsb5-map-popup__body">
              <h4>${row.name}</h4>
              <p><strong>District:</strong> ${row.district || "—"}</p>
              <p><strong>DSD:</strong> ${row.dsd || "—"}</p>
              <p><strong>Management:</strong> ${row.managementSystem || "—"}</p>
              <p><strong>Milk/day:</strong> ${row.dailyMilkProduction || 0} L</p>
              <p><strong>Income/day:</strong> LKR ${(row.dailyMilkIncome || 0).toLocaleString?.() || row.dailyMilkIncome || 0}</p>
            </div>
          </div>
        `;

        marker.bindPopup(popupHtml, { maxWidth: 280 });
        return marker;
      });

    pointLayers.forEach((layer) => beneficiaryClusterGroup.addLayer(layer));
    beneficiaryClusterGroup.addTo(map);
  };

  const scheduleUpdateLayers = () => {
    if (isPopupOpen) return;

    if (updateTimer !== null) {
      window.clearTimeout(updateTimer);
    }

    updateTimer = window.setTimeout(() => {
      updateLayers();
    }, 120);
  };

  const recenterOnDistricts = () => {
    if (!map) return;

    const L = (window as any).L;
    const districts = props.selectedDistricts?.length
      ? props.districts.filter((district: any) => props.selectedDistricts.includes(district.id))
      : props.districts;

    if (!districts.length || !L) {
      zoomInOneStepAfterFit();
      map.fitBounds(DEFAULT_MAP_BOUNDS, { padding: [28, 28] });
      return;
    }

    if (districts.length === 1) {
      const districtBounds = L.latLngBounds([[districts[0].lat, districts[0].lng]]);
      districtBounds.extend([DEFAULT_MAP_BOUNDS[0][0], DEFAULT_MAP_BOUNDS[0][1]]);
      districtBounds.extend([DEFAULT_MAP_BOUNDS[1][0], DEFAULT_MAP_BOUNDS[1][1]]);
      zoomInOneStepAfterFit();
      map.fitBounds(districtBounds.pad(0.02), { padding: [28, 28] });
      return;
    }

    if (districts.length > 1) {
      const bounds = L.latLngBounds(districts.map((district: any) => [district.lat, district.lng]));
      bounds.extend([DEFAULT_MAP_BOUNDS[0][0], DEFAULT_MAP_BOUNDS[0][1]]);
      bounds.extend([DEFAULT_MAP_BOUNDS[1][0], DEFAULT_MAP_BOUNDS[1][1]]);
      zoomInOneStepAfterFit();
      map.fitBounds(bounds.pad(0.02), { padding: [28, 28] });
      return;
    }
  };

  const refreshSize = () => {
    if (!map) return;
    window.setTimeout(() => map.invalidateSize(), 80);
  };

  const updateLayers = async (forceBoundaryReload = false) => {
    if (!map) return;

    const interval = startLoading();
    const selectedDistrictNames = getSelectedDistrictNames();

    try {
      if (props.showBoundaries) {
        await loadBoundaryLayers(selectedDistrictNames, map.getZoom(), forceBoundaryReload);
      } else {
        removeBoundaryLayers();
      }

      if (props.showBeneficiaries) {
        renderBeneficiaryPoints(props.filteredRows || []);
      } else {
        clearBeneficiaryCluster();
      }
    } finally {
      stopLoading(interval);
    }
  };

  const initMap = () => {
    const L = (window as any).L;
    if (!L || map) return;

    const container = mapContainerRef?.value || document.getElementById("jsb5-map");
    if (!container) return;

    map = L.map(container, {
      center: currentDistrict.value
        ? [currentDistrict.value.lat, currentDistrict.value.lng]
        : DEFAULT_MAP_CENTER,
      zoom: 7,
      minZoom: 6,
      maxZoom: 14,
      zoomControl: true,
    });

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles © Esri",
        maxZoom: 13,
      }
    ).addTo(map);

    map.createPane(BOUNDARY_PANE);
    map.getPane(BOUNDARY_PANE).style.zIndex = "450";
    map.getPane(BOUNDARY_PANE).style.pointerEvents = "none";

    map.createPane(BENEFICIARY_PANE);
    map.getPane(BENEFICIARY_PANE).style.zIndex = "470";

    beneficiaryClusterGroup = typeof L.markerClusterGroup === "function"
      ? L.markerClusterGroup({
          disableClusteringAtZoom: 13,
          spiderfyOnEveryZoom: false,
          chunkedLoading: true,
          showCoverageOnHover: false,
          maxClusterRadius: 50,
          chunkInterval: 150,
          chunkDelay: 30,
          iconCreateFunction(cluster: any) {
            const count = cluster.getChildCount();
            let sizeClass = "fp1-cluster--sm";
            if (count >= 100) sizeClass = "fp1-cluster--lg";
            else if (count >= 25) sizeClass = "fp1-cluster--md";

            return L.divIcon({
              html: `<span>${count}</span>`,
              className: `fp1-cluster ${sizeClass}`,
              iconSize: [42, 42],
            });
          },
        })
      : L.layerGroup();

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

    zoomInOneStepAfterFit();
    map.fitBounds(DEFAULT_MAP_BOUNDS, { padding: [28, 28] });
    updateLayers(true);
  };

  return {
    initMap,
    updateLayers,
    recenterOnDistricts,
    loadingProgress,
    refreshSize,
  };
}
