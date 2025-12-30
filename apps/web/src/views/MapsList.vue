<template>
  <div class="maps-list">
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
      v-else
      class="maps-container"
    >
      <!-- Left Sidebar: Map Tree -->
      <div class="maps-sidebar">
        <div class="sidebar-header">
          <button
            class="btn btn-secondary"
            @click="goBack"
          >
            ← 回到世界
          </button>
          <button
            class="btn btn-primary"
            @click="showCreateModal = true"
          >
            + 新增地圖
          </button>
        </div>
        <h2>地圖列表</h2>
        <div
          v-if="maps.length === 0"
          class="empty"
        >
          <p>還沒有地圖。建立你的第一張地圖吧！</p>
        </div>
        <div
          v-else
          class="map-tree"
        >
          <MapTreeNode
            v-for="map in rootMaps"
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
        <div
          v-if="!selectedMap"
          class="empty-content"
        >
          <p>選擇一張地圖以查看詳情</p>
        </div>
        <div
          v-else
          class="map-preview"
        >
          <div class="map-preview-header">
            <h3>{{ selectedMap.name }}</h3>
            <div class="map-actions">
              <button
                class="btn btn-primary"
                @click="goToMapDetail"
              >
                查看詳情
              </button>
              <button
                class="btn btn-secondary"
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
            </div>
          </div>
          <div
            v-if="selectedMap.description"
            class="map-description"
          >
            {{ selectedMap.description }}
          </div>
          <div
            v-if="selectedMap.imageUrl"
            class="map-image-preview"
          >
            <img
              :src="selectedMap.imageUrl"
              :alt="selectedMap.name"
            >
          </div>
          <div
            v-else
            class="map-placeholder"
          >
            <p>尚未上傳地圖圖片</p>
          </div>
          <div class="map-stats">
            <span>子地圖: {{ selectedMap.childMaps?.length || 0 }}</span>
            <span>圖層: {{ selectedMap.layers?.length || 0 }}</span>
            <span>標記: {{ selectedMap.markers?.length || 0 }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Create Map Modal -->
    <div
      v-if="showCreateModal"
      class="modal-overlay"
      @click="showCreateModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>{{ createParentMapId ? '建立子地圖' : '建立新地圖' }}</h2>
        <form @submit.prevent="handleCreate">
          <div class="form-group">
            <label for="map-name">名稱 *</label>
            <input
              id="map-name"
              v-model="createForm.name"
              type="text"
              required
              placeholder="地圖名稱"
            >
          </div>
          <div class="form-group">
            <label for="map-description">描述</label>
            <textarea
              id="map-description"
              v-model="createForm.description"
              placeholder="地圖描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="map-image-url">圖片 URL</label>
            <input
              id="map-image-url"
              v-model="createForm.imageUrl"
              type="url"
              placeholder="https://example.com/image.jpg"
            >
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showCreateModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="creating"
            >
              {{ creating ? '建立中...' : '建立' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Edit Map Modal -->
    <div
      v-if="showEditModal && selectedMap"
      class="modal-overlay"
      @click="showEditModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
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
            >
          </div>
          <div class="form-group">
            <label for="edit-map-description">描述</label>
            <textarea
              id="edit-map-description"
              v-model="editForm.description"
              placeholder="地圖描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="edit-map-image-url">圖片 URL</label>
            <input
              id="edit-map-image-url"
              v-model="editForm.imageUrl"
              type="url"
              placeholder="https://example.com/image.jpg"
            >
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
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import type { Map, CreateMapSchema, UpdateMapSchema } from '@dnd/shared';
import MapTreeNode from '../components/MapTreeNode.vue';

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

const createForm = ref<CreateMapSchema>({
  name: '',
  description: '',
  imageUrl: '',
  parentMapId: null,
});

const editForm = ref<UpdateMapSchema>({
  name: '',
  description: '',
  imageUrl: '',
});

const rootMaps = computed(() => {
  return maps.value.filter((map) => !map.parentMapId);
});

const selectedMap = computed(() => {
  if (!selectedMapId.value) return null;
  return maps.value.find((m) => m.id === selectedMapId.value) || null;
});

const fetchMaps = async () => {
  loading.value = true;
  error.value = null;
  try {
    maps.value = await api.getWorldMaps(worldId);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入地圖失敗';
  } finally {
    loading.value = false;
  }
};

const selectMap = (mapId: string) => {
  selectedMapId.value = mapId;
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
    };
    const newMap = await api.createMap(worldId, data);
    maps.value.push(newMap);
    selectedMapId.value = newMap.id;
    showCreateModal.value = false;
    createForm.value = { name: '', description: '', imageUrl: '', parentMapId: null };
    createParentMapId.value = null;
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
</style>

