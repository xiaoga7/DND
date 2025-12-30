<template>
  <div class="map-tree-node">
    <div
      class="map-tree-item"
      :class="{ active: map.id === selectedMapId }"
      @click="$emit('select', map.id)"
    >
      <span class="map-name">{{ map.name }}</span>
      <button
        class="btn-add-child"
        title="建立子地圖"
        @click.stop="$emit('createChild', map.id)"
      >
        +
      </button>
    </div>
    <div
      v-if="map.childMaps && map.childMaps.length > 0"
      class="map-tree-children"
    >
      <MapTreeNode
        v-for="child in map.childMaps"
        :key="child.id"
        :map="child"
        :selected-map-id="selectedMapId"
        @select="$emit('select', $event)"
        @create-child="$emit('createChild', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Map } from '@dnd/shared';

defineProps<{
  map: Map;
  selectedMapId: string | null;
}>();

defineEmits<{
  select: [mapId: string];
  createChild: [parentMapId: string];
}>();
</script>

<style scoped>
.map-tree-node {
  margin-left: 1rem;
}

.map-tree-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.75rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  margin-bottom: 0.25rem;
}

.map-tree-item:hover {
  background: #f0f0f0;
}

.map-tree-item.active {
  background: #e3f2fd;
  font-weight: 600;
}

.map-tree-item.active .map-name {
  color: #000;
}

.map-name {
  flex: 1;
  color: #000;
}

.btn-add-child {
  padding: 0.25rem 0.5rem;
  border: 1px solid #42b983;
  border-radius: 4px;
  background: white;
  color: #42b983;
  cursor: pointer;
  font-size: 0.875rem;
  transition: all 0.2s;
  opacity: 0;
}

.map-tree-item:hover .btn-add-child {
  opacity: 1;
}

.btn-add-child:hover {
  background: #42b983;
  color: white;
}

.map-tree-children {
  margin-top: 0.25rem;
  border-left: 2px solid #e0e0e0;
  padding-left: 0.5rem;
}
</style>

