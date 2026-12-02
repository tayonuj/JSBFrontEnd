<template>
  <section ref="sectionRef" class="cp-media">
    <div class="cp-media-inner">
      <div class="cp-media-header">
        <div>
          <span class="cp-media-kicker">Project Gallery</span>
          <h2>Beneficiary images and field profiles</h2>
        </div>
      </div>

      <div class="cp-media-tabs" role="tablist" aria-label="JSB5 media galleries">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="cp-media-tab"
          :class="{ active: activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          @click="activeTab = tab.id"
        >
          <span>{{ tab.label }}</span>
          <small>{{ tab.count }}</small>
        </button>
      </div>

      <div class="cp-media-shell">
        <div v-if="activeTab === 'images'" class="cp-panel cp-images-panel">
          <div v-if="images.length" class="cp-image-hero">
            <div class="cp-image-frame">
              <img
                v-if="activeImage"
                :key="activeImage.id"
                :src="activeImage.src"
                :alt="activeImage.alt"
                loading="eager"
                decoding="sync"
                fetchpriority="high"
                style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;"
              />
            </div>
            <div class="cp-image-browser-shell">
              <div class="cp-image-browser" :aria-label="`Image gallery with ${images.length} thumbnails`">
              <button
                v-for="image in visibleImages"
                :key="image.id"
                type="button"
                class="cp-thumb-card"
                :class="{ active: image.id === activeImage?.id }"
                @click="activeImageId = image.id"
              >
                <img
                  :src="image.src"
                  :alt="image.alt"
                  loading="lazy"
                  decoding="async"
                />
              </button>
              </div>
              <button
                v-if="hasMoreImages"
                type="button"
                class="cp-load-more-btn"
                @click="visibleImageCount += IMAGE_BATCH_SIZE"
              >
                Load more images
              </button>
            </div>
          </div>
          <div v-else class="cp-image-unavailable" role="status">
            <img
              src="/images/jsb5-image-placeholder.svg"
              alt=""
              aria-hidden="true"
            />
          </div>
        </div>

        <div v-else class="cp-panel cp-stories-panel">
          <div v-if="activeBeneficiary" class="cp-story-spotlight">
            <div class="cp-story-feature cp-beneficiary-feature">
              <div class="cp-story-visual cp-beneficiary-visual">
                <img
                  v-if="activeBeneficiary.imageUrl"
                  :src="activeBeneficiary.imageUrl"
                  :alt="activeBeneficiary.name"
                  loading="eager"
                  decoding="sync"
                  fetchpriority="high"
                />
                <div class="cp-story-title-overlay">
                  <h3>{{ activeBeneficiary.name }}</h3>
                </div>
              </div>
              <div class="cp-story-copy cp-beneficiary-copy">
                <div class="cp-meta-row">
                  <span>{{ formatLocation(activeBeneficiary) }}</span>
                  <span v-if="activeBeneficiary.managementSystem">
                    {{ activeBeneficiary.managementSystem }} system
                  </span>
                </div>

                <div class="cp-beneficiary-metrics">
                  <div class="cp-beneficiary-metric">
                    <strong>{{ formatMetric(activeBeneficiary.dailyMilkProduction, "L") }}</strong>
                    <span>Daily milk production</span>
                  </div>
                  <div class="cp-beneficiary-metric">
                    <strong>{{ formatCurrency(activeBeneficiary.dailyMilkIncome) }}</strong>
                    <span>Daily milk income</span>
                  </div>
                  <div class="cp-beneficiary-metric">
                    <strong>{{ formatMetric(activeBeneficiary.totalHerdSize) }}</strong>
                    <span>Total herd size</span>
                  </div>
                  <div class="cp-beneficiary-metric">
                    <strong>{{ activeBeneficiary.milkBuyer || "Not specified" }}</strong>
                    <span>Milk buyer</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="cp-story-browser-shell">
              <div class="cp-story-browser" :aria-label="`Beneficiary cards with ${beneficiaries.length} items`">
              <button
                v-for="beneficiary in visibleBeneficiaries"
                :key="beneficiary.id"
                type="button"
                class="cp-story-card cp-beneficiary-card"
                :class="{ active: beneficiary.id === activeBeneficiary.id }"
                @click="activeBeneficiaryId = beneficiary.id"
              >
                <img
                  v-if="beneficiary.imageUrl"
                  :src="beneficiary.imageUrl"
                  :alt="beneficiary.name"
                  loading="lazy"
                  decoding="async"
                />
                <div v-else class="cp-beneficiary-image-fallback">
                  {{ beneficiary.name?.charAt(0) || "B" }}
                </div>
                <strong>{{ beneficiary.name }}</strong>
                <span>{{ beneficiary.district || "District not available" }}</span>
              </button>
              </div>
              <button
                v-if="hasMoreBeneficiaries"
                type="button"
                class="cp-load-more-btn"
                @click="visibleBeneficiaryCount += BENEFICIARY_BATCH_SIZE"
              >
                Load more profiles
              </button>
            </div>
          </div>

          <p v-else class="cp-empty-state">
            There are currently no beneficiary profiles available for JSB5.
          </p>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";

