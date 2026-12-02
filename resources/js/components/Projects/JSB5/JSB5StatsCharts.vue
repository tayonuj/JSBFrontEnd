<template>
  <section class="cp-main">
    <section class="jsb-stats-grid" aria-label="Key statistics">
      <template v-if="isSkeletonLoading">
        <article
          v-for="index in 5"
          :key="`jsb5-stat-skeleton-${index}`"
          class="jsb-stat-card jsb-stat-card--skeleton"
        >
          <span class="jsb-skeleton jsb-skeleton--icon"></span>
          <div class="jsb-stat-card__content">
            <span class="jsb-skeleton jsb-skeleton--value"></span>
            <span class="jsb-skeleton jsb-skeleton--label"></span>
            <span class="jsb-skeleton jsb-skeleton--detail"></span>
          </div>
        </article>
      </template>

      <article
        v-else
        v-for="card in statCards"
        :key="card.label"
        class="jsb-stat-card"
      >
        <span class="jsb-stat-card__icon" :class="card.iconClass">
          <i class="bi" :class="card.icon"></i>
        </span>

        <div class="jsb-stat-card__content">
          <strong>{{ card.value }}</strong>
          <span>{{ card.label }}</span>
          <small>{{ card.detail }}</small>
        </div>
      </article>
    </section>

    <section class="jsb-dashboard-grid">
      <article class="jsb-panel jsb-panel--overview">
        <div class="jsb-panel__header">
          <div>
            <h2>Project Overview</h2>
          </div>
        </div>

          <div class="jsb-overview-visuals">
            <div class="jsb-mini-panel">
              <div class="jsb-mini-panel__title">Beneficiaries by District</div>
              <div class="jsb-chart-shell">
                <div v-show="isSkeletonLoading" class="jsb-chart-skeleton">
                  <span class="jsb-skeleton jsb-skeleton--chart"></span>
                </div>
                <div ref="barChartDiv" v-show="!isSkeletonLoading" class="cp-chart-container"></div>
              </div>
            </div>

            <div class="jsb-mini-panel">
              <div class="jsb-mini-panel__title">Distribution by Management System</div>
              <div class="jsb-chart-shell">
                <div v-show="isSkeletonLoading" class="jsb-chart-skeleton">
                  <span class="jsb-skeleton jsb-skeleton--chart jsb-skeleton--chart-round"></span>
                </div>
                <div v-show="!isSkeletonLoading" class="donut-chart-wrap">
                  <div ref="donutChartDiv" class="cp-chart-container"></div>
                  <div class="donut-center-total">
                    <strong>{{ supportMixTotal.toLocaleString() }}</strong>
                  <span>Total</span>
                </div>
              </div>
              <div v-if="donutLegendItems.length" class="jsb-donut-legend" aria-label="Management legend">
                <div
                  v-for="item in donutLegendItems"
                  :key="item.category"
                  class="jsb-donut-legend__item"
                >
                  <span class="jsb-donut-legend__label">
                    <span
                      class="jsb-donut-legend__swatch"
                      :style="{ backgroundColor: item.color }"
                      aria-hidden="true"
                    ></span>
                    <span class="jsb-donut-legend__text" :title="item.category">{{ item.category }}</span>
                  </span>
                  <span class="jsb-donut-legend__value">{{ item.percentage }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>

      <article class="jsb-panel jsb-panel--map">
        <div class="jsb-map-card">
          <JSB5Map
            :districts="districts"
            :selectedDistricts="selectedDistricts"
            :selectedManagementSystem="selectedManagementSystem"
            :selectedGender="selectedGender"
            :selectedCriteriaGrade="selectedCriteriaGrade"
            :filteredRows="filteredRows"
            :statsFor="statsFor"
            :showBeneficiaries="showBeneficiaries"
            :showBoundaries="showBoundaries"
            :embedded="true"
          />

        </div>
      </article>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import JSB5Map from "./JSB5Map.vue";
import * as am5 from "@amcharts/amcharts5";
import * as am5xy from "@amcharts/amcharts5/xy";
import * as am5percent from "@amcharts/amcharts5/percent";
import am5themes_Animated from "@amcharts/amcharts5/themes/Animated";

const props = defineProps<{
  districts: any[];
  managementSystemOptions: { id: string; label: string }[];
  selectedDistricts: string[];
  selectedManagementSystem: string;
  selectedGender: string;
  selectedCriteriaGrade: string;
  filteredRows: any[];
  statsFor: Function;
  currentStats: {
    beneficiaries: number;
    womenLed: number;
    dailyMilkProduction: number;
    dailyMilkIncome: number;
    herdSize: number;
  };
  showBeneficiaries: boolean;
  showBoundaries: boolean;
  isSkeletonLoading?: boolean;
}>();

const currentDistrictLabel = computed(() => {
  const ids = props.selectedDistricts || [];
  if (!ids.length) return "All districts";
  if (ids.length === 1) {
    const district = props.districts.find((item) => item.id === ids[0]);
    return district?.name ?? "Selected district";
  }
  return "Multiple districts";
});

const activeDistricts = computed(() => {
  const ids = props.selectedDistricts || [];
  if (!ids.length) return props.districts;
  return props.districts.filter((district) => ids.includes(district.id));
});

const currentSelectionLabel = computed(() => {
  const parts = [];

  if (props.selectedManagementSystem !== "all") {
    parts.push(
      props.managementSystemOptions.find((option) => option.id === props.selectedManagementSystem)?.label ||
      "Management system"
    );
  } else {
    parts.push("All management systems");
  }

  if (props.selectedGender !== "all") {
    parts.push(props.selectedGender === "female" ? "Female" : "Male");
  }

  return parts.join(" · ");
});

const barData = computed(() =>
  activeDistricts.value.map((district) => ({
    district: district.name,
    value: props.statsFor(
      district.id,
      props.selectedManagementSystem,
      props.selectedGender,
      props.selectedCriteriaGrade
    ).beneficiaries,
  }))
);

const donutData = computed(() => {
  const targetDistrictIds = props.selectedDistricts.length
    ? props.selectedDistricts
    : props.districts.map((district) => district.id);

  const options = props.selectedManagementSystem === "all"
    ? props.managementSystemOptions
    : props.managementSystemOptions.filter((option) => option.id === props.selectedManagementSystem);

  return options
    .map((option) => ({
      category: option.label,
      value: targetDistrictIds.reduce(
        (sum, districtId) =>
          sum + props.statsFor(districtId, option.id, props.selectedGender, props.selectedCriteriaGrade).beneficiaries,
        0
      ),
    }))
    .filter((item) => item.value > 0);
});

const supportMixTotal = computed(() =>
  donutData.value.reduce((sum, item) => sum + item.value, 0)
);

const statCards = computed(() => [
  {
    icon: "bi-people-fill",
    iconClass: "is-forest",
    value: props.currentStats.beneficiaries.toLocaleString(),
    label: "Beneficiaries Reached",
    detail: currentSelectionLabel.value,
  },
  {
    icon: "bi-geo-alt-fill",
    iconClass: "is-emerald",
    value: activeDistricts.value.length.toLocaleString(),
    label: "Districts Covered",
    detail: currentDistrictLabel.value,
  },
  {
    icon: "bi-gender-female",
    iconClass: "is-mint",
    value: `${props.currentStats.womenLed}%`,
    label: "Women Representation",
    detail: "Share of beneficiary households",
  },
  {
    icon: "bi-droplet-half",
    iconClass: "is-lime",
    value: `${props.currentStats.dailyMilkProduction.toLocaleString()} L`,
    label: "Avg. Daily Milk Production",
    detail: "Per beneficiary record",
  },
  {
    icon: "bi-cash-stack",
    iconClass: "is-olive",
    value: `LKR ${props.currentStats.dailyMilkIncome.toLocaleString()}`,
    label: "Avg. Daily Milk Income",
    detail: `Avg. herd size ${props.currentStats.herdSize.toLocaleString()}`,
  },
]);

const chartPalette = ["#1f7a3f", "#2ea44f", "#4ca85c", "#78c179", "#9ad79b"];
const isSkeletonLoading = computed(() => !!props.isSkeletonLoading);

const barChartDiv = ref<HTMLElement | null>(null);
const donutChartDiv = ref<HTMLElement | null>(null);
let barRoot: am5.Root | null = null;
let donutRoot: am5.Root | null = null;

const hideAmChartLogo = (root: am5.Root | null) => {
  if (!root) return;
  (root as any)._logo?.dispose();
};

const resetRoot = (root: am5.Root | null) => {
  if (root) {
    root.dispose();
  }
};

const renderBarChart = () => {
  if (!barChartDiv.value) return;

  resetRoot(barRoot);
  barRoot = am5.Root.new(barChartDiv.value);
  hideAmChartLogo(barRoot);
  barRoot.setThemes([am5themes_Animated.new(barRoot)]);

  const chart = barRoot.container.children.push(
    am5xy.XYChart.new(barRoot, {
      layout: barRoot.verticalLayout,
      panX: false,
      panY: false,
    })
  );

  const xAxis = chart.xAxes.push(
    am5xy.CategoryAxis.new(barRoot, {
      categoryField: "district",
      renderer: am5xy.AxisRendererX.new(barRoot, {
        minGridDistance: 30,
      }),
    })
  );

  const yAxis = chart.yAxes.push(
    am5xy.ValueAxis.new(barRoot, {
      renderer: am5xy.AxisRendererY.new(barRoot, {}),
      min: 0,
    })
  );

  const series = chart.series.push(
    am5xy.ColumnSeries.new(barRoot, {
      name: "Beneficiaries",
      xAxis,
      yAxis,
      valueYField: "value",
      categoryXField: "district",
      tooltip: am5.Tooltip.new(barRoot, {
        labelText: "{categoryX}: {valueY}",
      }),
    })
  );

  series.columns.template.setAll({
    fill: am5.color(chartPalette[1]),
    stroke: am5.color(chartPalette[0]),
    cornerRadiusTL: 10,
    cornerRadiusTR: 10,
  });

  xAxis.data.setAll(barData.value);
  series.data.setAll(barData.value);
};

const renderDonutChart = () => {
  if (!donutChartDiv.value) return;

  resetRoot(donutRoot);
  donutRoot = am5.Root.new(donutChartDiv.value);
  hideAmChartLogo(donutRoot);
  donutRoot.setThemes([am5themes_Animated.new(donutRoot)]);

  const chart = donutRoot.container.children.push(
    am5percent.PieChart.new(donutRoot, {
      innerRadius: am5.percent(68),
      layout: donutRoot.verticalLayout,
    })
  );

  const series = chart.series.push(
    am5percent.PieSeries.new(donutRoot, {
      categoryField: "category",
      valueField: "value",
      alignLabels: false,
    })
  );

  series.slices.template.setAll({
    strokeOpacity: 0,
  });

  series.labels.template.set("forceHidden", true);
  series.ticks.template.set("forceHidden", true);

  donutData.value.forEach((item, index) => {
    item["sliceSettings"] = {
      fill: am5.color(chartPalette[index % chartPalette.length]),
    };
  });

  series.data.setAll(donutData.value as any);
};

const donutLegendItems = computed(() => {
  const total = supportMixTotal.value || 1;

  return donutData.value.map((item, index) => ({
    category: item.category,
    color: chartPalette[index % chartPalette.length],
    percentage: `${((item.value / total) * 100).toFixed(1)}%`,
  }));
});

watch(
  () => [
    props.selectedDistricts.slice().join("|"),
    props.selectedManagementSystem,
    props.selectedGender,
    props.selectedCriteriaGrade,
    props.filteredRows.length,
  ],
  () => {
    renderBarChart();
    renderDonutChart();
  }
);

onMounted(() => {
  renderBarChart();
  renderDonutChart();
});

onBeforeUnmount(() => {
  resetRoot(barRoot);
  resetRoot(donutRoot);
});
</script>

<style scoped>
.cp-chart-container {
  width: 100%;
  height: 260px;
}

.jsb-stat-card--skeleton {
  pointer-events: none;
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

.jsb-skeleton--icon {
  width: 58px;
  height: 58px;
  border-radius: 50%;
}

.jsb-skeleton--value {
  width: 92px;
  height: 26px;
}

.jsb-skeleton--label {
  width: 150px;
  height: 14px;
  margin-top: 6px;
}

.jsb-skeleton--detail {
  width: 130px;
  height: 12px;
  margin-top: 6px;
}

.jsb-chart-skeleton {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 260px;
}

.jsb-skeleton--chart {
  width: 100%;
  height: 100%;
  border-radius: 18px;
}

.jsb-skeleton--chart-round {
  width: min(240px, 100%);
  height: min(240px, 100%);
  border-radius: 50%;
}

.donut-chart-wrap .cp-chart-container {
  height: 230px;
}

.jsb-donut-legend {
  display: grid;
  gap: 0.55rem;
  margin-top: 0.75rem;
}

.jsb-donut-legend__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.84rem;
  color: #45556f;
}

.jsb-donut-legend__label {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.jsb-donut-legend__swatch {
  width: 12px;
  height: 12px;
  border-radius: 999px;
  flex: 0 0 auto;
}

.jsb-donut-legend__text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.jsb-donut-legend__value {
  font-weight: 700;
  color: #173153;
}

.donut-center-total {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.donut-center-total strong {
  font-size: 1.35rem;
  color: #12233f;
}

.donut-center-total span {
  font-size: 0.8rem;
  color: #607089;
}

.donut-chart-wrap {
  position: relative;
}

.jsb-map-card {
  position: relative;
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  height: 100%;
  border-radius: 20px;
  background: transparent;
  padding: 0;
  overflow: hidden;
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
