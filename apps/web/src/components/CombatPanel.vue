<template>
  <div class="combat-panel section">
    <div class="combat-header">
      <h2>⚔️ 戰鬥</h2>
      <div v-if="encounter" class="combat-meta">
        <span class="status-badge" :data-status="encounter.status">{{ statusLabel }}</span>
        <span v-if="encounter.status !== 'preparing'">回合 {{ encounter.round }}</span>
      </div>
    </div>

    <!-- No encounter: start form (DM) -->
    <div v-if="!encounter && isDM" class="start-form">
      <div class="form-row">
        <input v-model="formName" type="text" placeholder="遭遇名稱" class="input" />
        <select v-model="formMapId" class="input">
          <option value="">無戰鬥地圖</option>
          <option v-for="m in maps" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </div>
      <div class="monster-pick">
        <label>加入怪物</label>
        <div v-for="(row, idx) in monsterRows" :key="idx" class="monster-row">
          <select v-model="row.monsterId" class="input">
            <option value="">選擇怪物</option>
            <option v-for="mon in monsters" :key="mon.id" :value="mon.id">
              {{ mon.name }} (HP {{ mon.hitPoints ?? '?' }})
            </option>
          </select>
          <input v-model.number="row.count" type="number" min="1" max="12" class="input count" />
          <button type="button" class="btn-tiny" @click="monsterRows.splice(idx, 1)">✕</button>
        </div>
        <button type="button" class="btn-link" @click="monsterRows.push({ monsterId: '', count: 1 })">
          + 怪物種類
        </button>
      </div>
      <label class="check">
        <input v-model="includeParty" type="checkbox" />
        自動加入場次參與者
      </label>
      <button class="btn btn-primary" :disabled="creating" @click="createEncounter">
        {{ creating ? '建立中...' : '開始遭遇' }}
      </button>
    </div>

    <div v-else-if="!encounter" class="empty">
      <p>目前沒有進行中的戰鬥</p>
    </div>

    <template v-else>
      <!-- DM controls -->
      <div v-if="isDM" class="dm-controls">
        <button class="btn btn-secondary" @click="doRollInit" :disabled="busy">擲先攻</button>
        <button
          v-if="encounter.status === 'preparing'"
          class="btn btn-primary"
          @click="doStart"
          :disabled="busy"
        >
          开战
        </button>
        <button
          v-if="encounter.status === 'active'"
          class="btn btn-primary"
          @click="doNextTurn"
          :disabled="busy"
        >
          下一回合
        </button>
        <button class="btn btn-danger" @click="doEnd" :disabled="busy">結束戰鬥</button>
        <select v-if="maps.length" v-model="mapSelect" class="input map-select" @change="changeMap">
          <option value="">無地圖</option>
          <option v-for="m in maps" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </div>

      <!-- Initiative list -->
      <div class="initiative-list">
        <div
          v-for="(c, idx) in sortedCombatants"
          :key="c.id"
          class="init-row"
          :class="{
            active: encounter.status === 'active' && idx === encounter.turnIndex,
            mine: isMyCombatant(c),
            hidden: c.isHidden,
          }"
        >
          <span class="init-score">{{ c.initiative }}</span>
          <span class="init-name">
            {{ c.name }}
            <span class="kind-tag">{{ c.kind === 'pc' ? 'PC' : '敵' }}</span>
            <span v-if="c.isHidden" class="hidden-tag">隱藏</span>
          </span>
          <div class="init-hp">
            <button
              v-if="canEditCombatant(c)"
              class="btn-hp"
              @click="adjustCombatantHp(c, -1)"
            >-1</button>
            <template v-if="canEditCombatant(c)">
              <input
                class="hp-input"
                type="number"
                :value="c.hpCurrent"
                min="0"
                :max="c.hpMax"
                @change="onHpInput(c, $event)"
              />
            </template>
            <span v-else>{{ c.hpCurrent }}</span>
            <span class="hp-max">/ {{ c.hpMax }}</span>
            <button
              v-if="canEditCombatant(c)"
              class="btn-hp"
              @click="adjustCombatantHp(c, 1)"
            >+1</button>
          </div>
          <span class="init-ac">AC {{ c.ac }}</span>
          <button
            v-if="isDM"
            class="btn-tiny"
            :title="c.isHidden ? '向玩家顯示' : '對玩家隱藏'"
            @click="toggleHidden(c)"
          >
            {{ c.isHidden ? '🔒' : '👁' }}
          </button>
          <button v-if="isDM" class="btn-tiny danger" @click="removeCombatant(c.id)">✕</button>
        </div>
      </div>

      <!-- DM: add monster mid-fight -->
      <div v-if="isDM && monsters.length" class="add-mid">
        <select v-model="addMonsterId" class="input">
          <option value="">加入怪物...</option>
          <option v-for="mon in monsters" :key="mon.id" :value="mon.id">{{ mon.name }}</option>
        </select>
        <button class="btn btn-secondary" :disabled="!addMonsterId || busy" @click="addMonster">
          加入
        </button>
      </div>

      <!-- Battle map -->
      <div v-if="battleMap" class="battle-map-wrap">
        <h3>戰鬥地圖：{{ battleMap.name }}</h3>
        <div
          ref="mapCanvas"
          class="battle-canvas"
          @click="onMapClick"
        >
          <img
            v-if="battleMap.imageUrl"
            :src="battleMap.imageUrl"
            :alt="battleMap.name"
            class="map-bg"
            draggable="false"
          />
          <div v-else class="map-placeholder">無地圖圖片（仍可放置 token）</div>
          <div
            v-for="c in sortedCombatants"
            :key="'tok-' + c.id"
            class="token"
            :class="{
              active: encounter.status === 'active' && sortedCombatants[encounter.turnIndex]?.id === c.id,
              mine: isMyCombatant(c),
            }"
            :style="tokenStyle(c)"
            @mousedown.stop="startDrag(c, $event)"
            :title="c.name"
          >
            <span class="token-label">{{ tokenInitial(c.name) }}</span>
            <span class="token-hp">{{ c.hpCurrent }}</span>
          </div>
        </div>
        <p v-if="isDM" class="hint">點擊地圖放置選中單位；拖曳 token 移動。目前選中：{{ selectedName }}</p>
        <div v-if="isDM" class="token-select">
          <label>放置單位：</label>
          <select v-model="placeCombatantId" class="input">
            <option value="">（拖曳移動即可）</option>
            <option v-for="c in sortedCombatants" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
      </div>
      <div v-else-if="isDM" class="empty small">
        <p>尚未指定戰鬥地圖。請在上方下拉選單選擇地圖。</p>
      </div>
    </template>

    <p v-if="localError" class="error">{{ localError }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { api } from '../services/api';
import { useAuth } from '../composables/useAuth';
import { useSessionStore } from '../stores/session';
import type { EncounterCombatant, Map, Monster } from '@dnd/shared';

const props = defineProps<{
  worldId: string;
  sessionId: string;
}>();

const { isDM, currentUser } = useAuth();
const sessionStore = useSessionStore();

const maps = ref<Map[]>([]);
const monsters = ref<Monster[]>([]);
const creating = ref(false);
const busy = ref(false);
const localError = ref<string | null>(null);

const formName = ref('戰鬥');
const formMapId = ref('');
const includeParty = ref(true);
const monsterRows = ref<Array<{ monsterId: string; count: number }>>([
  { monsterId: '', count: 1 },
]);
const addMonsterId = ref('');
const mapSelect = ref('');
const placeCombatantId = ref('');
const mapCanvas = ref<HTMLElement | null>(null);

const encounter = computed(() => sessionStore.encounter);

const statusLabel = computed(() => {
  const s = encounter.value?.status;
  if (s === 'preparing') return '準備中';
  if (s === 'active') return '進行中';
  if (s === 'ended') return '已結束';
  return '';
});

const sortedCombatants = computed(() => {
  const list = encounter.value?.combatants ?? [];
  return [...list].sort((a, b) => b.initiative - a.initiative || a.createdAt.localeCompare(b.createdAt));
});

const battleMap = computed(() => encounter.value?.map ?? null);

const selectedName = computed(() => {
  const c = sortedCombatants.value.find((x) => x.id === placeCombatantId.value);
  return c?.name || '無';
});

watch(
  () => encounter.value?.mapId,
  (id) => {
    mapSelect.value = id || '';
  },
  { immediate: true }
);

const isMyCombatant = (c: EncounterCombatant) =>
  !!c.pcId && c.pc?.userId === currentUser.value?.id;

const canEditCombatant = (c: EncounterCombatant) => {
  if (isDM.value) return true;
  return isMyCombatant(c);
};

const tokenInitial = (name: string) => name.slice(0, 1);

const tokenStyle = (c: EncounterCombatant) => ({
  left: `${c.tokenX ?? 50}%`,
  top: `${c.tokenY ?? 50}%`,
  background: c.tokenColor || (c.kind === 'pc' ? '#3498db' : '#e74c3c'),
});

async function loadResources() {
  try {
    const [m, mon] = await Promise.all([
      api.getWorldMaps(props.worldId),
      api.getWorldMonsters(props.worldId),
    ]);
    // flatten map tree
    const flat: Map[] = [];
    const walk = (nodes: Map[]) => {
      for (const n of nodes) {
        flat.push(n);
        if (n.childMaps?.length) walk(n.childMaps);
      }
    };
    walk(m);
    maps.value = flat;
    monsters.value = mon;
  } catch (e) {
    console.error(e);
  }
}

async function createEncounter() {
  creating.value = true;
  localError.value = null;
  try {
    const monstersPayload = monsterRows.value
      .filter((r) => r.monsterId)
      .map((r) => ({ monsterId: r.monsterId, count: r.count || 1 }));
    const enc = await api.createEncounter(props.sessionId, {
      name: formName.value || '戰鬥',
      mapId: formMapId.value || null,
      includeParticipants: includeParty.value,
      monsters: monstersPayload,
    });
    sessionStore.setEncounter(enc);
  } catch (e) {
    localError.value = e instanceof Error ? e.message : '建立失敗';
  } finally {
    creating.value = false;
  }
}

async function applyEncounter(fn: () => Promise<import('@dnd/shared').Encounter>) {
  busy.value = true;
  localError.value = null;
  try {
    const enc = await fn();
    sessionStore.setEncounter(enc.status === 'ended' ? null : enc);
  } catch (e) {
    localError.value = e instanceof Error ? e.message : '操作失敗';
  } finally {
    busy.value = false;
  }
}

const doRollInit = () => applyEncounter(() => api.rollInitiative(encounter.value!.id));
const doStart = () => applyEncounter(() => api.startEncounter(encounter.value!.id));
const doNextTurn = () => applyEncounter(() => api.nextTurn(encounter.value!.id));
const doEnd = () => applyEncounter(() => api.endEncounter(encounter.value!.id));

async function changeMap() {
  if (!encounter.value) return;
  await applyEncounter(() =>
    api.updateEncounter(encounter.value!.id, { mapId: mapSelect.value || null })
  );
}

async function adjustCombatantHp(c: EncounterCombatant, delta: number) {
  const hp = Math.max(0, Math.min(c.hpMax, c.hpCurrent + delta));
  await applyEncounter(() => api.updateCombatant(c.id, { hpCurrent: hp }));
}

async function onHpInput(c: EncounterCombatant, event: Event) {
  const val = parseInt((event.target as HTMLInputElement).value, 10);
  if (isNaN(val)) return;
  await applyEncounter(() =>
    api.updateCombatant(c.id, { hpCurrent: Math.max(0, Math.min(c.hpMax, val)) })
  );
}

async function toggleHidden(c: EncounterCombatant) {
  await applyEncounter(() => api.updateCombatant(c.id, { isHidden: !c.isHidden }));
}

async function removeCombatant(id: string) {
  await applyEncounter(() => api.deleteCombatant(id));
}

async function addMonster() {
  const mon = monsters.value.find((m) => m.id === addMonsterId.value);
  if (!mon || !encounter.value) return;
  const hp = mon.hitPoints ?? 1;
  await applyEncounter(() =>
    api.addCombatant(encounter.value!.id, {
      kind: 'monster',
      monsterId: mon.id,
      name: mon.name,
      hpCurrent: hp,
      hpMax: hp,
      ac: mon.armorClass ?? 10,
      initiative: 0,
      isHidden: false,
    })
  );
  addMonsterId.value = '';
}

function onMapClick(event: MouseEvent) {
  if (!isDM.value || !placeCombatantId.value || !mapCanvas.value) return;
  const rect = mapCanvas.value.getBoundingClientRect();
  const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
  const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
  applyEncounter(() =>
    api.updateCombatant(placeCombatantId.value, { tokenX: x, tokenY: y })
  );
}

let dragId: string | null = null;

function startDrag(c: EncounterCombatant, event: MouseEvent) {
  if (!isDM.value && !isMyCombatant(c)) return;
  dragId = c.id;
  placeCombatantId.value = c.id;
  const onMove = (e: MouseEvent) => {
    if (!dragId || !mapCanvas.value) return;
    const rect = mapCanvas.value.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    // optimistic local update
    const enc = sessionStore.encounter;
    if (enc?.combatants) {
      const target = enc.combatants.find((x) => x.id === dragId);
      if (target) {
        target.tokenX = x;
        target.tokenY = y;
      }
    }
  };
  const onUp = async (e: MouseEvent) => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    if (!dragId || !mapCanvas.value) return;
    const id = dragId;
    dragId = null;
    const rect = mapCanvas.value.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    await applyEncounter(() => api.updateCombatant(id, { tokenX: x, tokenY: y }));
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  event.preventDefault();
}

onMounted(loadResources);
</script>

<style scoped>
.combat-panel {
  grid-column: 1 / -1;
}

.combat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.combat-header h2 {
  margin: 0;
  color: #2c3e50;
}

.combat-meta {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  font-size: 0.9rem;
  color: #666;
}

.status-badge {
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  color: white;
}

.status-badge[data-status='preparing'] {
  background: #f39c12;
}

.status-badge[data-status='active'] {
  background: #27ae60;
}

.status-badge[data-status='ended'] {
  background: #7f8c8d;
}

.start-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.form-row {
  display: flex;
  gap: 0.5rem;
}

.input {
  padding: 0.45rem 0.6rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.9rem;
  flex: 1;
}

.input.count {
  width: 4rem;
  flex: 0;
}

.monster-pick {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.monster-row {
  display: flex;
  gap: 0.4rem;
  align-items: center;
}

.check {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  font-size: 0.9rem;
}

.btn-link {
  background: none;
  border: none;
  color: #2980b9;
  cursor: pointer;
  text-align: left;
  padding: 0;
}

.dm-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
  align-items: center;
}

.map-select {
  max-width: 200px;
}

.btn {
  padding: 0.4rem 0.8rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 600;
}

.btn-primary {
  background: #8e44ad;
  color: white;
}

.btn-secondary {
  background: #ecf0f1;
  color: #2c3e50;
}

.btn-danger {
  background: #e74c3c;
  color: white;
}

.initiative-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 1rem;
}

