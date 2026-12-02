<template>
  <section class="cp-hero">
    <div class="container cp-hero-inner">
      <div class="cp-hero-text">
        <template v-if="isLoading">
          <span class="jsb-skeleton jsb-skeleton--hero-eyebrow"></span>
          <span class="jsb-skeleton jsb-skeleton--hero-title"></span>
          <span class="jsb-skeleton jsb-skeleton--hero-title jsb-skeleton--hero-title-short"></span>
          <span class="jsb-skeleton jsb-skeleton--hero-lead"></span>
          <span class="jsb-skeleton jsb-skeleton--hero-lead"></span>
          <span class="jsb-skeleton jsb-skeleton--hero-lead jsb-skeleton--hero-lead-short"></span>
        </template>

        <template v-else>
          <p class="cp-hero-eyebrow">Climate Promise • Component 5</p>
          <h2>
            Net-Zero, Nature-Positive Dairy: Climate-Smart Dairy Value Chains through Energy
            Transition &amp; Nature-Based Solutions
          </h2>
          <p class="cp-hero-lead">
            Climate-Smart Dairy: empowering a Resilient Future for Sri Lanka’s Dairy Farmers.
            Sri Lanka’s dairy farmers are facing growing pressures from climate change, rising
            costs, declining productivity and rural inequality—with women, youth and vulnerable
            estate communities among those most affected. The Climate-Smart Dairy Project is
            transforming this challenge into an opportunity by building a more resilient,
            inclusive and low-carbon dairy sector in climate-vulnerable areas, particularly
            Kilinochchi and Nuwara Eliya. Building on UNDP’s Climate Promise and previous
            investments in renewable energy, climate-resilient agriculture and just transition
            pathways, the project brings practical innovations closer to smallholder farmers. It
            combines clean energy, climate-smart dairy technologies, improved animal housing,
            sustainable fodder production, efficient milk collection and stronger value chains to
            improve productivity while reducing environmental impacts. 750 smallholder farmers,
            including 400 women and 350 men, and 100 government officers will directly benefit
            from the intervention. A further 5,000 people are expected to benefit indirectly,
            including family members, youth agri-entrepreneurs, veterinary and animal-health
            professionals, milk collectors and other community members.
          </p>
        </template>

        <div class="cp-hero-badges">
          <button
            type="button"
            class="cp-hero-badge cp-hero-badge-button"
            :disabled="isLoading"
            @click="emit('openMedia', 'images')"
          >
            <span class="dot dot-green"></span>
            Photo gallery
          </button>
          <button
            type="button"
            class="cp-hero-badge cp-hero-badge-button"
            :disabled="isLoading"
            @click="emit('openMedia', 'profiles')"
          >
            <span class="dot dot-blue"></span>
            Beneficiary profiles
          </button>
        </div>
      </div>

      <div class="cp-hero-media">
        <div class="cp-hero-image main-image hero-carousel" :class="{ 'is-skeleton': isLoading }">
          <div v-if="isLoading" class="hero-carousel-skeleton">
            <span class="jsb-skeleton jsb-skeleton--hero-image"></span>
          </div>

          <div class="hero-carousel-track" :style="carouselTrackStyle">
            <div
              v-for="image in carouselImages"
              :key="image.id"
              class="hero-carousel-slide"
            >
              <img :src="image.src" :alt="image.alt" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

type MediaTab = "images" | "profiles";

const props = defineProps<{
  images: { id: string; src: string; alt: string }[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  openMedia: [tab: MediaTab];
}>();

const isLoading = computed(() => !!props.isLoading);

const activeImageIndex = ref(0);
let autoplayTimer: ReturnType<typeof setInterval> | null = null;

const carouselImages = computed(() => {
  if (props.images.length) {
    return props.images.slice(0, 6);
  }

  return [
    {
      id: "jsb5-fallback",
      src: "/images/jsb5-image-placeholder.svg",
      alt: "JSB 5 project image temporarily unavailable",
    },
  ];
});

const carouselTrackStyle = computed(() => ({
  transform: `translateX(-${activeImageIndex.value * 100}%)`,
}));

const startAutoplay = () => {
  autoplayTimer = setInterval(() => {
    activeImageIndex.value = (activeImageIndex.value + 1) % carouselImages.value.length;
  }, 2800);
};

onMounted(() => {
  startAutoplay();
});

onBeforeUnmount(() => {
  if (autoplayTimer) {
    clearInterval(autoplayTimer);
  }
});
</script>

<style scoped>
.cp-hero-eyebrow {
  color: #1f7a3f;
}

.cp-hero-media {
  display: flex;
  align-items: flex-start;
}

.hero-carousel {
  display: flex;
  align-items: stretch;
  flex: 1 1 auto;
  height: clamp(320px, 30vw, 420px);
  position: relative;
}

.hero-carousel-track {
  display: flex;
  height: 100%;
  width: 100%;
  transition: transform 0.6s ease;
}

.hero-carousel.is-skeleton .hero-carousel-track {
  visibility: hidden;
}

.hero-carousel-skeleton {
  position: absolute;
  inset: 0;
  display: flex;
}

.hero-carousel-slide {
  display: flex;
  align-items: stretch;
  min-width: 100%;
  height: 100%;
}

.hero-carousel-slide > img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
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

.jsb-skeleton--hero-eyebrow {
  width: 170px;
  height: 14px;
  margin-bottom: 18px;
}

.jsb-skeleton--hero-title {
  display: block;
  width: 100%;
  height: 34px;
  margin-bottom: 10px;
  border-radius: 16px;
}

.jsb-skeleton--hero-title-short {
  width: 72%;
}

.jsb-skeleton--hero-lead {
  display: block;
  width: 100%;
  height: 14px;
  margin-top: 10px;
  border-radius: 10px;
}

.jsb-skeleton--hero-lead-short {
  width: 78%;
}

.jsb-skeleton--hero-image {
  width: 100%;
  height: 100%;
  border-radius: 24px;
}

.cp-hero-badge-button:disabled {
  opacity: 0.65;
  cursor: default;
  pointer-events: none;
}

@keyframes jsb-skeleton-shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}

@media (max-width: 1024px) {
  .cp-hero-media,
  .hero-carousel {
    min-height: 220px;
    height: 220px;
  }
}

</style>
