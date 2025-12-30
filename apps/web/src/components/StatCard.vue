<template>
  <div class="stat-card">
    <div
      v-if="icon"
      class="stat-icon"
    >
      <component
        :is="icon"
        :size="20"
        :stroke-width="2"
      />
    </div>
    <div class="stat-content">
      <div class="stat-label">
        {{ label }}
      </div>
      <div class="stat-value">
        {{ value }}
      </div>
      <div
        v-if="hint"
        class="stat-hint"
      >
        {{ hint }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue';

defineProps<{
  label: string;
  value: string | number;
  hint?: string;
  icon?: Component;
}>();
</script>

<style scoped>
.stat-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: var(--space-4);
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  transition: var(--transition);
}

.stat-card:hover {
  border-color: var(--border-hover);
  box-shadow: var(--shadow-sm);
}

.stat-icon {
  color: var(--subtext);
  flex-shrink: 0;
  margin-top: 2px;
}

.stat-content {
  flex: 1;
  min-width: 0;
}

.stat-label {
  font-size: 0.75rem;
  font-weight: var(--font-weight-medium);
  color: var(--subtext);
  text-transform: uppercase;
  letter-spacing: 0.025em;
  margin-bottom: var(--space-1);
}

.stat-value {
  font-size: 1.5rem;
  font-weight: var(--font-weight-bold);
  color: var(--text);
  line-height: 1.2;
}

.stat-hint {
  font-size: 0.75rem;
  color: var(--subtext);
  margin-top: var(--space-1);
}
</style>

