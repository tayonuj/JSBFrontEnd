<template>
  <PublicShell>
    <div class="cp-page">
      <JSB5Hero
        :images="galleryImages"
        :isLoading="isLoading"
        @openMedia="openMediaSection"
      />

      <section v-if="errorMessage && hasLoadedOnce" class="jsb-panel jsb5-state-panel jsb5-state-panel--error">
        <div class="jsb5-state jsb5-state--error">
          <div>
            <h2>Could not load JSB 5 data</h2>
            <p>{{ errorMessage }}</p>
          </div>
          <button class="btn btn-primary" type="button" @click="fetchRows">
            Try again
          </button>
        </div>
      </section>

      <template v-else>
        <section class="jsb-panel jsb-panel--filters">
          <div v-if="isLoading" class="jsb-filter-skeleton-grid">
            <div
              v-for="index in 3"
              :key="`jsb5-filter-skeleton-${index}`"
              class="jsb-filter-skeleton-card"
            >
              <span class="jsb-skeleton jsb-skeleton--filter-title"></span>
              <span class="jsb-skeleton jsb-skeleton--filter-control"></span>
            </div>
          </div>

          <JSB5Filters
            v-else
            :districts="districts"
            :managementSystemOptions="managementSystemOptions"
            :genderOptions="genderOptions"
            :criteriaGradeOptions="criteriaGradeOptions"
            v-model:selectedDistricts="selectedDistricts"
            v-model:selectedManagementSystem="selectedManagementSystem"
            v-model:selectedGender="selectedGender"
            v-model:selectedCriteriaGrade="selectedCriteriaGrade"
            :dashboardMode="true"
            :filteredRows="beneficiaryCards"
            :downloadRows="downloadableBeneficiaryCards"
            @downloadCriteria="downloadCriteriaRows"
          />
        </section>

        <JSB5StatsCharts
          :districts="districts"
          :managementSystemOptions="managementSystemOptions"
          :selectedDistricts="selectedDistricts"
          :selectedManagementSystem="selectedManagementSystem"
          :selectedGender="selectedGender"
          :selectedCriteriaGrade="selectedCriteriaGrade"
          :filteredRows="beneficiaryCards"
          :currentStats="currentStats"
          :statsFor="statsFor"
          :showBeneficiaries="showBeneficiaries"
          :showBoundaries="showBoundaries"
          :isSkeletonLoading="isLoading"
        />

        <JSB5MediaSection
          v-if="!isLoading"
          ref="mediaSectionRef"
          v-model:activeTab="activeMediaTab"
          :images="galleryImages"
          :beneficiaries="beneficiaryCards"
        />
      </template>
    </div>
  </PublicShell>
</template>

<script setup lang="ts">
import { nextTick, ref } from "vue";
import PublicShell from "../../Landing/PublicShell.vue";
import JSB5Filters from "./JSB5Filters.vue";
import JSB5Hero from "./JSB5Hero.vue";
import JSB5MediaSection from "./JSB5MediaSection.vue";
import JSB5StatsCharts from "./JSB5StatsCharts.vue";
import { useJSB5Data } from "./useJSB5Data";

type MediaTab = "images" | "profiles";

const activeMediaTab = ref<MediaTab>("images");
const mediaSectionRef = ref<InstanceType<typeof JSB5MediaSection> | null>(null);

const {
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
  currentStats,
  galleryImages,
  beneficiaryCards,
  downloadableBeneficiaryCards,
  isLoading,
  hasLoadedOnce,
  errorMessage,
  fetchRows,
  statsFor,
} = useJSB5Data();

const openMediaSection = async (tab: MediaTab) => {
  activeMediaTab.value = tab;
  await nextTick();
  mediaSectionRef.value?.scrollToSection();
};

const csvHeaders = [
  ["serialNumber", "Serial Number"],
  ["name", "Farmer Name"],
  ["district", "District"],
  ["dsd", "DSD"],
  ["gnd", "GND"],
  ["gender", "Gender"],
  ["phoneNumber", "Phone Number"],
  ["managementSystem", "Management System"],
  ["totalHerdSize", "Total Herd Size"],
  ["dailyMilkProduction", "Daily Milk Production Litres"],
  ["dailyMilkIncome", "Daily Milk Income LKR"],
  ["totalFamilyIncome", "Total Family Income LKR"],
  ["milkBuyer", "Milk Buyer"],
  ["criteriaScore", "Criteria Score"],
  ["criteriaGrade", "Criteria Grade"],
  ["herdComposition", "Herd Composition"],
  ["cattleShedInfrastructure", "Cattle Shed Infrastructure"],
  ["farmManagement", "Farm Management Practices"],
  ["equipmentMachinery", "Equipment And Machinery"],
  ["grasslandFodder", "Grassland And Fodder Cultivation"],
  ["institutionalLinkage", "Institutional Linkage"],
  ["operationalSustainability", "Operational And Sustainability"],
  ["householdSocialInclusion", "Household And Social Inclusion"],
];

const csvEscape = (value: unknown) => {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const downloadCsv = (filename: string, rows: any[]) => {
  const csvRows = [
    csvHeaders.map(([, label]) => csvEscape(label)).join(","),
    ...rows.map((row) =>
      csvHeaders
        .map(([key]) => csvEscape(row[key] ?? row.criteriaBreakdown?.[key]))
        .join(",")
    ),
  ];

  const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const downloadCriteriaRows = (criteriaId: string) => {
  const rows =
    criteriaId === "all"
      ? downloadableBeneficiaryCards.value
      : downloadableBeneficiaryCards.value.filter((row) => row.criteriaGradeId === criteriaId);
  const label = criteriaGradeOptions.find((option) => option.id === criteriaId)?.label || "Criteria";
  const filename = `jsb5-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}.csv`;
  downloadCsv(filename, rows);
};
</script>

<style scoped>
.jsb5-state-panel {
  padding: 1.25rem 1.4rem;
}

.jsb5-state-panel--error {
  border-color: rgba(178, 47, 47, 0.2);
  background: rgba(255, 247, 247, 0.92);
}

.jsb-filter-skeleton-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.jsb-filter-skeleton-card {
  padding: 18px 16px;
  border-radius: 16px;
  background: linear-gradient(180deg, #fbfdff 0%, #f4f8fd 100%);
  border: 1px solid rgba(16, 24, 40, 0.06);
}

.jsb-skeleton {
  position: relative;
  display: inline-block;
  overflow: hidden;
  border-radius: 999px;
  background: linear-gradient(90deg, #edf2f8 0%, #f8fbff 50%, #edf2f8 100%);
  background-size: 200% 100%;
  animation: jsb-skeleton-shimmer 1.4s ease-in-out infinite;
}

.jsb-skeleton--filter-title {
  display: block;
  width: 96px;
  height: 12px;
  margin-bottom: 14px;
}

.jsb-skeleton--filter-control {
  display: block;
  width: 100%;
  height: 42px;
  border-radius: 12px;
}

.jsb5-state {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  color: #1c63d6;
  font-weight: 700;
}

.jsb5-state i {
  font-size: 1.1rem;
}

.jsb5-state--error {
  color: inherit;
}

.jsb5-state--error h2 {
  margin: 0;
  color: #7b1e1e;
}

.jsb5-state--error p {
  margin: 0.4rem 0 0;
  color: #6b7280;
}

@media (max-width: 960px) {
  .jsb5-state {
    flex-direction: column;
    align-items: flex-start;
  }

  .jsb-filter-skeleton-grid {
    grid-template-columns: 1fr;
  }
}

@keyframes jsb-skeleton-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
</style>
