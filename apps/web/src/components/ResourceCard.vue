<template>
  <div class="resource-card">
    <div class="resource-card-header">
      <h3 class="resource-card-title">
        {{ title }}
      </h3>
      <span
        v-if="count > 0"
        class="resource-card-count"
      >{{ count }}</span>
    </div>
    
    <div
      v-if="count === 0"
      class="resource-card-empty"
    >
      <EmptyState
        :icon="emptyIcon"
        :title="emptyTitle"
        :description="emptyDescription"
        :primary-action="primaryCta"
        :secondary-action="secondaryCta"
      />
    </div>
    
    <div
      v-else
      class="resource-card-content"
    >
      <p
        v-if="description"
        class="resource-card-description"
      >
        {{ description }}
      </p>
      <div class="resource-card-actions">
        <button
          v-if="primaryCta"
          class="btn btn-primary"
          @click="primaryCta.onClick"
        >
          {{ primaryCta.label }}
        </button>
        <button
          v-if="secondaryCta"
          class="btn btn-secondary"
          @click="secondaryCta.onClick"
        >
          {{ secondaryCta.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue';
import EmptyState from './EmptyState.vue';

interface Action {
  label: string;
  onClick: () => void;
}

defineProps<{
  title: string;
  count: number;
  description?: string;
  primaryCta?: Action;
  secondaryCta?: Action;
  emptyIcon?: Component;
  emptyTitle: string;
  emptyDescription?: string;
}>();
</script>

<style scoped>
.resource-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: var(--space-6);
  transition: var(--transition);
  height: 100%;
  display: flex;
  flex-direction: column;
}

.resource-card:hover {
  border-color: var(--border-hover);
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.resource-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-4);
}

.resource-card-title {
  font-size: 1rem;
  font-weight: var(--font-weight-bold);
  color: var(--text);
  margin: 0;
}

.resource-card-count {
  font-size: 0.875rem;
  font-weight: var(--font-weight-semibold);
  color: var(--subtext);
  background: var(--muted);
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
}

.resource-card-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}

.resource-card-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.resource-card-description {
  font-size: 0.875rem;
  color: var(--subtext);
  margin: 0 0 var(--space-4) 0;
  line-height: 1.5;
  flex: 1;
}

.resource-card-actions {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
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

