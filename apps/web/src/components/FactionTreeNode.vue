<template>
  <div class="faction-tree-node">
    <div
      class="faction-tree-item"
      :class="{ active: isSelected }"
      :style="{ paddingLeft: `${level * 1.5 + 0.75}rem` }"
      @click="$emit('select', faction.id)"
    >
      <span class="faction-name">{{ faction.name }}</span>
      <button
        class="btn-add-child"
        title="建立子派系"
        @click.stop="$emit('createChild', faction.id)"
      >
        +
      </button>
    </div>
    <FactionTreeNode
      v-for="child in childFactions"
      :key="child.id"
      :faction="child"
      :all-factions="allFactions"
      :level="level + 1"
      @select="$emit('select', $event)"
      @create-child="$emit('createChild', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Faction } from '@dnd/shared';

const props = defineProps<{
  faction: Faction;
  allFactions: Faction[];
  level: number;
}>();

defineEmits<{
  select: [factionId: string];
  createChild: [parentFactionId: string];
}>();

const childFactions = computed(() => {
  return props.allFactions.filter((f) => f.parentFactionId === props.faction.id);
});

const isSelected = computed(() => {
  // This would need to be passed from parent, but for now we'll just use a simple check
  return false;
});
</script>

<style scoped>
.faction-tree-node {
  margin-bottom: 0.25rem;
}

.faction-tree-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.75rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.faction-tree-item:hover {
  background: #f0f0f0;
}

.faction-tree-item.active {
  background: #e3f2fd;
  font-weight: 600;
}

.faction-tree-item.active .faction-name {
  color: #000000;
}

.faction-name {
  flex: 1;
  color: #000000;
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

.faction-tree-item:hover .btn-add-child {
  opacity: 1;
}

.btn-add-child:hover {
  background: #42b983;
  color: white;
}
</style>

