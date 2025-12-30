<template>
  <div class="empty-state">
    <div
      v-if="icon"
      class="empty-state-icon"
    >
      <component
        :is="icon"
        :size="48"
        :stroke-width="1.5"
      />
    </div>
    <h3 class="empty-state-title">
      {{ title }}
    </h3>
    <p
      v-if="description"
      class="empty-state-description"
    >
      {{ description }}
    </p>
    <div class="empty-state-actions">
      <button
        v-if="primaryAction"
        class="btn btn-primary"
        @click="primaryAction.onClick"
      >
        {{ primaryAction.label }}
      </button>
      <button
        v-if="secondaryAction"
        class="btn btn-secondary"
        @click="secondaryAction.onClick"
      >
        {{ secondaryAction.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue';

interface Action {
  label: string;
  onClick: () => void;
}

defineProps<{
  icon?: Component;
  title: string;
  description?: string;
  primaryAction?: Action;
  secondaryAction?: Action;
}>();
</script>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--space-12) var(--space-6);
  text-align: center;
  min-height: 200px;
}

.empty-state-icon {
  color: var(--subtext);
  margin-bottom: var(--space-4);
  opacity: 0.6;
}

.empty-state-title {
  font-size: 1.125rem;
  font-weight: var(--font-weight-semibold);
  color: var(--text);
  margin: 0 0 var(--space-2) 0;
}

.empty-state-description {
  font-size: 0.875rem;
  color: var(--subtext);
  margin: 0 0 var(--space-6) 0;
  max-width: 400px;
  line-height: 1.5;
}

.empty-state-actions {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
  justify-content: center;
}

.btn {
  height: 36px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  font-weight: var(--font-weight-semibold);
  font-size: 0.875rem;
  border: none;
  cursor: pointer;
  transition: var(--transition);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.btn-primary {
  background: var(--primary);
  color: white;
}

.btn-primary:hover {
  background: var(--primary-hover);
}

.btn-secondary {
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
}

.btn-secondary:hover {
  background: var(--muted);
  border-color: var(--border-hover);
}
</style>

