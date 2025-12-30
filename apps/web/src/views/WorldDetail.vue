<template>
  <div class="world-detail">
    <div
      v-if="loading"
      class="loading"
    >
      載入中...
    </div>
    <div
      v-else-if="error"
      class="error"
    >
      {{ error }}
    </div>
    <div
      v-else-if="world"
      class="content"
    >
      <!-- Header -->
      <WorldHeader
        :world="world"
        @go-back="goBack"
      >
        <template #actions>
          <button
            class="btn btn-primary"
            @click="showEditModal = true"
          >
            編輯
          </button>
          <button
            class="btn btn-danger"
            :disabled="deleting"
            @click="handleDelete"
          >
            {{ deleting ? '刪除中...' : '刪除' }}
          </button>
        </template>
      </WorldHeader>

      <!-- KPI Stats -->
      <div class="kpi-grid">
        <StatCard
          label="建立時間"
          :value="formatDateShort(world.createdAt)"
          :hint="formatDateFull(world.createdAt)"
          :icon="Calendar"
        />
        <StatCard
          label="更新時間"
          :value="formatDateShort(world.updatedAt)"
          :hint="formatDateFull(world.updatedAt)"
          :icon="Clock"
        />
        <StatCard
          label="會話數"
          :value="sessions.length"
          hint="場"
          :icon="MessageSquare"
        />
        <StatCard
          label="地圖數"
          :value="maps.length"
          hint="張"
          :icon="Map"
        />
        <StatCard
          label="NPC 數"
          :value="npcs.length"
          hint="個"
          :icon="UserCircle"
        />
      </div>

      <!-- Resource Cards -->
      <div class="resource-grid">
        <ResourceCard
          title="派系"
          :count="factions.length"
          description="管理世界中的勢力關係"
          :primary-cta="factions.length === 0 ? {
            label: '建立第一個派系',
            onClick: () => router.push({ name: 'factions-list', params: { id: world.id } })
          } : {
            label: '查看所有派系',
            onClick: () => router.push({ name: 'factions-list', params: { id: world.id } })
          }"
          :secondary-cta="factions.length > 0 ? {
            label: '管理關係',
            onClick: () => router.push({ name: 'factions-list', params: { id: world.id } })
          } : undefined"
          :empty-icon="Users"
          empty-title="還沒有派系"
          empty-description="建立第一個派系，開始整理勢力關係。"
        />
        <ResourceCard
          title="地圖"
          :count="maps.length"
          description="建立世界地圖與子地圖"
          :primary-cta="maps.length === 0 ? {
            label: '建立第一張地圖',
            onClick: () => router.push({ name: 'maps-list', params: { id: world.id } })
          } : {
            label: '查看所有地圖',
            onClick: () => router.push({ name: 'maps-list', params: { id: world.id } })
          }"
          :empty-icon="MapPin"
          empty-title="還沒有地圖"
          empty-description="建立第一張地圖，開始繪製你的世界。"
        />
        <ResourceCard
          title="角色"
          :count="pcs.length"
          description="管理玩家角色"
          :primary-cta="pcs.length === 0 ? {
            label: '建立第一個角色',
            onClick: goToPCs
          } : {
            label: '查看所有角色',
            onClick: goToPCs
          }"
          :empty-icon="User"
          empty-title="還沒有角色"
          empty-description="建立第一個角色，開始記錄冒險者。"
        />
        <ResourceCard
          title="NPC"
          :count="npcs.length"
          description="管理非玩家角色"
          :primary-cta="npcs.length === 0 ? {
            label: '建立第一個 NPC',
            onClick: goToNPCs
          } : {
            label: '查看所有 NPC',
            onClick: goToNPCs
          }"
          :empty-icon="UserCircle"
          empty-title="還沒有 NPC"
          empty-description="建立第一個 NPC，開始記錄世界中的角色。"
        />
        <ResourceCard
          title="怪物"
          :count="monsters.length"
          description="管理戰鬥怪物"
          :primary-cta="monsters.length === 0 ? {
            label: '建立第一個怪物',
            onClick: goToMonsters
          } : {
            label: '查看所有怪物',
            onClick: goToMonsters
          }"
          :empty-icon="Sword"
          empty-title="還沒有怪物"
          empty-description="建立第一個怪物，開始記錄戰鬥敵人。"
        />
        <ResourceCard
          title="物品"
          :count="items.length"
          description="管理裝備與道具"
          :primary-cta="items.length === 0 ? {
            label: '建立第一個物品',
            onClick: goToItems
          } : {
            label: '查看所有物品',
            onClick: goToItems
          }"
          :empty-icon="Package"
          empty-title="還沒有物品"
          empty-description="建立第一個物品，開始記錄裝備與道具。"
        />
      </div>

      <!-- Sessions Section -->
      <div class="sessions-section">
        <SectionHeader title="會話">
          <template #actions>
            <button
              class="btn btn-primary"
              @click="showCreateSessionModal = true"
            >
              + 新增會話
            </button>
          </template>
        </SectionHeader>

        <div
          v-if="sessionsLoading"
          class="loading"
        >
          載入會話中...
        </div>
        <div
          v-else-if="sessionsError"
          class="error"
        >
          {{ sessionsError }}
        </div>
        <div
          v-else-if="!sessions || sessions.length === 0"
          class="sessions-empty"
        >
          <EmptyState
            :icon="MessageSquare"
            title="還沒有會話"
            description="建立第一場跑團，開始記錄冒險故事。"
            :primary-action="{
              label: '建立第一場會話',
              onClick: () => showCreateSessionModal = true
            }"
          />
        </div>
        <div
          v-else
          class="sessions-list"
        >
          <div
            v-for="session in sessions"
            :key="session.id"
            class="session-item"
            @click="goToSession(session.id)"
          >
            <div class="session-item-main">
              <h3 class="session-title">
                {{ session.title }}
              </h3>
              <p
                v-if="session.description"
                class="session-description"
              >
                {{ session.description }}
              </p>
              <div class="session-meta">
                <span
                  v-if="session.sessionDate"
                  class="session-date"
                >
                  {{ formatDateShort(session.sessionDate) }}
                </span>
                <span
                  v-if="session.sessionLogs && session.sessionLogs.length > 0"
                  class="session-logs-count"
                >
                  {{ session.sessionLogs.length }} 條日誌
                </span>
              </div>
            </div>
            <button
              class="btn btn-secondary"
              @click.stop="goToSession(session.id)"
            >
              開啟
            </button>
          </div>
        </div>
      </div>

      <!-- Create Session Modal -->
      <div
        v-if="showCreateSessionModal"
        class="modal-overlay"
        @click="showCreateSessionModal = false"
      >
        <div
          class="modal"
          @click.stop
        >
          <h2>建立新會話</h2>
          <form @submit.prevent="handleCreateSession">
            <div class="form-group">
              <label for="session-title">標題 *</label>
              <input
                id="session-title"
                v-model="createSessionForm.title"
                type="text"
                required
                placeholder="輸入會話標題"
              >
            </div>
            <div class="form-group">
              <label for="session-description">描述</label>
              <textarea
                id="session-description"
                v-model="createSessionForm.description"
                placeholder="輸入會話描述"
                rows="4"
              />
            </div>
            <div class="form-group">
              <label for="session-date">會話日期</label>
              <input
                id="session-date"
                v-model="createSessionForm.sessionDate"
                type="datetime-local"
              >
            </div>
            <div class="form-actions">
              <button
                type="button"
                class="btn btn-secondary"
                @click="showCreateSessionModal = false"
              >
                取消
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="creatingSession"
              >
                {{ creatingSession ? '建立中...' : '建立' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Edit Modal -->
      <div
        v-if="showEditModal"
        class="modal-overlay"
        @click="showEditModal = false"
      >
        <div
          class="modal"
          @click.stop
        >
          <h2>編輯世界</h2>
          <form @submit.prevent="handleUpdate">
            <div class="form-group">
              <label for="edit-name">名稱 *</label>
              <input
                id="edit-name"
                v-model="editForm.name"
                type="text"
                required
                placeholder="輸入世界名稱"
              >
            </div>
            <div class="form-group">
              <label for="edit-description">描述</label>
              <textarea
                id="edit-description"
                v-model="editForm.description"
                placeholder="輸入世界描述"
                rows="4"
              />
            </div>
            <div class="form-actions">
              <button
                type="button"
                class="btn btn-secondary"
                @click="showEditModal = false"
              >
                取消
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="updating"
              >
                {{ updating ? '更新中...' : '更新' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { Calendar, Clock, MessageSquare, Map, MapPin, Users, User, UserCircle, Sword, Package } from 'lucide-vue-next';
import { api } from '../services/api';
import type { World, UpdateWorldSchema, Session, CreateSessionSchema, PC, Map as WorldMap, Faction, NPC, Monster, Item } from '@dnd/shared';
import WorldHeader from '../components/WorldHeader.vue';
import StatCard from '../components/StatCard.vue';
import ResourceCard from '../components/ResourceCard.vue';
import SectionHeader from '../components/SectionHeader.vue';
import EmptyState from '../components/EmptyState.vue';

const router = useRouter();
const route = useRoute();
const world = ref<World | null>(null);
const sessions = ref<Session[]>([]);
const pcs = ref<PC[]>([]);
const maps = ref<WorldMap[]>([]);
const factions = ref<Faction[]>([]);
const npcs = ref<NPC[]>([]);
const monsters = ref<Monster[]>([]);
const items = ref<Item[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const sessionsLoading = ref(false);
const sessionsError = ref<string | null>(null);
const pcsLoading = ref(false);
const pcsError = ref<string | null>(null);
const showEditModal = ref(false);
const showCreateSessionModal = ref(false);
const updating = ref(false);
const deleting = ref(false);
const creatingSession = ref(false);

const editForm = ref<UpdateWorldSchema>({
  name: '',
  description: '',
});

const createSessionForm = ref<CreateSessionSchema>({
  title: '',
  description: '',
  sessionDate: '',
});

const fetchWorld = async () => {
  const id = route.params.id as string;
  loading.value = true;
  error.value = null;
  try {
    world.value = await api.getWorld(id);
    editForm.value = {
      name: world.value.name,
      description: world.value.description || '',
    };
    await Promise.all([fetchSessions(), fetchPCs(), fetchMaps(), fetchFactions(), fetchNPCs(), fetchMonsters(), fetchItems()]);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入世界失敗';
  } finally {
    loading.value = false;
  }
};

const fetchSessions = async () => {
  if (!world.value) return;
  sessionsLoading.value = true;
  sessionsError.value = null;
  try {
    sessions.value = await api.getWorldSessions(world.value.id);
  } catch (err) {
    sessionsError.value = err instanceof Error ? err.message : '載入會話失敗';
  } finally {
    sessionsLoading.value = false;
  }
};

const fetchPCs = async () => {
  if (!world.value) return;
  pcsLoading.value = true;
  pcsError.value = null;
  try {
    pcs.value = await api.getWorldPCs(world.value.id);
  } catch (err) {
    pcsError.value = err instanceof Error ? err.message : '載入角色失敗';
  } finally {
    pcsLoading.value = false;
  }
};

const fetchMaps = async () => {
  if (!world.value) return;
  try {
    maps.value = await api.getWorldMaps(world.value.id);
  } catch (err) {
    console.error('Failed to fetch maps:', err);
  }
};

const fetchFactions = async () => {
  if (!world.value) return;
  try {
    factions.value = await api.getWorldFactions(world.value.id);
  } catch (err) {
    console.error('Failed to fetch factions:', err);
  }
};

const fetchNPCs = async () => {
  if (!world.value) return;
  try {
    npcs.value = await api.getWorldNPCs(world.value.id);
  } catch (err) {
    console.error('Failed to fetch NPCs:', err);
  }
};

const fetchMonsters = async () => {
  if (!world.value) return;
  try {
    monsters.value = await api.getWorldMonsters(world.value.id);
  } catch (err) {
    console.error('Failed to fetch monsters:', err);
  }
};

const fetchItems = async () => {
  if (!world.value) return;
  try {
    items.value = await api.getWorldItems(world.value.id);
  } catch (err) {
    console.error('Failed to fetch items:', err);
  }
};

const handleCreateSession = async () => {
  if (!world.value || !createSessionForm.value.title.trim()) return;

  creatingSession.value = true;
  try {
    const session = await api.createSession(world.value.id, createSessionForm.value);
    sessions.value.unshift(session);
    showCreateSessionModal.value = false;
    createSessionForm.value = { title: '', description: '', sessionDate: '' };
  } catch (err) {
    sessionsError.value = err instanceof Error ? err.message : '建立會話失敗';
  } finally {
    creatingSession.value = false;
  }
};

const goToSession = (id: string) => {
  router.push(`/sessions/${id}`);
};

const goToPCs = () => {
  if (world.value) {
    router.push(`/worlds/${world.value.id}/pcs`);
  }
};

const goToNPCs = () => {
  if (world.value) {
    router.push({ name: 'npcs-list', params: { id: world.value.id } });
  }
};

const goToMonsters = () => {
  if (world.value) {
    router.push({ name: 'monsters-list', params: { id: world.value.id } });
  }
};

const goToItems = () => {
  if (world.value) {
    router.push({ name: 'items-list', params: { id: world.value.id } });
  }
};

const handleUpdate = async () => {
  if (!world.value || !editForm.value.name?.trim()) return;

  updating.value = true;
  try {
    world.value = await api.updateWorld(world.value.id, editForm.value);
    showEditModal.value = false;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新世界失敗';
  } finally {
    updating.value = false;
  }
};

const handleDelete = async () => {
  if (!world.value) return;

  if (!confirm(`確定要刪除「${world.value.name}」嗎？此操作無法復原。`)) {
    return;
  }

  deleting.value = true;
  try {
    await api.deleteWorld(world.value.id);
    router.push('/worlds');
  } catch (err) {
    error.value = err instanceof Error ? err.message : '刪除世界失敗';
    deleting.value = false;
  }
};

const goBack = () => {
  router.push('/worlds');
};

const formatDateShort = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('zh-TW', { month: 'short', day: 'numeric' });
};

const formatDateFull = (dateString: string) => {
  return new Date(dateString).toLocaleString('zh-TW');
};

onMounted(() => {
  fetchWorld();
});
</script>

<style scoped>
.world-detail {
  max-width: 1100px;
  margin: 0 auto;
  padding: var(--space-6);
  background: var(--bg);
  min-height: 100vh;
}

.loading,
.error {
  text-align: center;
  padding: var(--space-12);
  color: var(--subtext);
}

.error {
  color: var(--danger);
}

.content {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

/* KPI Grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--space-4);
}

/* Resource Grid */
.resource-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: var(--space-4);
}

/* Sessions Section */
.sessions-section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: var(--space-6);
  transition: var(--transition);
}

.sessions-section:hover {
  box-shadow: var(--shadow-sm);
}

.sessions-empty {
  padding: var(--space-8) 0;
}

.sessions-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.session-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-4);
  background: var(--muted);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: var(--transition);
  gap: var(--space-4);
}

.session-item:hover {
  border-color: var(--border-hover);
  box-shadow: var(--shadow-sm);
  transform: translateY(-1px);
}

.session-item-main {
  flex: 1;
  min-width: 0;
}

.session-title {
  font-size: 1rem;
  font-weight: var(--font-weight-bold);
  color: var(--text);
  margin: 0 0 var(--space-2) 0;
}

.session-description {
  font-size: 0.875rem;
  color: var(--subtext);
  margin: 0 0 var(--space-2) 0;
  line-height: 1.5;
}

.session-meta {
  display: flex;
  gap: var(--space-3);
  font-size: 0.75rem;
  color: var(--subtext);
}

.session-date,
.session-logs-count {
  display: inline-flex;
  align-items: center;
}

/* Buttons */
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
  white-space: nowrap;
}

