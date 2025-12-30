<template>
  <div class="world-header">
    <div class="world-header-main">
      <button
        class="back-button"
        @click="$emit('goBack')"
      >
        <ArrowLeft :size="20" />
      </button>
      <div class="world-info">
        <h1 class="world-name">
          {{ world.name }}
        </h1>
        <p
          v-if="world.description"
          class="world-description"
        >
          {{ world.description }}
        </p>
      </div>
    </div>
    <div class="world-header-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import type { World } from '@dnd/shared';

defineProps<{
  world: World;
}>();

defineEmits<{
  goBack: [];
}>();
</script>

<style scoped>
.world-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
  flex-wrap: wrap;
}

.world-header-main {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  flex: 1;
  min-width: 0;
}

.back-button {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: var(--transition);
  flex-shrink: 0;
  color: var(--text);
}

.back-button:hover {
  background: var(--muted);
  border-color: var(--border-hover);
}

.world-info {
  flex: 1;
  min-width: 0;
}

.world-name {
  font-size: 1.875rem;
  font-weight: var(--font-weight-bold);
  color: var(--text);
  margin: 0 0 var(--space-2) 0;
  line-height: 1.2;
  word-break: break-word;
}

.world-description {
  font-size: 0.875rem;
  color: var(--subtext);
  margin: 0;
  line-height: 1.5;
}

.world-header-actions {
  display: flex;
  gap: var(--space-2);
  align-items: center;
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .world-header {
    flex-direction: column;
  }

  .world-header-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>