.init-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.65rem;
  background: #f8f9fa;
  border-radius: 6px;
  border-left: 3px solid transparent;
}

.init-row.active {
  border-left-color: #f1c40f;
  background: #fff9e6;
}

.init-row.mine {
  border-left-color: #27ae60;
}

.init-row.hidden {
  opacity: 0.65;
}

.init-score {
  font-weight: 700;
  min-width: 2rem;
  text-align: center;
  background: #2c3e50;
  color: white;
  border-radius: 4px;
  padding: 0.15rem 0.35rem;
  font-size: 0.85rem;
}

.init-name {
  flex: 1;
  font-weight: 600;
  display: flex;
  gap: 0.35rem;
  align-items: center;
}

.kind-tag,
.hidden-tag {
  font-size: 0.7rem;
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  background: #dfe6e9;
  font-weight: 500;
}

.hidden-tag {
  background: #95a5a6;
  color: white;
}

.init-hp {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.9rem;
}

.hp-input {
  width: 3rem;
  text-align: center;
  padding: 0.15rem;
  border: 1px solid #ddd;
  border-radius: 3px;
}

.hp-max {
  color: #888;
}

.init-ac {
  font-size: 0.85rem;
  color: #666;
  min-width: 3.5rem;
}

.btn-hp,
.btn-tiny {
  border: 1px solid #bdc3c7;
  background: white;
  border-radius: 3px;
  cursor: pointer;
  padding: 0.15rem 0.4rem;
  font-size: 0.75rem;
}

