<template>
  <div class="factions-list">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="content">
      <div class="header">
        <button @click="goBack" class="btn btn-secondary">← 回到世界</button>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" @click="openFactionMdImport">Markdown 匯入</button>
          <button @click="showCreateModal = true" class="btn btn-primary">+ 新增派系</button>
        </div>
      </div>

      <div class="factions-container">
        <!-- Left: Faction Tree -->
        <div class="factions-tree-section">
          <h2>派系列表</h2>
          <div v-if="factions.length === 0" class="empty">
            <p>還沒有派系。建立你的第一個派系吧！</p>
          </div>
          <div v-else class="faction-tree">
            <FactionTreeNode
              v-for="faction in rootFactions"
              :key="faction.id"
              :faction="faction"
              :all-factions="factions"
              :level="0"
              @select="selectFaction"
              @create-child="handleCreateChild"
            />
          </div>
        </div>

        <!-- Right: Relations Table -->
        <div class="relations-section">
          <div class="section-header">
            <h2>派系關係</h2>
            <button
              v-if="selectedFaction"
              @click="showCreateRelationModal = true"
              class="btn btn-primary"
            >
              + 新增關係
            </button>
          </div>
          <div v-if="!selectedFaction" class="empty">
            <p>選擇一個派系以查看其關係</p>
          </div>
          <div v-else>
            <div class="selected-faction-info">
              <h3>{{ selectedFaction.name }}</h3>
              <p v-if="selectedFaction.description">{{ selectedFaction.description }}</p>
            </div>

            <div class="faction-npcs-block">
              <h4 class="faction-npcs-title">所屬 NPC</h4>
              <div v-if="npcsForSelectedFaction.length === 0" class="empty faction-npcs-empty">
                <p>尚無 NPC 隸屬此派系</p>
              </div>
              <ul v-else class="faction-npc-list">
                <li
                  v-for="row in npcsForSelectedFaction"
                  :key="row.npc.id"
                  class="faction-npc-item"
                  @click="goToNPC(row.npc.id)"
                >
                  <span class="faction-npc-name">{{ row.npc.name }}</span>
                  <span v-if="row.npc.alias" class="faction-npc-alias">{{ row.npc.alias }}</span>
                  <span v-if="row.roleTitle" class="faction-npc-role">{{ row.roleTitle }}</span>
                  <span v-if="row.loyalty != null" class="faction-npc-loyalty">忠誠 {{ row.loyalty }}</span>
                </li>
              </ul>
            </div>

            <div v-if="relations.length === 0" class="empty">
              <p>這個派系還沒有關係</p>
            </div>
            <div v-else class="relations-table-container">
              <table class="relations-table">
                <thead>
                  <tr>
                    <th>從</th>
                    <th>到</th>
                    <th>類型</th>
                    <th>強度</th>
                    <th>備註</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="relation in relations" :key="relation.id">
                    <td>{{ relation.fromFaction?.name || 'Unknown' }}</td>
                    <td>{{ relation.toFaction?.name || 'Unknown' }}</td>
                    <td>
                      <span class="relation-type" :class="`type-${relation.relationType}`">
                        {{ getRelationTypeLabel(relation.relationType) }}
                      </span>
                    </td>
                    <td>
                      <span
                        class="strength-badge"
                        :class="getStrengthClass(relation.strength)"
                      >
                        {{ relation.strength }}
                      </span>
                    </td>
                    <td>{{ relation.note || '-' }}</td>
                    <td>
                      <button
                        @click="handleEditRelation(relation)"
                        class="btn-edit"
                      >
                        編輯
                      </button>
                      <button
                        @click="handleDeleteRelation(relation.id)"
                        class="btn-delete"
                      >
                        刪除
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>

    <MarkdownImportModal
      v-model:show="showImportMdModal"
      v-model:text="importMdText"
      title="從 Markdown 匯入（新建派系）"
      hint="貼上後按「套用並開啟新建表單」，確認後按「建立」。上層派系可填 UUID 或與現有派系完全一致的名稱。"
      :example-text="FACTION_MARKDOWN_EXAMPLE"
      example-filename="faction-example.md"
      :error="importMdError"
      placeholder="# 派系名稱&#10;&#10;上層派系名: …&#10;…"
      @apply="applyFactionMdImport"
    />

    <!-- Create Faction Modal -->
    <div v-if="showCreateModal" class="modal-overlay" @click="showCreateModal = false">
      <div class="modal" @click.stop>
        <h2>{{ createParentFactionId ? '建立子派系' : '建立新派系' }}</h2>
        <form @submit.prevent="handleCreate">
          <div class="form-group">
            <label for="faction-name">名稱 *</label>
            <input
              id="faction-name"
              v-model="createForm.name"
              type="text"
              required
              placeholder="派系名稱"
            />
          </div>
          <div class="form-group">
            <label for="faction-description">描述</label>
            <textarea
              id="faction-description"
              v-model="createForm.description"
              placeholder="派系描述"
              rows="3"
            ></textarea>
          </div>
          <div class="form-actions">
            <button type="button" @click="showCreateModal = false" class="btn btn-secondary">
              取消
            </button>
            <button type="submit" class="btn btn-primary" :disabled="creating">
              {{ creating ? '建立中...' : '建立' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Create Relation Modal -->
    <div v-if="showCreateRelationModal && selectedFaction" class="modal-overlay" @click="showCreateRelationModal = false">
      <div class="modal" @click.stop>
        <h2>新增關係</h2>
        <form @submit.prevent="handleCreateRelation">
          <div class="form-group">
            <label for="to-faction">目標派系 *</label>
            <select
              id="to-faction"
              v-model="relationForm.toFactionId"
              required
            >
              <option value="">選擇派系</option>
              <option
                v-for="faction in availableFactions"
                :key="faction.id"
                :value="faction.id"
              >
                {{ faction.name }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label for="relation-type">關係類型 *</label>
            <select
              id="relation-type"
              v-model="relationForm.relationType"
              required
            >
              <option value="ally">盟友</option>
              <option value="enemy">敵人</option>
              <option value="neutral">中立</option>
              <option value="vassal">附庸</option>
              <option value="patron">保護者</option>
              <option value="rival">競爭對手</option>
              <option value="trade">貿易</option>
            </select>
          </div>
          <div class="form-group">
            <label for="strength">強度 (-100 到 100) *</label>
            <input
              id="strength"
              v-model.number="relationForm.strength"
              type="number"
              min="-100"
              max="100"
              required
            />
          </div>
          <div class="form-group">
            <label for="note">備註</label>
            <textarea
              id="note"
              v-model="relationForm.note"
              placeholder="關係備註"
              rows="3"
            ></textarea>
          </div>
          <div class="form-actions">
            <button type="button" @click="showCreateRelationModal = false" class="btn btn-secondary">
              取消
            </button>
            <button type="submit" class="btn btn-primary" :disabled="creatingRelation">
              {{ creatingRelation ? '建立中...' : '建立' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Edit Relation Modal -->
    <div v-if="showEditRelationModal && editingRelation" class="modal-overlay" @click="showEditRelationModal = false">
      <div class="modal" @click.stop>
        <h2>編輯關係</h2>
        <form @submit.prevent="handleUpdateRelation">
          <div class="form-group">
            <label for="edit-relation-type">關係類型 *</label>
            <select
              id="edit-relation-type"
              v-model="editRelationForm.relationType"
              required
            >
              <option value="ally">盟友</option>
              <option value="enemy">敵人</option>
              <option value="neutral">中立</option>
              <option value="vassal">附庸</option>
              <option value="patron">保護者</option>
              <option value="rival">競爭對手</option>
              <option value="trade">貿易</option>
            </select>
          </div>
          <div class="form-group">
            <label for="edit-strength">強度 (-100 到 100) *</label>
            <input
              id="edit-strength"
              v-model.number="editRelationForm.strength"
              type="number"
              min="-100"
              max="100"
              required
            />
          </div>
          <div class="form-group">
            <label for="edit-note">備註</label>
            <textarea
              id="edit-note"
              v-model="editRelationForm.note"
              placeholder="關係備註"
              rows="3"
            ></textarea>
          </div>
          <div class="form-actions">
            <button type="button" @click="showEditRelationModal = false" class="btn btn-secondary">
              取消
            </button>
            <button type="submit" class="btn btn-primary" :disabled="updatingRelation">
              {{ updatingRelation ? '更新中...' : '更新' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import type {
  Faction,
  CreateFactionSchema,
  FactionRelation,
  CreateFactionRelationSchema,
  UpdateFactionRelationSchema,
  RelationType,
  NPC,
} from '@dnd/shared';
import FactionTreeNode from '../components/FactionTreeNode.vue';
import MarkdownImportModal from '../components/MarkdownImportModal.vue';
import { parseFactionMarkdown } from '../lib/parseEntityMarkdown';
import { FACTION_MARKDOWN_EXAMPLE } from '../lib/entityMarkdownExamples';

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;

const factions = ref<Faction[]>([]);
const relations = ref<FactionRelation[]>([]);
const worldNpcs = ref<NPC[]>([]);
const selectedFaction = ref<Faction | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const showCreateModal = ref(false);
const showCreateRelationModal = ref(false);
const showEditRelationModal = ref(false);
const creating = ref(false);
const creatingRelation = ref(false);
const updatingRelation = ref(false);
const createParentFactionId = ref<string | null>(null);
const editingRelation = ref<FactionRelation | null>(null);
const showImportMdModal = ref(false);
const importMdText = ref('');
const importMdError = ref<string | null>(null);

const createForm = ref<CreateFactionSchema>({
  name: '',
  description: '',
  parentFactionId: null,
});

const relationForm = ref<CreateFactionRelationSchema>({
  toFactionId: '',
  relationType: 'neutral',
  strength: 0,
  note: '',
});

const editRelationForm = ref<UpdateFactionRelationSchema>({
  relationType: 'neutral',
  strength: 0,
  note: '',
});

const rootFactions = computed(() => {
  return factions.value.filter((f) => !f.parentFactionId);
});

const availableFactions = computed(() => {
  if (!selectedFaction.value) return [];
  return factions.value.filter((f) => f.id !== selectedFaction.value!.id);
});

/** 所選派系下的 NPC（含該派系之 membership 的職稱／忠誠度） */
const npcsForSelectedFaction = computed(() => {
  const f = selectedFaction.value;
  if (!f) return [];
  const out: { npc: NPC; roleTitle: string | null; loyalty: number }[] = [];
  for (const npc of worldNpcs.value) {
    const m = npc.factionMemberships?.find((mem) => mem.factionId === f.id);
    if (m) {
      out.push({ npc, roleTitle: m.roleTitle ?? null, loyalty: m.loyalty });
    }
  }
  out.sort((a, b) => a.npc.name.localeCompare(b.npc.name, 'zh-Hant'));
  return out;
});

const fetchFactions = async () => {
  loading.value = true;
  error.value = null;
  try {
    const [factionList, npcList] = await Promise.all([
      api.getWorldFactions(worldId),
      api.getWorldNPCs(worldId),
    ]);
    factions.value = factionList;
    worldNpcs.value = npcList;
    if (selectedFaction.value) {
      // Refresh selected faction
      const updated = factions.value.find((f) => f.id === selectedFaction.value!.id);
      if (updated) {
        selectedFaction.value = updated;
        await fetchRelations();
      }
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入派系失敗';
  } finally {
    loading.value = false;
  }
};

const fetchRelations = async () => {
  if (!selectedFaction.value) return;
  try {
    const allRelations = await api.getWorldFactionRelations(worldId);
    relations.value = allRelations.filter(
      (r) => r.fromFactionId === selectedFaction.value!.id || r.toFactionId === selectedFaction.value!.id
    );
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入關係失敗';
  }
};

const selectFaction = (factionId: string) => {
  const faction = factions.value.find((f) => f.id === factionId);
  if (faction) {
    selectedFaction.value = faction;
    fetchRelations();
  }
};

function openFactionMdImport() {
  importMdError.value = null;
  importMdText.value = '';
  showImportMdModal.value = true;
}

function applyFactionMdImport() {
  importMdError.value = null;
  const raw = importMdText.value.trim();
  if (!raw) {
    importMdError.value = '請貼上 Markdown 內容';
    return;
  }
  const parsed = parseFactionMarkdown(raw, {
    factions: factions.value.map((f) => ({ id: f.id, name: f.name })),
  });
  if (!parsed.name?.trim()) {
    importMdError.value = '請提供名稱（第一行 # 標題或「名稱:」）';
    return;
  }
  createForm.value = {
    name: parsed.name.trim(),
    description: (parsed.description ?? '').trim(),
    parentFactionId: null,
  };
  createParentFactionId.value = parsed.parentFactionId ?? null;
  showImportMdModal.value = false;
  showCreateModal.value = true;
}

const handleCreateChild = (parentFactionId: string) => {
  createParentFactionId.value = parentFactionId;
  createForm.value.parentFactionId = parentFactionId;
  showCreateModal.value = true;
};

const handleCreate = async () => {
  if (!createForm.value.name.trim()) return;

  creating.value = true;
  try {
    const data: CreateFactionSchema = {
      name: createForm.value.name,
      description: createForm.value.description || undefined,
      parentFactionId: createParentFactionId.value || undefined,
    };
    const newFaction = await api.createFaction(worldId, data);
    factions.value.push(newFaction);
    selectedFaction.value = newFaction;
    showCreateModal.value = false;
    createForm.value = { name: '', description: '', parentFactionId: null };
    createParentFactionId.value = null;
    await fetchRelations();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '建立派系失敗';
  } finally {
    creating.value = false;
  }
};

const handleCreateRelation = async () => {
  if (!selectedFaction.value || !relationForm.value.toFactionId) return;

  creatingRelation.value = true;
  try {
    const newRelation = await api.createFactionRelation(selectedFaction.value.id, relationForm.value);
    relations.value.push(newRelation);
    showCreateRelationModal.value = false;
    relationForm.value = { toFactionId: '', relationType: 'neutral', strength: 0, note: '' };
  } catch (err) {
    error.value = err instanceof Error ? err.message : '建立關係失敗';
  } finally {
    creatingRelation.value = false;
  }
};

const handleEditRelation = (relation: FactionRelation) => {
  editingRelation.value = relation;
  editRelationForm.value = {
    relationType: relation.relationType,
    strength: relation.strength,
    note: relation.note || '',
  };
  showEditRelationModal.value = true;
};

const handleUpdateRelation = async () => {
  if (!selectedFaction.value || !editingRelation.value) return;

  updatingRelation.value = true;
  try {
    const updated = await api.updateFactionRelation(
      selectedFaction.value.id,
      editingRelation.value.id,
      editRelationForm.value
    );
    const index = relations.value.findIndex((r) => r.id === updated.id);
    if (index !== -1) {
      relations.value[index] = updated;
    }
    showEditRelationModal.value = false;
    editingRelation.value = null;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新關係失敗';
  } finally {
    updatingRelation.value = false;
  }
};

const handleDeleteRelation = async (relationId: string) => {
  if (!selectedFaction.value) return;

  if (!confirm('確定要刪除這個關係嗎？')) {
    return;
  }

  try {
    await api.deleteFactionRelation(selectedFaction.value.id, relationId);
    relations.value = relations.value.filter((r) => r.id !== relationId);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '刪除關係失敗';
  }
};

const getRelationTypeLabel = (type: RelationType): string => {
  const labels: Record<RelationType, string> = {
    ally: '盟友',
    enemy: '敵人',
    neutral: '中立',
    vassal: '附庸',
    patron: '保護者',
    rival: '競爭對手',
    trade: '貿易',
  };
  return labels[type] || type;
};

const getStrengthClass = (strength: number): string => {
  if (strength > 50) return 'strength-very-positive';
  if (strength > 0) return 'strength-positive';
  if (strength === 0) return 'strength-neutral';
  if (strength > -50) return 'strength-negative';
  return 'strength-very-negative';
};

const goBack = () => {
  router.push(`/worlds/${worldId}`);
};

const goToNPC = (npcId: string) => {
  router.push(`/npcs/${npcId}`);
};

onMounted(() => {
  fetchFactions();
});
</script>

<style scoped>
.factions-list {
  max-width: 1400px;
  margin: 0 auto;
  padding: 2rem;
}

.loading,
.error {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.error {
  color: #e74c3c;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.header-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.factions-container {
  display: flex;
  gap: 2rem;
  align-items: flex-start;
}

.factions-tree-section {
  flex: 0 0 350px;
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.factions-tree-section h2 {
  color: #2c3e50;
  font-size: 1.5rem;
  margin-bottom: 1rem;
}

.faction-tree {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.relations-section {
  flex: 1;
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.section-header h2 {
  color: #2c3e50;
  font-size: 1.5rem;
}

.selected-faction-info {
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #eee;
}

.selected-faction-info h3 {
  color: #2c3e50;
  font-size: 1.25rem;
  margin-bottom: 0.5rem;
}

.selected-faction-info p {
  color: #666;
}

.faction-npcs-block {
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #eee;
}

.faction-npcs-title {
  margin: 0 0 0.75rem 0;
  font-size: 1rem;
  color: #2c3e50;
}

.faction-npcs-empty {
  padding: 0.75rem 0;
  text-align: left;
  color: #999;
}

.faction-npcs-empty p {
  margin: 0;
}

.faction-npc-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.faction-npc-item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.5rem 1rem;
  padding: 0.65rem 0.75rem;
  background: #f8faf9;
  border-radius: 6px;
  border: 1px solid #e8eee9;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.faction-npc-item:hover {
  border-color: #42b983;
  box-shadow: 0 1px 4px rgba(66, 185, 131, 0.15);
}

.faction-npc-name {
  font-weight: 600;
  color: #2c3e50;
}

.faction-npc-alias {
  font-size: 0.85rem;
  color: #888;
}

.faction-npc-role {
  font-size: 0.85rem;
  color: #1976d2;
  background: #e3f2fd;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
}

.faction-npc-loyalty {
  font-size: 0.8rem;
  color: #666;
  margin-left: auto;
}

.relations-table-container {
  overflow-x: auto;
}

.relations-table {
  width: 100%;
  border-collapse: collapse;
}

.relations-table th,
.relations-table td {
  padding: 0.75rem;
  text-align: left;
  border-bottom: 1px solid #eee;
}

.relations-table th {
  background: #f9f9f9;
  font-weight: 600;
  color: #2c3e50;
}

.relations-table tr:hover {
  background: #f9f9f9;
}

.relation-type {
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.875rem;
  font-weight: 500;
}

.type-ally {
  background: #d4edda;
  color: #155724;
}

.type-enemy {
  background: #f8d7da;
  color: #721c24;
}

.type-neutral {
  background: #e2e3e5;
  color: #383d41;
}

.type-vassal {
  background: #fff3cd;
  color: #856404;
}

.type-patron {
  background: #cfe2ff;
  color: #084298;
}

.type-rival {
  background: #f5c6cb;
  color: #721c24;
}

.type-trade {
  background: #d1ecf1;
  color: #0c5460;
}

.strength-badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-weight: 600;
  font-size: 0.875rem;
}

.strength-very-positive {
  background: #28a745;
  color: white;
}

.strength-positive {
  background: #90ee90;
  color: #155724;
}

.strength-neutral {
  background: #e2e3e5;
  color: #383d41;
}

.strength-negative {
  background: #ffb6c1;
  color: #721c24;
}

.strength-very-negative {
  background: #dc3545;
  color: white;
}

.btn-edit,
.btn-delete {
  padding: 0.25rem 0.75rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
  margin-right: 0.5rem;
}

.btn-edit {
  background: #42b983;
  color: white;
}

.btn-edit:hover {
  background: #35a372;
}

.btn-delete {
  background: #e74c3c;
  color: white;
}

.btn-delete:hover {
  background: #c0392b;
}

.empty {
  text-align: center;
  padding: 2rem;
  color: #999;
}

/* Modal styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  max-width: 500px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.modal h2 {
  margin-bottom: 1.5rem;
  color: #2c3e50;
}

.form-group {
  margin-bottom: 1.5rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  color: #2c3e50;
  font-weight: 500;
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
}

.form-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1rem;
  transition: all 0.2s;
}

.btn-primary {
  background: #42b983;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #35a372;
}

.btn-secondary {
  background: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #5a6268;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>

