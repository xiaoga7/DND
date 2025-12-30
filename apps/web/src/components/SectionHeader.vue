<template>
  <div class="section-header">
    <h2 class="section-title">
      {{ title }}
    </h2>
    <div class="section-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
}>();
</script>

<style scoped>
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-4);
}

.section-title {
  font-size: 1.25rem;
  font-weight: var(--font-weight-bold);
  color: var(--text);
  margin: 0;
}

.section-actions {
  display: flex;
  gap: var(--space-2);
  align-items: center;
}
</style>

