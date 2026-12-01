<script setup lang="ts">
import GrooveboxDemo from './GrooveboxDemo.vue'
</script>

<template>
  <div class="groovebox-hero">
    <GrooveboxDemo compact />
  </div>
</template>

<style scoped>
.groovebox-hero {
  width: min(100%, 850px);
  margin: 0 auto 42px;
  padding-inline: 24px;
}
</style>
