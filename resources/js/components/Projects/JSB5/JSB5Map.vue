<template>
  <section ref="mapSectionRef" class="cp-map-section">
    <div class="cp-map-card" :class="{ 'cp-map-card--embedded': embedded }">
      <div v-if="!embedded" class="cp-map-header">
        <h3>Map view – {{ districtLabel }}</h3>
        <p>
          The map highlights JSB 5 dairy beneficiaries and administrative boundaries for the
          selected district filters.
        </p>
      </div>

      <div class="cp-progress-container" v-if="loadingProgress > 0">
        <div class="cp-progress-bar" :style="{ width: loadingProgress + '%' }"></div>
      </div>

      <div ref="mapContainerRef" id="jsb5-map" class="cp-map"></div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useJSB5Map } from "./useJSB5Map";

const props = defineProps<{
  districts: any[];
  selectedDistricts: string[];
  selectedManagementSystem: string;
  selectedGender: string;
  selectedCriteriaGrade: string;
  filteredRows: any[];
  statsFor: Function;
  showBeneficiaries: boolean;
  showBoundaries: boolean;
  embedded?: boolean;
}>();

const embedded = computed(() => !!props.embedded);

const primaryDistrict = computed(() => {
  const ids = props.selectedDistricts || [];

  if (ids.length) {
    const found = props.districts.find((district) => district.id === ids[0]);
    if (found) return found;
  }

  return props.districts[0];
});

const districtLabel = computed(() => {
  const ids = props.selectedDistricts || [];

  if (!ids.length) return "All districts";
  if (ids.length === 1) {
    const district = props.districts.find((item) => item.id === ids[0]);
    return district?.name ?? "Selected district";
  }

  return "Multiple districts";
});

const mapSectionRef = ref<HTMLElement | null>(null);
const mapContainerRef = ref<HTMLElement | null>(null);
let resizeObserver: ResizeObserver | null = null;

const { initMap, updateLayers, recenterOnDistricts, loadingProgress, refreshSize } =
  useJSB5Map(props, primaryDistrict, mapContainerRef);

onMounted(async () => {
  await nextTick();
  initMap();

  nextTick(() => {
    refreshSize();
    updateLayers(true);
  });

  if (window.ResizeObserver && mapSectionRef.value) {
    resizeObserver = new ResizeObserver(() => {
      refreshSize();
    });

    resizeObserver.observe(mapSectionRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});

watch(
  () => props.selectedDistricts.slice(),
    () => {
      recenterOnDistricts();
      updateLayers(true);
    }
);

watch(
  () => [
    props.selectedManagementSystem,
    props.selectedGender,
    props.selectedCriteriaGrade,
    props.filteredRows.length,
    props.showBeneficiaries,
    props.showBoundaries,
  ],
  () => {
    updateLayers();
  }
);
</script>

<style scoped>
.cp-map-section {
  padding: 1rem 0 0.5rem;
  min-width: 0;
  height: 100%;
}

.cp-map-card {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.97) 0%, rgba(245, 248, 252, 0.98) 100%);
  border-radius: 18px;
  padding: 0.75rem 1rem 0.75rem;
  border: 1px solid rgba(16, 24, 40, 0.06);
  box-shadow: 0 10px 32px rgba(16, 24, 40, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  height: 100%;
}

.cp-map-card--embedded {
  background: transparent;
  border: 0;
  box-shadow: none;
  padding: 0;
  gap: 0;
}

.cp-map-header {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.cp-map-header h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: #12233f;
}

.cp-map-header p {
  margin: 0;
  font-size: 0.82rem;
  color: #6a7487;
}

.cp-progress-container {
  width: 100%;
  height: 4px;
  background: rgba(42, 123, 243, 0.1);
  margin-top: 6px;
  border-radius: 999px;
  overflow: hidden;
}

.cp-progress-bar {
  height: 4px;
  background: linear-gradient(90deg, #69c7ff, #2b93e0);
  transition: width 0.3s ease-in-out;
}

.cp-map {
  width: 100%;
  max-width: 100%;
  flex: 1 1 auto;
  min-height: 320px;
  border-radius: 14px;
  overflow: hidden;
  margin-top: 8px;
}

.cp-map-card--embedded .cp-map {
  margin-top: 0;
}

:deep(.leaflet-container) {
  background: #f7fafc;
}

:deep(.jsb5-map-popup) {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
}

:deep(.jsb5-map-popup__image) {
  width: 74px;
  height: 74px;
  object-fit: cover;
  border-radius: 12px;
}

:deep(.jsb5-map-popup__body h4) {
  margin: 0 0 0.4rem;
  font-size: 0.95rem;
  color: #12233f;
}

:deep(.jsb5-map-popup__body p) {
  margin: 0.18rem 0;
  font-size: 0.78rem;
  color: #4a5870;
}

:deep(.fp1-cluster) {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 1px solid rgba(19, 78, 74, 0.35);
  background: rgba(20, 184, 166, 0.16);
  box-shadow: 0 8px 18px rgba(15, 23, 42, 0.12);
  backdrop-filter: blur(4px);
}

:deep(.fp1-cluster span) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  border-radius: 999px;
  color: #134e4a;
  font-size: 11px;
  font-weight: 700;
}

:deep(.fp1-cluster--sm) {
  width: 34px !important;
  height: 34px !important;
}

:deep(.fp1-cluster--md) {
  width: 38px !important;
  height: 38px !important;
  background: rgba(13, 148, 136, 0.18);
}

:deep(.fp1-cluster--lg) {
  width: 42px !important;
  height: 42px !important;
  background: rgba(15, 118, 110, 0.22);
}

@media (max-width: 1024px) {
  .cp-map-section,
  .cp-map-card {
    height: auto;
  }

  .cp-map {
    flex: none;
    height: 260px;
    min-height: 260px;
  }
}
</style>
