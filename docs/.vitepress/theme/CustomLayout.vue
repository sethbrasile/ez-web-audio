<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
import { defineAsyncComponent } from 'vue'
import LlmsFooter from './components/LlmsFooter.vue'

const { Layout } = DefaultTheme
const GrooveboxHero = defineAsyncComponent(() => import('./components/GrooveboxHero.vue'))
</script>

<template>
  <Layout>
    <template #home-hero-after>
      <GrooveboxHero />
    </template>
    <template #doc-footer-before>
      <LlmsFooter />
    </template>
  </Layout>
</template>
