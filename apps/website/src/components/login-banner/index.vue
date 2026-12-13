<script lang="ts" setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import bannerIntro from '~/assets/images/login-intro.png'

const { t } = useI18n()
const carouselItem = computed(() => [
  {
    slogan: t('login.banner.slogan1'),
    subSlogan: t('login.banner.subSlogan1'),
    image: bannerIntro,
  },
])
</script>

<template>
  <div class="banner" w-550px>
    <div class="banner-inner">
      <UiCarousel class="carousel">
        <UiCarouselItem v-for="item in carouselItem" :key="item.slogan" class="flex items-center bg-fill-1">
          <img :src="item.image">
        </UiCarouselItem>
      </UiCarousel>
    </div>
  </div>
</template>

<style scoped>
.banner {
  display: flex;
  align-items: center;
  justify-content: center;
}

.banner-inner {
  flex: 1;
  height: 100%;
}

.carousel {
  height: 100%;
}

.carousel-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.carousel-title {
  color: var(--ui-color-fill-1);
  font-weight: 500;
  font-size: 20px;
  line-height: 28px;
}

.carousel-sub-title {
  margin-top: 8px;
  color: var(--ui-color-text-3);
  font-size: 14px;
  line-height: 22px;
}

.carousel-image {
  width: 320px;
  margin-top: 30px;
}
</style>

<style scoped>
@media (max-width: 767.98px) {
  .banner {
    display: none;
  }
}
</style>