type MediaTab = "images" | "profiles";

type GalleryImage = {
  id: string;
  src: string;
  alt: string;
};

type Beneficiary = {
  id: string;
  name?: string;
  district?: string;
  dsd?: string;
  gnd?: string;
  imageUrl?: string;
  managementSystem?: string;
  dailyMilkProduction?: number | string;
  dailyMilkIncome?: number | string;
  totalHerdSize?: number | string;
  milkBuyer?: string;
};

const props = defineProps<{
  activeTab?: MediaTab;
  images: GalleryImage[];
  beneficiaries: Beneficiary[];
}>();

const emit = defineEmits<{
  "update:activeTab": [tab: MediaTab];
}>();

const internalTab = ref<MediaTab>(props.activeTab || "images");
const activeImageId = ref<string>(props.images[0]?.id || "");
const activeBeneficiaryId = ref<string>(props.beneficiaries[0]?.id || "");
const sectionRef = ref<HTMLElement | null>(null);
const IMAGE_BATCH_SIZE = 24;
const BENEFICIARY_BATCH_SIZE = 18;
const visibleImageCount = ref(IMAGE_BATCH_SIZE);
const visibleBeneficiaryCount = ref(BENEFICIARY_BATCH_SIZE);

const formatCount = (value: number) => String(value).padStart(2, "0");

const toNumber = (value: number | string | undefined) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const formatMetric = (value: number | string | undefined, suffix = "") => {
  const numeric = toNumber(value);
  if (numeric === null) return "Not specified";
  return `${numeric.toLocaleString()}${suffix ? ` ${suffix}` : ""}`;
};

const formatCurrency = (value: number | string | undefined) => {
  const numeric = toNumber(value);
  if (numeric === null) return "Not specified";
  return `LKR ${numeric.toLocaleString()}`;
};

const formatLocation = (beneficiary: Beneficiary) =>
  [beneficiary.district, beneficiary.dsd, beneficiary.gnd].filter(Boolean).join(" · ") || "Location not available";

const activeTab = computed({
  get: () => props.activeTab || internalTab.value,
  set: (value: MediaTab) => {
    internalTab.value = value;
    emit("update:activeTab", value);
  },
});

watch(
  () => props.images,
  (images) => {
    if (images.length && !images.some((image) => image.id === activeImageId.value)) {
      activeImageId.value = images[0].id;
    }

    visibleImageCount.value = Math.min(
      Math.max(visibleImageCount.value, IMAGE_BATCH_SIZE),
      images.length || IMAGE_BATCH_SIZE
    );
  },
  { immediate: true }
);

