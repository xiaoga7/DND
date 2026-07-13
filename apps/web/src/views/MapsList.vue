<template>
  <div class="maps-list">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="maps-container">
      <!-- Left Sidebar: Map Tree -->
      <div class="maps-sidebar">
        <div class="sidebar-header">
          <button @click="goBack" class="btn btn-secondary">← 回到世界</button>
          <button type="button" class="btn btn-secondary" @click="openMapMdImport">Markdown 匯入</button>
          <button @click="openCreateRootMap" class="btn btn-primary">+ 新增地圖</button>
        </div>
        <h2>地圖列表</h2>
        <div v-if="maps.length === 0" class="empty">
          <p>還沒有地圖。建立你的第一張地圖吧！</p>
        </div>
        <div v-else class="map-tree">
          <MapTreeNode
            v-for="map in mapTreeRoots"
            :key="map.id"
            :map="map"
            :selected-map-id="selectedMapId"
            @select="selectMap"
            @create-child="handleCreateChild"
          />
        </div>
      </div>

      <!-- Right Content: Map Detail or Empty State -->
      <div class="maps-content">
        <div v-if="!selectedMap" class="empty-content">
          <p>選擇一張地圖以查看詳情</p>
        </div>
        <div v-else class="map-preview">
          <div class="map-preview-header">
            <h3>{{ selectedMap.name }}</h3>
            <div class="map-actions">
              <button
                v-if="isDM"
                class="btn btn-reveal-map"
                :class="{ 'is-revealed': selectedMap.isRevealed }"
                :title="selectedMap.isRevealed ? '對玩家隱藏' : '向玩家揭露'"
                @click="toggleReveal"
              >
                {{ selectedMap.isRevealed ? '👁 已揭露' : '🔒 未揭露' }}
              </button>
              <button @click="goToMapDetail" class="btn btn-primary">查看詳情</button>
              <button @click="showEditModal = true" class="btn btn-secondary">編輯</button>
              <button @click="handleDelete" class="btn btn-danger" :disabled="deleting">
                {{ deleting ? '刪除中...' : '刪除' }}
              </button>
            </div>
          </div>
          <div v-if="selectedMap.description" class="map-description">
            {{ selectedMap.description }}
          </div>
          <div v-if="selectedMap.imageUrl" class="map-image-preview">
            <img :src="selectedMap.imageUrl" :alt="selectedMap.name" />
          </div>
          <div v-else class="map-placeholder">
            <p>尚未上傳地圖圖片</p>
          </div>
          <div class="map-stats">
            <span>子地圖: {{ selectedMapChildCount }}</span>
            <span>圖層: {{ selectedMap.layers?.length || 0 }}</span>
            <span>標記: {{ selectedMap.markers?.length || 0 }}</span>
          </div>
        </div>
      </div>
    </div>

    <MarkdownImportModal
      v-model:show="showImportMdModal"
      v-model:text="importMdText"
      title="從 Markdown 匯入（新建地圖）"
      hint="貼上後按「套用並開啟新建表單」。父地圖可填 UUID 或與現有地圖完全一致的名稱；圖片 URL 須為有效網址。"
      :example-text="MAP_MARKDOWN_EXAMPLE"
      example-filename="map-example.md"
      :error="importMdError"
      placeholder="# 地圖名稱&#10;&#10;父地圖名: …&#10;…"
      @apply="applyMapMdImport"
    />

    <!-- Create Map Modal -->
    <div v-if="showCreateModal" class="modal-overlay" @click="closeCreateModal">
      <div class="modal" @click.stop>
        <h2>
          {{ createParentMapId ? `建立子地圖（父：${createParentMapName || '未知'}）` : '建立新地圖' }}
        </h2>
        <form @submit.prevent="handleCreate">
          <div class="form-group">
            <label for="map-name">名稱 *</label>
            <input
              id="map-name"
              v-model="createForm.name"
              type="text"
              required
              placeholder="地圖名稱"
            />
          </div>
          <div class="form-group">
            <label for="map-description">描述</label>
            <textarea
              id="map-description"
              v-model="createForm.description"
              placeholder="地圖描述"
              rows="3"
            ></textarea>
          </div>
          <div class="form-group">
            <label for="map-image-url">圖片 URL</label>
            <input
              id="map-image-url"
              v-model="createForm.imageUrl"
              type="url"
              placeholder="https://example.com/image.jpg"
            />
          </div>
          <div class="form-actions">
            <button type="button" @click="closeCreateModal" class="btn btn-secondary">
              取消
            </button>
            <button type="submit" class="btn btn-primary" :disabled="creating">
              {{ creating ? '建立中...' : '建立' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Edit Map Modal -->
    <div v-if="showEditModal && selectedMap" class="modal-overlay" @click="showEditModal = false">
      <div class="modal" @click.stop>
        <h2>編輯地圖</h2>
        <form @submit.prevent="handleUpdate">
          <div class="form-group">
            <label for="edit-map-name">名稱 *</label>
            <input
              id="edit-map-name"
              v-model="editForm.name"
              type="text"
              required
              placeholder="地圖名稱"
            />
          </div>
          <div class="form-group">
            <label for="edit-map-description">描述</label>
            <textarea
              id="edit-map-description"
              v-model="editForm.description"
              placeholder="地圖描述"
              rows="3"
            ></textarea>
          </div>
          <div class="form-group">
            <label for="edit-map-image-url">圖片 URL</label>
            <input
              id="edit-map-image-url"
              v-model="editForm.imageUrl"
              type="url"
              placeholder="https://example.com/image.jpg"
            />
          </div>
          <div class="form-actions">
            <button type="button" @click="showEditModal = false" class="btn btn-secondary">
              取消
            </button>
            <button type="submit" class="btn btn-primary" :disabled="updating">
              {{ updating ? '更新中...' : '更新' }}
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
import { useAuth } from '../composables/useAuth';
import type { Map, CreateMapSchema, UpdateMapSchema } from '@dnd/shared';
import MapTreeNode from '../components/MapTreeNode.vue';
import MarkdownImportModal from '../components/MarkdownImportModal.vue';
import { parseMapMarkdown } from '../lib/parseEntityMarkdown';
import { MAP_MARKDOWN_EXAMPLE } from '../lib/entityMarkdownExamples';

const { isDM } = useAuth();

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;

const maps = ref<Map[]>([]);
const selectedMapId = ref<string | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const showCreateModal = ref(false);
const showEditModal = ref(false);
const creating = ref(false);
const updating = ref(false);
const deleting = ref(false);
const createParentMapId = ref<string | null>(null);
const showImportMdModal = ref(false);
const importMdText = ref('');
const importMdError = ref<string | null>(null);

const createForm = ref<CreateMapSchema>({
  name: '',
  description: '',
  imageUrl: '',
  parentMapId: null,
  isRevealed: false,
});

const editForm = ref<UpdateMapSchema>({
  name: '',
  description: '',
  imageUrl: '',
});

type MapTreeNodeType = Map & { childMaps: MapTreeNodeType[] };

const mapTreeRoots = computed<MapTreeNodeType[]>(() => {
  const byId = new Map<string, MapTreeNodeType>();
  for (const m of maps.value) {
    byId.set(m.id, { ...m, childMaps: [] });
  }

  const roots: MapTreeNodeType[] = [];
  for (const node of byId.values()) {
    if (node.parentMapId && byId.has(node.parentMapId)) {
      byId.get(node.parentMapId)!.childMaps.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortTree = (nodes: MapTreeNodeType[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
    for (const n of nodes) sortTree(n.childMaps);
  };
  sortTree(roots);

  return roots;
});

const selectedMap = computed(() => {
  if (!selectedMapId.value) return null;
  return maps.value.find((m) => m.id === selectedMapId.value) || null;
});

const selectedMapChildCount = computed(() => {
  if (!selectedMapId.value) return 0;
  return maps.value.filter((m) => m.parentMapId === selectedMapId.value).length;
});

const createParentMapName = computed(() => {
  if (!createParentMapId.value) return null;
  return maps.value.find((m) => m.id === createParentMapId.value)?.name || null;
});

const flattenMapsTree = (roots: Map[]): Map[] => {
  const out: Map[] = [];
  const visited = new Set<string>();

  const walk = (node: Map) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);
    out.push(node);
    for (const child of node.childMaps || []) walk(child);
  };

  for (const r of roots) walk(r);
  return out;
};

const fetchMaps = async () => {
  loading.value = true;
  error.value = null;
  try {
    const roots = await api.getWorldMaps(worldId);
    // 後端目前回傳「根地圖 + childMaps」，但前端需要扁平資料來重建樹狀並支援多層操作。
    maps.value = flattenMapsTree(roots);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入地圖失敗';
  } finally {
    loading.value = false;
  }
};

const selectMap = (mapId: string) => {
  selectedMapId.value = mapId;
};

const scrollSelectedIntoView = () => {
  // Best-effort UX: auto-scroll active item into view after create/select.
  requestAnimationFrame(() => {
    const el = document.querySelector('.map-tree-item.active') as HTMLElement | null;
    el?.scrollIntoView({ block: 'nearest' });
  });
};

const openCreateRootMap = () => {
  createParentMapId.value = null;
  createForm.value.parentMapId = null;
  showCreateModal.value = true;
};

function openMapMdImport() {
  importMdError.value = null;
  importMdText.value = '';
  showImportMdModal.value = true;
}

function applyMapMdImport() {
  importMdError.value = null;
  const raw = importMdText.value.trim();
  if (!raw) {
    importMdError.value = '請貼上 Markdown 內容';
    return;
  }
  const parsed = parseMapMarkdown(raw, {
    maps: maps.value.map((m) => ({ id: m.id, name: m.name })),
  });
  if (!parsed.name?.trim()) {
    importMdError.value = '請提供名稱（第一行 # 標題或「名稱:」）';
    return;
  }
  createForm.value = {
    name: parsed.name.trim(),
    description: (parsed.description ?? '').trim(),
    imageUrl: parsed.imageUrl ?? '',
    parentMapId: null,
    isRevealed: parsed.isRevealed ?? false,
  };
  createParentMapId.value = parsed.parentMapId ?? null;
  showImportMdModal.value = false;
  showCreateModal.value = true;
}

const closeCreateModal = () => {
  showCreateModal.value = false;
  createForm.value = { name: '', description: '', imageUrl: '', parentMapId: null, isRevealed: false };
  createParentMapId.value = null;
};

const handleCreateChild = (parentMapId: string) => {
  createParentMapId.value = parentMapId;
  createForm.value.parentMapId = parentMapId;
  showCreateModal.value = true;
};

const handleCreate = async () => {
  if (!createForm.value.name.trim()) return;

  creating.value = true;
  try {
    const data: CreateMapSchema = {
      name: createForm.value.name,
      description: createForm.value.description || undefined,
      imageUrl: createForm.value.imageUrl || undefined,
      parentMapId: createParentMapId.value || undefined,
      isRevealed: createForm.value.isRevealed ?? false,
    };
    const newMap = await api.createMap(worldId, data);
    maps.value.push(newMap);
    selectedMapId.value = newMap.id;
    closeCreateModal();
    scrollSelectedIntoView();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '建立地圖失敗';
  } finally {
    creating.value = false;
  }
};

const handleUpdate = async () => {
  if (!selectedMap.value || !editForm.value.name?.trim()) return;

  updating.value = true;
  try {
    const updated = await api.updateMap(selectedMap.value.id, editForm.value);
    const index = maps.value.findIndex((m) => m.id === updated.id);
    if (index !== -1) {
      maps.value[index] = updated;
    }
    showEditModal.value = false;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新地圖失敗';
  } finally {
    updating.value = false;
  }
};

const handleDelete = async () => {
  if (!selectedMap.value) return;

  if (!confirm(`確定要刪除「${selectedMap.value.name}」嗎？`)) {
    return;
  }

  deleting.value = true;
  try {
    await api.deleteMap(selectedMap.value.id);
    maps.value = maps.value.filter((m) => m.id !== selectedMap.value!.id);
    selectedMapId.value = null;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '刪除地圖失敗';
  } finally {
    deleting.value = false;
  }
};

const goBack = () => {
  router.push(`/worlds/${worldId}`);
};

const goToMapDetail = () => {
  if (selectedMap.value) {
    router.push(`/maps/${selectedMap.value.id}`);
  }
};

const toggleReveal = async () => {
  if (!selectedMap.value) return;
  try {
    const updated = await api.updateMap(selectedMap.value.id, { isRevealed: !selectedMap.value.isRevealed });
    const index = maps.value.findIndex(m => m.id === updated.id);
    if (index !== -1) {
      maps.value[index] = { ...maps.value[index], ...updated };
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新可見性失敗';
  }
};

onMounted(() => {
  fetchMaps();
  if (route.query.mapId) {
    selectedMapId.value = route.query.mapId as string;
  }
});
</script>

<style scoped>
.maps-list {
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

.maps-container {
  display: flex;
  gap: 2rem;
  height: calc(100vh - 4rem);
}

.maps-sidebar {
  flex: 0 0 300px;
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  overflow-y: auto;
}

.sidebar-header {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1.5rem;
}

.sidebar-header .btn {
  flex: 1;
}

.maps-sidebar h2 {
  color: #000;
  font-size: 1.5rem;
  margin-bottom: 1rem;
}

.map-tree {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.maps-content {
  flex: 1;
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  overflow-y: auto;
}

.empty-content {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #999;
  font-size: 1.125rem;
}

.map-preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.map-preview-header h3 {
  font-size: 1.5rem;
  color: #000;
}

.map-actions {
  display: flex;
  gap: 0.5rem;
}

.map-description {
  color: #000;
  margin-bottom: 1.5rem;
  line-height: 1.6;
}

.map-image-preview {
  margin-bottom: 1.5rem;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #eee;
}

.map-image-preview img {
  width: 100%;
  height: auto;
  display: block;
}

.map-placeholder {
  padding: 4rem;
  text-align: center;
  background: #f9f9f9;
  border-radius: 8px;
  color: #999;
  margin-bottom: 1.5rem;
}

.map-stats {
  display: flex;
  gap: 2rem;
  padding-top: 1rem;
  border-top: 1px solid #eee;
  color: #000;
  font-size: 0.875rem;
}

.empty {
  text-align: center;
  padding: 2rem;
  color: #999;
}

/* Modal styles (same as other modals) */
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
.form-group textarea {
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

.btn-danger {
  background: #e74c3c;
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background: #c0392b;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-reveal-map {
  padding: 0.5rem 1rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
  background: #f9f9f9;
  transition: all 0.2s;
}

.btn-reveal-map:hover {
  border-color: #42b983;
}

.btn-reveal-map.is-revealed {
  color: #42b983;
  border-color: #42b983;
  background: #f0faf5;
}
</style>