.btn-primary {
  background: var(--primary);
  color: white;
}

.btn-primary:hover:not(:disabled) {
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

.btn-danger {
  background: var(--danger);
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background: var(--danger-hover);
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Modal */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: var(--surface);
  border-radius: var(--radius);
  padding: var(--space-6);
  width: 90%;
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: var(--shadow-lg);
}

.modal h2 {
  margin: 0 0 var(--space-6) 0;
  font-size: 1.5rem;
  font-weight: var(--font-weight-bold);
  color: var(--text);
}

.form-group {
  margin-bottom: var(--space-4);
}

.form-group label {
  display: block;
  margin-bottom: var(--space-2);
  font-weight: var(--font-weight-semibold);
  color: var(--text);
  font-size: 0.875rem;
}

.form-group input,
.form-group textarea {
  width: 100%;
  padding: var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: 0.875rem;
  font-family: inherit;
  background: var(--surface);
  color: var(--text);
  box-sizing: border-box;
}

.form-group input:focus,
.form-group textarea:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.1);
}

.form-actions {
  display: flex;
  gap: var(--space-3);
  justify-content: flex-end;
  margin-top: var(--space-6);
}

/* Responsive */
@media (max-width: 768px) {
  .world-detail {
    padding: var(--space-4);
  }

  .kpi-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .resource-grid {
    grid-template-columns: 1fr;
  }

  .session-item {
    flex-direction: column;
    align-items: stretch;
  }

  .session-item .btn {
    width: 100%;
  }
}

@media (max-width: 480px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