watch(
  () => props.beneficiaries,
  (beneficiaries) => {
    if (
      beneficiaries.length &&
      !beneficiaries.some((beneficiary) => beneficiary.id === activeBeneficiaryId.value)
    ) {
      activeBeneficiaryId.value = beneficiaries[0].id;
    }

    visibleBeneficiaryCount.value = Math.min(
      Math.max(visibleBeneficiaryCount.value, BENEFICIARY_BATCH_SIZE),
      beneficiaries.length || BENEFICIARY_BATCH_SIZE
    );
  },
  { immediate: true }
);

const tabs = computed(() => [
  { id: "images", label: "Image gallery", count: formatCount(props.images.length) },
  { id: "profiles", label: "Beneficiary profiles", count: formatCount(props.beneficiaries.length) },
]);

const activeImage = computed(() =>
  props.images.find((image) => image.id === activeImageId.value) || props.images[0] || null
);

const visibleImages = computed(() => props.images.slice(0, visibleImageCount.value));
const hasMoreImages = computed(() => visibleImageCount.value < props.images.length);

const activeBeneficiary = computed(() =>
  props.beneficiaries.find((beneficiary) => beneficiary.id === activeBeneficiaryId.value) ||
  props.beneficiaries[0] ||
  null
);

const visibleBeneficiaries = computed(() =>
  props.beneficiaries.slice(0, visibleBeneficiaryCount.value)
);
const hasMoreBeneficiaries = computed(
  () => visibleBeneficiaryCount.value < props.beneficiaries.length
);

const scrollToSection = () => {
  sectionRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
};

defineExpose({
  scrollToSection,
});
</script>

<style scoped>
.cp-media {
  padding: 0.5rem 0 3rem;
  scroll-margin-top: 2rem;
}

.cp-media-inner {
  width: 100%;
  padding: 1.5rem;
  border-radius: 24px;
  border: 1px solid rgba(16, 24, 40, 0.06);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(246, 249, 253, 0.98) 100%);
  box-shadow: 0 10px 32px rgba(16, 24, 40, 0.06);
}

.cp-media-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.cp-media-header h2 {
  margin: 0.45rem 0 0;
  font-size: clamp(1.8rem, 3vw, 2.35rem);
  line-height: 1.02;
  letter-spacing: -0.04em;
  color: #12233f;
}

.cp-media-kicker,
.cp-panel-label {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #1f7a3f;
}

.cp-media-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.cp-media-tab {
  border: 1px solid rgba(16, 24, 40, 0.08);
  background: linear-gradient(180deg, #fbfdff 0%, #f2f7fd 100%);
  color: #51607b;
  border-radius: 999px;
  padding: 0.85rem 1.05rem;
  min-width: 168px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  font-weight: 600;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95);
  transition: border-color 0.2s ease, color 0.2s ease, transform 0.2s ease,
    box-shadow 0.2s ease, background 0.2s ease;
}

.cp-media-tab small {
  color: #7b879b;
}

.cp-media-tab.active {
  background: linear-gradient(135deg, #2ea44f 0%, #1f7a3f 100%);
  color: #ffffff;
  border-color: transparent;
  box-shadow: 0 10px 20px rgba(31, 122, 63, 0.22);
}

.cp-media-tab.active small {
  color: rgba(255, 255, 255, 0.75);
}

.cp-media-tab:not(.active):hover {
  transform: translateY(-1px);
  border-color: rgba(31, 122, 63, 0.22);
  color: #1f7a3f;
}

.cp-panel {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(245, 248, 252, 0.98) 100%);
  border: 1px solid rgba(16, 24, 40, 0.06);
  border-radius: 22px;
  padding: 1.5rem;
  box-shadow: 0 10px 32px rgba(16, 24, 40, 0.05);
}

.cp-images-panel {
  --cp-image-gallery-height: 460px;
}

.cp-image-unavailable {
  min-height: 360px;
  display: grid;
  place-items: center;
  align-content: center;
  text-align: center;
  color: #59687e;
}