.btn-tiny.danger {
  color: #e74c3c;
}

.add-mid {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.battle-map-wrap h3 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
  color: #2c3e50;
}

.battle-canvas {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  background: #2c3e50;
  border-radius: 8px;
  overflow: hidden;
  user-select: none;
  cursor: crosshair;
}

.map-bg {
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
}

.map-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #bdc3c7;
}

.token {
  position: absolute;
  width: 36px;
  height: 36px;
  margin-left: -18px;
  margin-top: -18px;
  border-radius: 50%;
  border: 2px solid white;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: grab;
  color: white;
  font-size: 0.7rem;
  font-weight: 700;
  z-index: 2;
}

.token.active {
  box-shadow: 0 0 0 3px #f1c40f, 0 2px 6px rgba(0, 0, 0, 0.35);
}

.token.mine {
  border-color: #2ecc71;
}

.token-label {
  line-height: 1;
}

.token-hp {
  font-size: 0.55rem;
  opacity: 0.9;
  line-height: 1;
}

.hint {
  font-size: 0.8rem;
  color: #888;
  margin-top: 0.4rem;
}

.token-select {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-top: 0.5rem;
  font-size: 0.85rem;
}

.empty {
  color: #888;
  text-align: center;
  padding: 1rem;
}

.empty.small {
  padding: 0.5rem;
  font-size: 0.85rem;
}

.error {
  color: #e74c3c;
  margin-top: 0.5rem;
}
</style>
