import { computed, onMounted, ref } from "vue";

type JSB5Record = Record<string, unknown>;

type JSB5Response = {
  data?: JSB5Record[];
  meta?: {
    collection?: string;
    count?: number;
  };
  message?: string;
};

type District = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

type Option = {
  id: string;
  label: string;
};

export type CriteriaGradeId = "all" | "priority-1" | "priority-2" | "optional" | "not-eligible";

type Stat = {
  beneficiaries: number;
  supportValue: number;
  womenLed: number;
  youth: number;
  dailyMilkProduction: number;
  dailyMilkIncome: number;
  herdSize: number;
  averageCriteriaScore: number;
};

type GalleryImage = {
  id: string;
  src: string;
  alt: string;
  title: string;
  district: string;
};

type BeneficiaryCard = {
  id: string;
  serialNumber: string;
  name: string;
  district: string;
  dsd: string;
  gnd: string;
  latitude: number;
  longitude: number;
  imageUrl: string;
  gender: string;
  managementSystem: string;
  dailyMilkProduction: number;
  dailyMilkIncome: number;
  totalFamilyIncome: number;
  totalHerdSize: number;
  milkBuyer: string;
  phoneNumber: string;
  criteriaScore: number;
  criteriaGrade: string;
  criteriaGradeId: CriteriaGradeId;
  criteriaBreakdown: Record<string, number>;
};

const slugify = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const normalizeText = (value: unknown) => String(value ?? "").trim();

const parseNumber = (value: unknown) => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  const parsed = Number.parseFloat(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : 0;
};

