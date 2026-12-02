<template>
  <section class="cp-filters" :class="{ 'is-dashboard': dashboardMode }">
    <div class="container">
      <div class="cp-filters-bar">
        <div class="cp-filter-group">
          <div class="cp-filter-title">
            <span class="cp-filter-icon"><i class="bi bi-geo-alt-fill"></i></span>
            <span class="cp-filter-text">Districts</span>
            <span class="cp-filter-sub">
              <template v-if="!selectedDistricts.length">
                All {{ districts.length }}
              </template>
              <template v-else-if="selectedDistricts.length === 1">
                {{ districts.find((district) => district.id === selectedDistricts[0])?.name }}
              </template>
              <template v-else>
                {{ selectedDistricts.length }} selected
              </template>
            </span>
          </div>

          <div class="chip-row chip-scroll">
            <button
              class="chip chip-pill cp-chip-compact"
              :class="{ active: !selectedDistricts.length }"
              @click="emit('update:selectedDistricts', [])"
            >
              All
            </button>

            <button
              v-for="district in districts"
              :key="district.id"
              class="chip chip-pill cp-chip-compact"
              :class="{ active: selectedDistricts.includes(district.id) }"
              @click="toggleDistrict(district.id)"
            >
              {{ district.name }}
            </button>
          </div>
        </div>

        <div class="cp-filter-divider"></div>

        <div class="cp-filter-group">
          <div class="cp-filter-title">
            <span class="cp-filter-icon">🐄</span>
            <span class="cp-filter-text">Management System</span>
          </div>

          <div class="chip-row chip-scroll">
            <button
              class="chip chip-pill cp-chip-compact"
              :class="{ active: selectedManagementSystem === 'all' }"
              @click="emit('update:selectedManagementSystem', 'all')"
            >
              All
            </button>

            <button
              v-for="option in managementSystemOptions"
              :key="option.id"
              class="chip chip-pill cp-chip-compact"
              :class="{ active: option.id === selectedManagementSystem }"
              @click="emit('update:selectedManagementSystem', option.id)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="cp-filter-divider"></div>

        <div class="cp-filter-group">
          <div class="cp-filter-title">
            <span class="cp-filter-icon">👥</span>
            <span class="cp-filter-text">Gender</span>
          </div>

          <div class="chip-row chip-scroll">
            <button
              v-for="option in genderOptions"
              :key="option.id"
              class="chip chip-pill cp-chip-compact"
              :class="{ active: option.id === selectedGender }"
              @click="emit('update:selectedGender', option.id)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="cp-filter-divider"></div>

        <div class="cp-filter-group cp-filter-group--criteria">
          <div class="cp-filter-title">
            <span class="cp-filter-icon"><i class="bi bi-award-fill"></i></span>
            <span class="cp-filter-text">Criteria</span>
          </div>

          <div class="chip-row chip-scroll">
            <button
              v-for="option in criteriaGradeOptions"
              :key="option.id"
              class="chip chip-pill cp-chip-compact"
              :class="{ active: option.id === selectedCriteriaGrade }"
              @click="emit('update:selectedCriteriaGrade', option.id)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="cp-filter-divider"></div>

        <div class="cp-filter-group cp-filter-group--downloads">
          <div class="cp-filter-title">
            <span class="cp-filter-icon"><i class="bi bi-download"></i></span>
            <span class="cp-filter-text">Downloads</span>
            <span class="cp-filter-sub">{{ filteredRows.length }} records</span>
          </div>

          <div class="chip-row chip-scroll">
            <button
              v-for="option in criteriaGradeOptions"
              :key="`download-${option.id}`"
              class="chip chip-pill cp-chip-compact cp-chip-download"
              :disabled="!downloadCount(option.id)"
              @click="emit('downloadCriteria', option.id)"
            >
              <i class="bi bi-filetype-csv"></i>
              {{ option.id === "all" ? "All data" : option.label }}
              <span>{{ downloadCount(option.id) }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
type Option = {
  id: string;
  label: string;
};

const props = withDefaults(
  defineProps<{
    districts: { id: string; name: string }[];
    managementSystemOptions: Option[];
    genderOptions: Option[];
    criteriaGradeOptions: Option[];
    selectedDistricts: string[];
    selectedManagementSystem: string;
    selectedGender: string;
    selectedCriteriaGrade: string;
    filteredRows: { criteriaGradeId?: string }[];
    downloadRows: { criteriaGradeId?: string }[];
    dashboardMode?: boolean;
  }>(),
  {
    dashboardMode: false,
  }
);

const emit = defineEmits([
  "update:selectedDistricts",
  "update:selectedManagementSystem",
  "update:selectedGender",
  "update:selectedCriteriaGrade",
  "downloadCriteria",
]);

const toggleDistrict = (id: string) => {
  const list = props.selectedDistricts || [];
  emit(
    "update:selectedDistricts",
    list.includes(id) ? list.filter((value) => value !== id) : [...list, id]
  );
};

const downloadCount = (criteriaId: string) => {
  if (criteriaId === "all") return props.downloadRows.length;
  return props.downloadRows.filter((row) => row.criteriaGradeId === criteriaId).length;
};
</script>

<style scoped>
.cp-filters {
  padding: 0.75rem 0 0.5rem;
}

.cp-filters-bar {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 0.65rem 0.9rem;
  border-radius: 15px;
  border: 1px solid rgba(16, 24, 40, 0.06);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.97) 0%, rgba(245, 248, 252, 0.98) 100%);
  box-shadow: 0 10px 32px rgba(16, 24, 40, 0.08);
  overflow-x: auto;
}

.cp-filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  white-space: nowrap;
}

.cp-filter-group--criteria,
.cp-filter-group--downloads {
  min-width: min(680px, 80vw);
}

.cp-filter-title {
  display: flex;
  align-items: baseline;
  gap: 0.3rem;
  font-size: 0.86rem;
  color: #52627d;
}

.cp-filter-icon {
  font-size: 0.9rem;
}

.cp-filter-text {
  font-weight: 600;
}

.cp-filter-sub {
  font-size: 0.78rem;
  color: #7b879b;
}

.cp-filter-divider {
  width: 1px;
  height: 2.4rem;
  background: rgba(16, 24, 40, 0.08);
  flex-shrink: 0;
  align-self: center;
}

.chip-row {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.chip-scroll {
  overflow-x: auto;
  padding-bottom: 0.1rem;
}

.cp-chip-compact {
  font-size: 0.8rem;
  padding-inline: 0.65rem;
  padding-block: 0.2rem;
  min-height: 34px;
  border: 1px solid rgba(16, 24, 40, 0.08);
  border-radius: 999px;
  background: linear-gradient(180deg, #fbfefb 0%, #effaf1 100%);
  color: #55627c;
  font-weight: 600;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95);
}

.cp-chip-compact:hover {
  transform: translateY(-1px);
  border-color: rgba(34, 139, 84, 0.28);
}

.chip.active {
  color: #1e7b46;
  background: linear-gradient(180deg, #eefaf1 0%, #dff3e7 100%);
  border-color: rgba(34, 139, 84, 0.22);
}

.cp-chip-download {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.cp-chip-download span {
  min-width: 1.65rem;
  padding: 0.05rem 0.4rem;
  border-radius: 999px;
  background: rgba(23, 49, 83, 0.08);
  color: #173153;
  font-size: 0.74rem;
  text-align: center;
}

.cp-chip-download:disabled {
  opacity: 0.48;
  cursor: not-allowed;
  transform: none;
}

.is-dashboard .cp-filters-bar {
  padding-inline: 1rem;
}
</style>