.cp-image-unavailable img {
  width: min(100%, 520px);
  max-height: 280px;
  object-fit: contain;
  border-radius: 18px;
}

.cp-image-hero,
.cp-story-spotlight {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(300px, 0.85fr);
  gap: 1.25rem;
  align-items: stretch;
}

.cp-images-panel .cp-image-hero {
  height: var(--cp-image-gallery-height);
  min-height: var(--cp-image-gallery-height);
}

.cp-image-frame,
.cp-story-visual {
  border-radius: 20px;
  overflow: hidden;
  min-height: 380px;
  background: linear-gradient(180deg, #edf4fb 0%, #e5eef8 100%);
  border: 1px solid rgba(16, 24, 40, 0.05);
}

.cp-image-frame img,
.cp-story-visual img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cp-image-browser,
.cp-story-copy {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 0.85rem;
}

.cp-image-browser-shell,
.cp-story-browser-shell {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  min-height: 0;
}

.cp-images-panel .cp-image-browser-shell {
  height: 100%;
  max-height: 100%;
}

.cp-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.cp-meta-row span {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 0.5rem 0.8rem;
  background: linear-gradient(180deg, #fbfdff 0%, #f2f7fd 100%);
  border: 1px solid rgba(16, 24, 40, 0.08);
  color: #51607b;
  font-size: 0.9rem;
  font-weight: 600;
}

.cp-image-browser {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  max-height: 100%;
  overflow-y: auto;
  padding-right: 0.35rem;
  align-content: start;
}

.cp-images-panel .cp-image-frame {
  position: relative;
  height: 100%;
  min-height: 0;
  max-height: 100%;
}

.cp-images-panel .cp-image-frame img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cp-image-browser::-webkit-scrollbar,
.cp-story-browser::-webkit-scrollbar {
  width: 8px;
}

.cp-image-browser::-webkit-scrollbar-thumb,
.cp-story-browser::-webkit-scrollbar-thumb {
  background: rgba(31, 122, 63, 0.28);
  border-radius: 999px;
}

.cp-image-browser::-webkit-scrollbar-track,
.cp-story-browser::-webkit-scrollbar-track {
  background: rgba(16, 24, 40, 0.05);
  border-radius: 999px;
}

.cp-story-feature {
  display: grid;
  grid-template-rows: minmax(220px, 1fr) auto;
  height: 600px;
  border-radius: 20px;
  overflow: hidden;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(245, 248, 252, 0.98) 100%);
  border: 1px solid rgba(16, 24, 40, 0.06);
}

.cp-story-browser {
  height: 600px;
  overflow-y: auto;
  padding-right: 0.35rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.9rem;
  align-content: start;
}

.cp-load-more-btn {
  align-self: stretch;
  border: 1px solid rgba(31, 122, 63, 0.16);
  background: linear-gradient(180deg, #fbfefc 0%, #eef8f1 100%);
  color: #1f7a3f;
  border-radius: 16px;
  padding: 0.85rem 1rem;
  font-size: 0.92rem;
  font-weight: 700;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.cp-load-more-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(31, 122, 63, 0.28);
  box-shadow: 0 10px 22px rgba(31, 122, 63, 0.12);
}

.cp-thumb-card,
.cp-story-card {
  border: 1px solid rgba(16, 24, 40, 0.08);
  background: linear-gradient(180deg, #fbfdff 0%, #f2f7fd 100%);
  border-radius: 18px;
  padding: 0.6rem;
  text-align: left;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.cp-thumb-card:hover,
.cp-story-card:hover,
.cp-thumb-card.active,
.cp-story-card.active {
  transform: translateY(-2px);
  border-color: rgba(31, 122, 63, 0.26);
  box-shadow: 0 10px 24px rgba(16, 24, 40, 0.08);
}

.cp-thumb-card img,
.cp-story-card img {
  width: 100%;
  height: 104px;
  object-fit: cover;
  border-radius: 14px;
  display: block;
}

.cp-story-feature .cp-story-visual {
  min-height: 0;
  border-radius: 0;
  border: 0;
  position: relative;
}

.cp-story-title-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 2rem 1.5rem 1rem;
  background: linear-gradient(to top, rgba(18, 35, 63, 0.9) 0%, rgba(18, 35, 63, 0) 100%);
  display: flex;
  align-items: flex-end;
}

.cp-story-title-overlay h3 {
  margin: 0;
  color: #ffffff;
  font-size: 1.6rem;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

.cp-story-feature .cp-story-copy {
  padding: 1.1rem 1.1rem 1.2rem;
  gap: 0.95rem;
}

.cp-story-browser .cp-story-card {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  grid-template-areas:
    "image title"
    "image district";
  gap: 0.2rem 0.85rem;
  align-items: center;
}

.cp-story-browser .cp-story-card img,
.cp-story-browser .cp-beneficiary-image-fallback {
  grid-area: image;
  width: 96px;
  height: 82px;
  margin: 0;
}

.cp-story-browser .cp-story-card strong {
  grid-area: title;
  align-self: end;
}

.cp-story-browser .cp-story-card span {
  grid-area: district;
  align-self: start;
}

.cp-story-card strong,
.cp-story-card span {
  color: #62708a;
  font-size: 0.85rem;
}

.cp-story-card strong {
  color: #12233f;
  margin-bottom: 0.2rem;
}

.cp-beneficiary-copy {
  justify-content: space-between;
}

.cp-beneficiary-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.cp-beneficiary-metric {
  display: grid;
  gap: 0.3rem;
  padding: 0.95rem 1rem;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(251, 253, 255, 1) 0%, rgba(242, 247, 253, 1) 100%);
  border: 1px solid rgba(16, 24, 40, 0.08);
}

.cp-beneficiary-metric strong {
  color: #12233f;
  font-size: 1rem;
}

.cp-beneficiary-metric span {
  color: #62708a;
  font-size: 0.85rem;
}

.cp-beneficiary-image-fallback {
  border-radius: 14px;
  background: linear-gradient(135deg, #2ea44f 0%, #1f7a3f 100%);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.6rem;
  font-weight: 700;
}

.cp-empty-state {
  margin: 0;
  color: #62708a;
}

@media (max-width: 991px) {
  .cp-media-inner {
    padding: 1.5rem;
  }

  .cp-image-hero,
  .cp-story-spotlight {
    grid-template-columns: 1fr;
  }

  .cp-image-frame,
  .cp-story-visual {
    min-height: 280px;
  }

  .cp-images-panel .cp-image-hero {
    height: auto;
    min-height: 0;
  }

  .cp-image-browser {
    flex: none;
    height: auto;
    max-height: none;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    padding-right: 0;
  }

  .cp-images-panel .cp-image-frame {
    height: auto;
  }

  .cp-images-panel .cp-image-browser-shell {
    height: auto;
  }

  .cp-story-feature,
  .cp-story-browser {
    height: auto;
  }

  .cp-story-browser {
    padding-right: 0;
  }
}

@media (max-width: 768px) {
  .cp-beneficiary-metrics {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 575px) {
  .cp-media {
    padding: 0.5rem 0 2.5rem;
  }

  .cp-media-inner {
    border-radius: 22px;
    padding: 1.1rem;
  }

  .cp-panel {
    padding: 1rem;
    border-radius: 18px;
  }

  .cp-media-tab {
    width: 100%;
  }

  .cp-story-browser .cp-story-card {
    grid-template-columns: 80px minmax(0, 1fr);
  }

  .cp-story-browser .cp-story-card img,
  .cp-story-browser .cp-beneficiary-image-fallback {
    width: 80px;
    height: 74px;
  }
}
</style>