const average = (values: number[]) => {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

// JSB-05 beneficiary photos are temporarily withheld from the public page.
// Keep this scoped here so image handling for every other project is unchanged.
const getImageUrl = (_row: JSB5Record) => "";

const getLatitude = (row: JSB5Record) =>
  parseNumber(row.latitude || row.farmLatitude || row.Latitude);

const getLongitude = (row: JSB5Record) =>
  parseNumber(row.longitude || row.farmLongitude || row.Longitude);

const getDistrictName = (row: JSB5Record) => normalizeText(row.district || row.District);
const getDsdName = (row: JSB5Record) => normalizeText(row.dsd || row.DSD);
const getGndName = (row: JSB5Record) => normalizeText(row.gnd || row.GND);
const getName = (row: JSB5Record) => normalizeText(row.farmerName || row.name || row.Name || "Unknown beneficiary");
const getGender = (row: JSB5Record) => normalizeText(row.gender || row.Gender || "Unknown");
const getManagementSystem = (row: JSB5Record) => normalizeText(row.managementSystem || "Not specified");
const getMilkBuyer = (row: JSB5Record) => normalizeText(row.milkBuyer || row.milkBuyerOther || "Not specified");

const isYes = (value: unknown) => normalizeText(value).toLowerCase() === "yes";
const textIncludes = (value: unknown, terms: string[]) => {
  const text = normalizeText(value).toLowerCase();
  return terms.some((term) => text.includes(term));
};

const listIncludes = (value: unknown, terms: string[]) => {
  const values = Array.isArray(value) ? value : [value];
  return values.some((item) => textIncludes(item, terms));
};

const scoreByRanges = (value: number, ranges: { min: number; max?: number; score: number }[]) => {
  const match = ranges.find((range) => value >= range.min && (range.max === undefined || value <= range.max));
  return match?.score ?? 0;
};

const shedCriteria = [
  "areaStructuralCondition",
  "spaceAvailability",
  "ventilation",
  "lighting",
  "floorCondition",
  "drainageSystem",
  "cleanlinessAndHygiene",
  "animalComfort",
  "feedStorage",
  "waterAvailabilityAssessment",
  "wasteManagement",
  "biosecurityMeasures",
  "animalHealthIndicators",
  "recordKeeping",
  "environmentalSustainability",
];

const scoreShedValue = (value: unknown) => {
  const normalized = normalizeText(value).toLowerCase();
  if (normalized === "good") return 2;
  if (normalized === "satisfactory") return 1;
  return 0;
};

const getCriteriaGrade = (score: number): { id: CriteriaGradeId; label: string } => {
  if (score >= 80) return { id: "priority-1", label: "Excellent (Priority 1)" };
  if (score >= 60) return { id: "priority-2", label: "Good (Priority 2)" };
  if (score >= 40) return { id: "optional", label: "Satisfactory (Optional)" };
  return { id: "not-eligible", label: "Not Eligible" };
};

const calculateCriteriaBreakdown = (row: JSB5Record) => {
  const milkingCows = parseNumber(row.milkingCowsTotal);
  const milkProduction = parseNumber(row.dailyMilkProductionLitres);
  const managementSystem = normalizeText(row.managementSystem).toLowerCase();
  const breedingMethod = normalizeText(row.breedingMethod).toLowerCase();
  const cultivatedExtent = parseNumber(row.presentCultivatedExtentAcres);
  const futureCultivation = parseNumber(row.futureCultivableAreaAcres);
  const youthCount = parseNumber(row.familyYouth19To35);
  const familyIncome = parseNumber(row.totalFamilyIncomeLkr);

  const herdComposition =
    scoreByRanges(milkingCows, [
      { min: 5.000001, score: 10 },
      { min: 3, max: 4, score: 7 },
      { min: 2, max: 2, score: 4 },
      { min: 1, max: 1, score: 2 },
    ]) +
    scoreByRanges(milkProduction, [
      { min: 30.000001, score: 10 },
      { min: 20, max: 29.999999, score: 8 },
      { min: 10, max: 19.999999, score: 5 },
      { min: 5, max: 9.999999, score: 3 },
      { min: 0.000001, max: 4.999999, score: 1 },
    ]);

  const shedRawScore = shedCriteria.reduce((sum, key) => sum + scoreShedValue(row[key]), 0);
  const cattleShedInfrastructure = (shedRawScore / 30) * 20;

  const managementScore = managementSystem === "intensive" ? 8 : managementSystem === "semi intensive" ? 4 : 0;
  const breedingScore =
    breedingMethod.includes("artificial") && breedingMethod.includes("natural")
      ? 2
      : breedingMethod.includes("artificial")
        ? 3
        : breedingMethod.includes("natural")
          ? 1
          : 0;
  const farmManagement =
    managementScore +
    breedingScore +
    (normalizeText(row.cattleShedWaterSource) ? 2 : 0) +
    (isYes(row.usesFeedConcentrate) ? 2 : 0);

  const equipment =
    [row.milkingMachine, row.grassChopper, row.canChiller, row.azollaPonds, row.milkCans].filter(isYes).length * 2;

  const fodderScore =
    listIncludes(row.fodderType, ["maize"]) && listIncludes(row.fodderType, ["co3", "co4", "fodder", "napier"])
      ? 4
      : listIncludes(row.fodderType, ["co3", "co4", "fodder", "napier"])
        ? 3
        : listIncludes(row.fodderType, ["maize"])
          ? 2
          : 0;
  const cultivatedExtentScore =
    cultivatedExtent === 0.5
      ? 2
      : scoreByRanges(cultivatedExtent, [
          { min: 3.000001, score: 8 },
          { min: 2, max: 3, score: 6 },
          { min: 1, max: 1.999999, score: 5 },
          { min: 0.500001, max: 0.999999, score: 4 },
          { min: 0.000001, max: 0.499999, score: 1 },
        ]);
  const grasslandFodder =
    cultivatedExtentScore +
    scoreByRanges(futureCultivation, [
      { min: 3.000001, score: 4 },
      { min: 1, max: 2.999999, score: 2 },
      { min: 0.5, max: 0.999999, score: 1 },
    ]) +
    fodderScore +
    (listIncludes(row.irrigationSystem, ["sprinkler", "rain gun"]) ? 4 : listIncludes(row.irrigationSystem, ["canal"]) ? 2 : 0);

  const milkBuyer = normalizeText(row.milkBuyer || row.milkBuyerOther).toLowerCase();
  const institutionalLinkage =
    (isYes(row.registeredVeterinaryOffice) && isYes(row.receivingVeterinaryServices) ? 3 : 0) +
    (["milco", "nestle", "fonterra"].some((buyer) => milkBuyer.includes(buyer)) ? 2 : milkBuyer ? 1 : 0);

  const operationalSustainability =
    (normalizeText(row.farmerEngagement).toLowerCase() === "full time" ? 2 : normalizeText(row.farmerEngagement).toLowerCase() === "part time" ? 1 : 0) +
    (isYes(row.biogasPlantAvailable) ? 1 : 0) +
    (textIncludes(row.manureManagement, ["compost", "biogas"]) ? 1 : 0) +
    (normalizeText(row.futureDevelopmentPlans) ? 1 : 0);

  const householdSocialInclusion =
    (slugify(getGender(row)) === "female" ? 2 : slugify(getGender(row)) === "male" ? 1 : 0) +
    (youthCount >= 2 ? 2 : youthCount === 1 ? 1 : 0) +
    (familyIncome > 0 && familyIncome < 50000 ? 1 : 0);

  return {
    herdComposition: Math.min(20, herdComposition),
    cattleShedInfrastructure: Math.min(20, cattleShedInfrastructure),
    farmManagement: Math.min(15, farmManagement),
    equipmentMachinery: Math.min(10, equipment),
    grasslandFodder: Math.min(20, grasslandFodder),
    institutionalLinkage: Math.min(5, institutionalLinkage),
    operationalSustainability: Math.min(5, operationalSustainability),
    householdSocialInclusion: Math.min(5, householdSocialInclusion),
  };
};

const enrichRecord = (row: JSB5Record) => {
  const criteriaBreakdown = calculateCriteriaBreakdown(row);
  const criteriaScore = +Object.values(criteriaBreakdown).reduce((sum, value) => sum + value, 0).toFixed(1);
  const criteriaGrade = getCriteriaGrade(criteriaScore);

  return {
    ...row,
    criteriaScore,
    criteriaGrade: criteriaGrade.label,
    criteriaGradeId: criteriaGrade.id,
    criteriaBreakdown,
  };
};

const emptyStat = (): Stat => ({
  beneficiaries: 0,
  supportValue: 0,
  womenLed: 0,
  youth: 0,
  dailyMilkProduction: 0,
  dailyMilkIncome: 0,
  herdSize: 0,
  averageCriteriaScore: 0,
});

export function useJSB5Data() {
  const rows = ref<JSB5Record[]>([]);
  const isLoading = ref(true);
  const errorMessage = ref("");
  const hasLoadedOnce = ref(false);

  const selectedDistricts = ref<string[]>([]);
  const selectedManagementSystem = ref<string>("all");
  const selectedGender = ref<string>("all");
  const selectedCriteriaGrade = ref<CriteriaGradeId>("all");

  const showBeneficiaries = ref(true);
  const showBoundaries = ref(true);

  const fetchRows = async () => {
    isLoading.value = true;
    errorMessage.value = "";

    try {
      const response = await fetch("/api/v1/jsb5/beneficiaries", {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      const payload = (await response.json().catch(() => ({}))) as JSB5Response;

      if (!response.ok) {
        throw new Error(payload.message || "Unable to load JSB5 beneficiaries.");
      }

      rows.value = Array.isArray(payload.data) ? payload.data.map(enrichRecord) : [];
    } catch (error) {
      errorMessage.value =
        error instanceof Error ? error.message : "Unable to load JSB5 beneficiaries.";
      rows.value = [];
    } finally {
      isLoading.value = false;
      hasLoadedOnce.value = true;
    }
  };

  onMounted(fetchRows);

  const districts = computed<District[]>(() => {
    const grouped = new Map<
      string,
      { name: string; latTotal: number; lngTotal: number; pointCount: number }
    >();

    rows.value.forEach((row) => {
      const districtName = getDistrictName(row);
      if (!districtName) return;

      const districtId = slugify(districtName);
      const lat = getLatitude(row);
      const lng = getLongitude(row);

      if (!grouped.has(districtId)) {
        grouped.set(districtId, {
          name: districtName,
          latTotal: 0,
          lngTotal: 0,
          pointCount: 0,
        });
      }

      const bucket = grouped.get(districtId)!;

      if (lat && lng) {
        bucket.latTotal += lat;
        bucket.lngTotal += lng;
        bucket.pointCount += 1;
      }
    });

    return Array.from(grouped.entries())
      .map(([id, bucket]) => ({
        id,
        name: bucket.name,
        lat: bucket.pointCount ? +(bucket.latTotal / bucket.pointCount).toFixed(6) : 7.85,
        lng: bucket.pointCount ? +(bucket.lngTotal / bucket.pointCount).toFixed(6) : 80.75,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  const managementSystemOptions = computed<Option[]>(() => {
    const unique = Array.from(
      new Set(rows.value.map((row) => getManagementSystem(row)).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    return unique.map((label) => ({
      id: slugify(label),
      label,
    }));
  });

  const genderOptions: Option[] = [
    { id: "all", label: "All" },
    { id: "female", label: "Female" },
    { id: "male", label: "Male" },
  ];

  const criteriaGradeOptions: Option[] = [
    { id: "all", label: "All" },
    { id: "priority-1", label: "Excellent (Priority 1)" },
    { id: "priority-2", label: "Good (Priority 2)" },
    { id: "optional", label: "Satisfactory (Optional)" },
    { id: "not-eligible", label: "Not Eligible" },
  ];

  const activeDistricts = computed(() => {
    if (!selectedDistricts.value.length) {
      return districts.value;
    }

    return districts.value.filter((district) => selectedDistricts.value.includes(district.id));
  });

  const baseFilteredRows = computed(() =>
    rows.value.filter((row) => {
      const districtId = slugify(getDistrictName(row));
      const managementSystemId = slugify(getManagementSystem(row));
      const genderId = slugify(getGender(row));

      const matchesDistrict =
        !selectedDistricts.value.length || selectedDistricts.value.includes(districtId);
      const matchesManagement =
        selectedManagementSystem.value === "all" ||
        managementSystemId === selectedManagementSystem.value;
      const matchesGender =
        selectedGender.value === "all" || genderId === selectedGender.value;

      return matchesDistrict && matchesManagement && matchesGender;
    })
  );

  const filteredRows = computed(() =>
    baseFilteredRows.value.filter((row) => {
      const criteriaGradeId = normalizeText(row.criteriaGradeId);
      return selectedCriteriaGrade.value === "all" || criteriaGradeId === selectedCriteriaGrade.value;
    })
  );

  const calculateStats = (items: JSB5Record[]): Stat => {
    if (!items.length) return emptyStat();

    const femaleCount = items.filter((row) => slugify(getGender(row)) === "female").length;
    const youthCount = items.reduce(
      (sum, row) => sum + parseNumber(row.familyYouth19To35),
      0
    );
    const milkProductions = items.map((row) => parseNumber(row.dailyMilkProductionLitres));
    const milkIncomes = items.map((row) => parseNumber(row.dailyMilkIncomeLkr));
    const herdSizes = items.map((row) => parseNumber(row.totalHerdSize));
    const criteriaScores = items.map((row) => parseNumber(row.criteriaScore));

    return {
      beneficiaries: items.length,
      supportValue: items.length,
      womenLed: +((femaleCount / items.length) * 100).toFixed(1),
      youth: +((youthCount / items.length) * 100).toFixed(1),
      dailyMilkProduction: +average(milkProductions).toFixed(1),
      dailyMilkIncome: +average(milkIncomes).toFixed(0),
      herdSize: +average(herdSizes).toFixed(1),
      averageCriteriaScore: +average(criteriaScores).toFixed(1),
    };
  };

  const statsFor = (
    districtId: string,
    managementSystemId = selectedManagementSystem.value,
    genderId = selectedGender.value,
    criteriaGradeId = selectedCriteriaGrade.value
  ): Stat => {
    const districtRows = rows.value.filter((row) => {
      const matchesDistrict = slugify(getDistrictName(row)) === districtId;
      const matchesManagement =
        managementSystemId === "all" ||
        slugify(getManagementSystem(row)) === managementSystemId;
      const matchesGender =
        genderId === "all" || slugify(getGender(row)) === genderId;
      const matchesCriteria =
        criteriaGradeId === "all" || normalizeText(row.criteriaGradeId) === criteriaGradeId;

      return matchesDistrict && matchesManagement && matchesGender && matchesCriteria;
    });

    return calculateStats(districtRows);
  };

  const statsForMultiple = (
    districtIds: string[],
    managementSystemId = selectedManagementSystem.value,
    genderId = selectedGender.value,
    criteriaGradeId = selectedCriteriaGrade.value
  ): Stat => {
    const targetIds = districtIds.length ? districtIds : districts.value.map((district) => district.id);
    return calculateStats(
      rows.value.filter((row) => {
        const matchesDistrict = targetIds.includes(slugify(getDistrictName(row)));
        const matchesManagement =
          managementSystemId === "all" ||
          slugify(getManagementSystem(row)) === managementSystemId;
        const matchesGender =
          genderId === "all" || slugify(getGender(row)) === genderId;
        const matchesCriteria =
          criteriaGradeId === "all" || normalizeText(row.criteriaGradeId) === criteriaGradeId;

        return matchesDistrict && matchesManagement && matchesGender && matchesCriteria;
      })
    );
  };

  const currentStats = computed(() =>
    statsForMultiple(
      selectedDistricts.value,
      selectedManagementSystem.value,
      selectedGender.value,
      selectedCriteriaGrade.value
    )
  );

  const galleryImages = computed<GalleryImage[]>(() =>
    filteredRows.value
      .map((row, index) => {
        const src = getImageUrl(row);
        if (!src) return null;

        return {
          id: String(row._id || row.serialNumber || `jsb5-image-${index + 1}`),
          src,
          alt: getName(row),
          title: getName(row),
          district: getDistrictName(row),
        };
      })
      .filter((item): item is GalleryImage => !!item)
  );

  const toBeneficiaryCards = (items: JSB5Record[]) =>
    items.map((row, index) => ({
      id: String(row._id || row.serialNumber || `jsb5-beneficiary-${index + 1}`),
      serialNumber: normalizeText(row.serialNumber),
      name: getName(row),
      district: getDistrictName(row),
      dsd: getDsdName(row),
      gnd: getGndName(row),
      latitude: getLatitude(row),
      longitude: getLongitude(row),
      imageUrl: getImageUrl(row),
      gender: getGender(row),
      managementSystem: getManagementSystem(row),
      dailyMilkProduction: parseNumber(row.dailyMilkProductionLitres),
      dailyMilkIncome: parseNumber(row.dailyMilkIncomeLkr),
      totalFamilyIncome: parseNumber(row.totalFamilyIncomeLkr),
      totalHerdSize: parseNumber(row.totalHerdSize),
      milkBuyer: getMilkBuyer(row),
      phoneNumber: normalizeText(row.contactNumber || row.phoneNumber),
      criteriaScore: parseNumber(row.criteriaScore),
      criteriaGrade: normalizeText(row.criteriaGrade),
      criteriaGradeId: normalizeText(row.criteriaGradeId) as CriteriaGradeId,
      criteriaBreakdown: (row.criteriaBreakdown || {}) as Record<string, number>,
    }));

  const beneficiaryCards = computed<BeneficiaryCard[]>(() => toBeneficiaryCards(filteredRows.value));
  const downloadableBeneficiaryCards = computed<BeneficiaryCard[]>(() => toBeneficiaryCards(baseFilteredRows.value));

  return {
    rows,
    districts,
    managementSystemOptions,
    genderOptions,
    criteriaGradeOptions,
    selectedDistricts,
    selectedManagementSystem,
    selectedGender,
    selectedCriteriaGrade,
    showBeneficiaries,
    showBoundaries,
    activeDistricts,
    baseFilteredRows,
    filteredRows,
    currentStats,
    galleryImages,
    beneficiaryCards,
    downloadableBeneficiaryCards,
    isLoading,
    hasLoadedOnce,
    errorMessage,
    fetchRows,
    statsFor,
    statsForMultiple,
  };
}
