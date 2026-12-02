<template>
  <section class="cp-hero">
    <div class="container cp-hero-inner">
      <div class="cp-hero-text">
        <p class="cp-hero-eyebrow">Climate Promise • Component 2</p>
        <h2>
          Enhancing Food and Energy Security through the promotion of Green Technologies

          & Renewable Energy for wider uptake among Vulnerable Smallholder Farmers in Sri Lanka        </h2>
        <p class="cp-hero-lead">
          The project focused on strengthening food and energy security in Sri Lanka by promoting renewable energy–based green agricultural technologies among vulnerable smallholder farmers, particularly women and youth. Implemented by UNDP with funding of nearly USD 1 million from the Government of Japan, it targeted climate‑vulnerable dry‑zone communities in the North‑Western and Eastern Provinces. The initiative enhanced agricultural productivity, reduced dependence on fossil fuels, and supported resilient livelihoods through solar-powered irrigation, energy‑efficient agricultural equipment, and climate‑smart practices. It directly supported 50,000 women and youth from smallholder farming families and indirectly benefited an additional 80,000–100,000 community members. Overall, the project contributed to improved food security, inclusive rural economic recovery, women’s empowerment, and progress toward green and net‑zero development pathways in Sri Lanka.        </p>

        <div class="cp-hero-badges">
          <button
            type="button"
            class="cp-hero-badge cp-hero-badge-button"
            @click="emit('openMedia', 'images')"
          >
            <span class="dot dot-green"></span>
            Photo gallery
          </button>
          <button
            type="button"
            class="cp-hero-badge cp-hero-badge-button"
            @click="emit('openMedia', 'stories')"
          >
            <span class="dot dot-blue"></span>
            Success stories
          </button>
          <button
            type="button"
            class="cp-hero-badge cp-hero-badge-button"
            @click="emit('openMedia', 'videos')"
          >
            <span class="dot dot-gold"></span>
            Video gallery
          </button>
        </div>
      </div>

      <div class="cp-hero-media">
        <div class="cp-hero-image main-image hero-carousel">
          <div class="hero-carousel-track" :style="carouselTrackStyle">
            <div
              v-for="image in carouselImages"
              :key="image.src"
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

const emit = defineEmits<{
  openMedia: [tab: "images" | "stories" | "videos"];
}>();

const carouselImages = [
  { src: "/images/JSB2/jsb_2_3.jpg", alt: "Climate Promise component 2 image 1" },
  { src: "/images/JSB2/jsb_2_11.jpg", alt: "Climate Promise component 2 image 2" },
  { src: "/images/JSB2/jsb_2_20.jpg", alt: "Climate Promise component 2 image 3" },
  { src: "/images/JSB2/jsb_2_25.jpg", alt: "Climate Promise component 2 image 4" },
];

const activeImageIndex = ref(0);
let autoplayTimer: ReturnType<typeof setInterval> | null = null;

const carouselTrackStyle = computed(() => ({
  transform: `translateX(-${activeImageIndex.value * 100}%)`
}));

const startAutoplay = () => {
  autoplayTimer = setInterval(() => {
    activeImageIndex.value = (activeImageIndex.value + 1) % carouselImages.length;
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
}

.hero-carousel-track {
  display: flex;
  height: 100%;
  width: 100%;
  transition: transform 0.6s ease;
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

@media (max-width: 1024px) {
  .cp-hero-media,
  .hero-carousel {
    min-height: 220px;
    height: 220px;
  }
}
</style>
