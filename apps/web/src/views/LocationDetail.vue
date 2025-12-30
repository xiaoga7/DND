<template>
  <div class="location-detail">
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
      v-else-if="location"
      class="content"
    >
      <div class="header">
        <button
          class="btn btn-secondary"
          @click="goBack"
        >
          ← 返回地圖
        </button>
        <div
          v-if="isDmMode"
          class="actions"
        >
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
        </div>
      </div>

      <div class="location-info">
        <h1>{{ location.name }}</h1>
        <div class="location-meta">
          <span
            class="location-type-badge"
            :class="`type-${location.type}`"
          >
            {{ getLocationTypeLabel(location.type) }}
          </span>
          <span
            v-if="location.npc"
            class="location-npc-link"
            @click="goToNPC(location.npc!.id)"
          >
            NPC: {{ location.npc.name }} <span v-if="location.npc.alias">({{ location.npc.alias }})</span>
          </span>
        </div>
        <p
          v-if="location.description"
          class="description"
        >
          {{ location.description }}
        </p>
      </div>

      <!-- NPC Info Section -->
      <div
        v-if="location.npc"
        class="npc-section"
      >
        <h2>關聯 NPC</h2>
        <div
          class="npc-card"
          @click="goToNPC(location.npc!.id)"
        >
          <div
            v-if="location.npc.avatarUrl"
            class="npc-avatar"
          >
            <img
              :src="location.npc.avatarUrl"
              :alt="location.npc.name"
            >
          </div>
          <div class="npc-info">
            <h3>{{ location.npc.name }}</h3>
            <p
              v-if="location.npc.alias"
              class="npc-alias"
            >
              別名：{{ location.npc.alias }}
            </p>
            <p
              v-if="location.npc.description"
              class="npc-description"
            >
              {{ location.npc.description }}
            </p>
            <button class="btn btn-secondary">
              查看 NPC 詳情
            </button>
          </div>
        </div>
      </div>

      <!-- Location Items Section -->
      <div class="shop-items-section">
        <div class="section-header">
          <h2>販賣物品</h2>
          <button
            v-if="isDmMode"
            class="btn btn-primary"
            @click="showAddItemModal = true"
          >
            + 新增物品
          </button>
        </div>
        <div
          v-if="!location.items || location.items.length === 0"
          class="empty"
        >
          <p>地點還沒有物品。</p>
        </div>
        <div
          v-else
          class="items-grid"
        >
          <div
            v-for="locationItem in location.items"
            :key="locationItem.id"
            class="item-card"
          >
            <div
              v-if="locationItem.item?.imageUrl"
              class="item-image"
            >
              <img
                :src="locationItem.item.imageUrl"
                :alt="locationItem.item.name"
              >
            </div>
            <div class="item-info">
              <h3>{{ locationItem.item?.name || 'Unknown Item' }}</h3>
              <div class="item-details">
                <span class="item-quantity">數量：{{ locationItem.quantity }}</span>
                <span class="item-price">
                  價格：{{ locationItem.price !== null ? `${locationItem.price} GP` : (locationItem.item?.value ? `${locationItem.item.value} GP` : '未設定') }}
                </span>
              </div>
              <p
                v-if="locationItem.item?.description"
                class="item-description"
              >
                {{ locationItem.item.description }}
              </p>
            </div>
            <div
              v-if="isDmMode"
              class="item-actions"
            >
              <button
                class="btn btn-secondary"
                @click="handleEditItem(locationItem)"
              >
                編輯
              </button>
              <button
                class="btn btn-danger"
                @click="handleDeleteItem(locationItem.id, locationItem.itemId)"
              >
                刪除
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit Location Modal -->
    <div
      v-if="showEditModal && location"
      class="modal-overlay"
      @click="showEditModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>編輯地點</h2>
        <form @submit.prevent="handleUpdate">
          <div class="form-group">
            <label for="edit-name">名稱 *</label>
            <input
              id="edit-name"
              v-model="editForm.name"
              type="text"
              required
              placeholder="地點名稱"
            >
          </div>
          <div class="form-group">
            <label for="edit-description">描述</label>
            <textarea
              id="edit-description"
              v-model="editForm.description"
              placeholder="地點描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="edit-type">屬性 *</label>
            <select
              id="edit-type"
              v-model="editForm.type"
              required
            >
              <option value="general_building">
                一般建築
              </option>
              <option value="functional_building">
                功能建築
              </option>
              <option value="shop">
                商店
              </option>
              <option value="tavern">
                酒館
              </option>
              <option value="inn">
                旅店
              </option>
              <option value="temple">
                神殿
              </option>
              <option value="guild">
                公會
              </option>
              <option value="residence">
                住宅
              </option>
              <option value="dungeon">
                地牢
              </option>
              <option value="landmark">
                地標
              </option>
              <option value="other">
                其他
              </option>
            </select>
          </div>
          <div class="form-group">
            <label for="edit-npc">關聯 NPC</label>
            <select
              id="edit-npc"
              v-model="editForm.npcId"
            >
              <option :value="null">
                無
              </option>
              <option
                v-for="npc in npcs"
                :key="npc.id"
                :value="npc.id"
              >
                {{ npc.name }} <span v-if="npc.alias">({{ npc.alias }})</span>
              </option>
            </select>
          </div>
          <div
            v-if="isDmMode"
            class="form-group"
          >
            <label>
              <input
                v-model="editForm.isVisible"
                type="checkbox"
              >
              對玩家可見
            </label>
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

    <!-- Add Item Modal -->
    <div
      v-if="showAddItemModal && location"
      class="modal-overlay"
      @click="showAddItemModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>新增販賣物品</h2>
        <form @submit.prevent="handleAddItem">
          <div class="form-group">
            <label for="item-select">物品 *</label>
            <select
              id="item-select"
              v-model="itemForm.itemId"
              required
            >
              <option value="">
                選擇物品
              </option>
              <option
                v-for="item in availableItems"
                :key="item.id"
                :value="item.id"
              >
                {{ item.name }} <span v-if="item.value">({{ item.value }} GP)</span>
              </option>
            </select>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="item-quantity">數量</label>
              <input
                id="item-quantity"
                v-model.number="itemForm.quantity"
                type="number"
                min="1"
                required
              >
            </div>
            <div class="form-group">
              <label for="item-price">價格 (GP，留空使用物品預設價格)</label>
              <input
                id="item-price"
                v-model.number="itemForm.price"
                type="number"
                min="0"
              >
            </div>
          </div>
          <div
            v-if="isDmMode"
            class="form-group"
          >
            <label>
              <input
                v-model="itemForm.isVisible"
                type="checkbox"
              >
              物品對玩家可見
            </label>
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showAddItemModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="addingItem"
            >
              {{ addingItem ? '新增中...' : '新增' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Edit Item Modal -->
    <div
      v-if="showEditItemModal && editingItem"
      class="modal-overlay"
      @click="showEditItemModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>編輯販賣物品</h2>
        <form @submit.prevent="handleUpdateItem">
          <div class="form-row">
            <div class="form-group">
              <label for="edit-item-quantity">數量</label>
              <input
                id="edit-item-quantity"
                v-model.number="editItemForm.quantity"
                type="number"
                min="1"
                required
              >
            </div>
            <div class="form-group">
              <label for="edit-item-price">價格 (GP，留空使用物品預設價格)</label>
              <input
                id="edit-item-price"
                v-model.number="editItemForm.price"
                type="number"
                min="0"
              >
            </div>
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showEditItemModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="updatingItem"
            >
              {{ updatingItem ? '更新中...' : '更新' }}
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
import { useDmMode } from '../composables/useDmMode';
import type {
  Location,
  UpdateLocationSchema,
  CreateLocationItemSchema,
  UpdateLocationItemSchema,
  LocationItem,
  NPC,
  Item,
} from '@dnd/shared';

const router = useRouter();
const route = useRoute();
const { isDmMode } = useDmMode();
const location = ref<Location | null>(null);
const npcs = ref<NPC[]>([]);
const items = ref<Item[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const showEditModal = ref(false);
const showAddItemModal = ref(false);
const showEditItemModal = ref(false);
const updating = ref(false);
const deleting = ref(false);
const addingItem = ref(false);
const updatingItem = ref(false);
const editingItem = ref<LocationItem | null>(null);

const editForm = ref<UpdateLocationSchema & { isVisible?: boolean }>({
  name: '',
  description: '',
  type: 'general_building',
  npcId: null,
  isVisible: false,
});

const itemForm = ref<CreateLocationItemSchema & { isVisible?: boolean }>({
  itemId: '',
  quantity: 1,
  price: null,
  isVisible: true,
});

const editItemForm = ref<UpdateLocationItemSchema>({
  quantity: 1,
  price: null,
});

const availableItems = computed(() => {
  if (!location.value || !items.value) return [];
  // Filter out items that are already in the location
  const existingItemIds = new Set((location.value.items || []).map((li) => li.itemId));
  return items.value.filter((item) => !existingItemIds.has(item.id));
});

const fetchLocation = async () => {
  const id = route.params.id as string;
  loading.value = true;
  error.value = null;
  try {
    location.value = await api.getLocation(id);
    editForm.value = {
      name: location.value.name,
      description: location.value.description || '',
      type: location.value.type,
      npcId: location.value.npcId,
      isVisible: (location.value as any).isVisible,
    };
    await Promise.all([fetchNPCs(), fetchItems()]);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入地點失敗';
  } finally {
    loading.value = false;
  }
};

const fetchNPCs = async () => {
  if (!location.value) return;
  try {
    const map = await api.getMap((location.value as any).mapId || '');
    npcs.value = await api.getWorldNPCs(map.worldId);
  } catch (err) {
    console.error('Failed to fetch NPCs:', err);
  }
};

const fetchItems = async () => {
  if (!location.value) return;
  try {
    const map = await api.getMap((location.value as any).mapId || '');
    items.value = await api.getWorldItems(map.worldId);
  } catch (err) {
    console.error('Failed to fetch items:', err);
  }
};

const handleUpdate = async () => {
  if (!location.value || !editForm.value.name?.trim()) return;

  updating.value = true;
  try {
    location.value = await api.updateLocation(location.value.id, editForm.value);
    showEditModal.value = false;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新地點失敗';
  } finally {
    updating.value = false;
  }
};

const handleDelete = async () => {
  if (!location.value) return;

  if (!confirm(`確定要刪除地點 "${location.value.name}" 嗎？`)) {
    return;
  }

  deleting.value = true;
  try {
    await api.deleteLocation(location.value.id);
    goBack();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '刪除地點失敗';
    deleting.value = false;
  }
};

const handleAddItem = async () => {
  if (!location.value || !itemForm.value.itemId) return;

  addingItem.value = true;
  try {
    const locationItem = await api.addLocationItem(location.value.id, itemForm.value);
    if (location.value.items) {
      location.value.items.push(locationItem);
    } else {
      location.value.items = [locationItem];
    }
    showAddItemModal.value = false;
    itemForm.value = {
      itemId: '',
      quantity: 1,
      price: null,
      isVisible: true,
    };
  } catch (err) {
    error.value = err instanceof Error ? err.message : '新增物品失敗';
  } finally {
    addingItem.value = false;
  }
};

const handleEditItem = (locationItem: LocationItem) => {
  editingItem.value = locationItem;
  editItemForm.value = {
    quantity: locationItem.quantity,
    price: locationItem.price,
  };
  showEditItemModal.value = true;
};

const handleUpdateItem = async () => {
  if (!location.value || !editingItem.value) return;

  updatingItem.value = true;
  try {
    const updated = await api.updateLocationItem(
      location.value.id,
      editingItem.value.itemId,
      editItemForm.value
    );
    if (location.value.items) {
      const index = location.value.items.findIndex((li) => li.id === updated.id);
      if (index !== -1) {
        location.value.items[index] = updated;
      }
    }
    showEditItemModal.value = false;
    editingItem.value = null;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新物品失敗';
  } finally {
    updatingItem.value = false;
  }
};

const handleDeleteItem = async (locationItemId: string, itemId: string) => {
  if (!location.value) return;

  if (!confirm('確定要從地點中移除這個物品嗎？')) {
    return;
  }

  try {
    await api.deleteLocationItem(location.value.id, itemId);
    if (location.value.items) {
      location.value.items = location.value.items.filter((li) => li.id !== locationItemId);
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '刪除物品失敗';
  }
};

const goBack = async () => {
  if (!location.value) {
    router.push('/worlds');
    return;
  }
  try {
    const map = await api.getMap((location.value as any).mapId || '');
    router.push(`/maps/${map.id}`);
  } catch {
    router.push('/worlds');
  }
};

const goToNPC = (id: string) => {
  router.push(`/npcs/${id}`);
};

const getLocationTypeLabel = (type: string): string => {
  const labels: Record<string, string> = {
    general_building: '一般建築',
    functional_building: '功能建築',
    shop: '商店',
    tavern: '酒館',
    inn: '旅店',
    temple: '神殿',
    guild: '公會',
    residence: '住宅',
    dungeon: '地牢',
    landmark: '地標',
    other: '其他',
  };
  return labels[type] || type;
};

onMounted(() => {
  fetchLocation();
});
</script>

<style scoped>
.location-detail {
  max-width: 1200px;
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

.location-info {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  margin-bottom: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.location-info h1 {
  color: #2c3e50;
  font-size: 2rem;
  margin: 0 0 1rem 0;
}

.location-meta {
  display: flex;
  gap: 1rem;
  align-items: center;
  margin-bottom: 1rem;
}

.location-type-badge {
  padding: 0.5rem 1rem;
  border-radius: 20px;
  font-size: 0.875rem;
  font-weight: 600;
  background: #e3f2fd;
  color: #1976d2;
}

.location-npc-link {
  color: #42b983;
  cursor: pointer;
  text-decoration: underline;
}

.location-npc-link:hover {
  color: #35a372;
}

.description {
  color: #666;
  line-height: 1.6;
}

.npc-section,
.shop-items-section {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  margin-bottom: 2rem;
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
  margin: 0;
}

.npc-card {
  display: flex;
  gap: 1.5rem;
  padding: 1.5rem;
  border: 1px solid #eee;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.npc-card:hover {
  border-color: #42b983;
  box-shadow: 0 2px 8px rgba(66, 185, 131, 0.1);
}

.npc-avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
}

.npc-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.npc-info {
  flex: 1;
}

.npc-info h3 {
  color: #2c3e50;
  font-size: 1.25rem;
  margin: 0 0 0.5rem 0;
}

.npc-alias {
  color: #666;
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
}

.npc-description {
  color: #666;
  margin-bottom: 1rem;
}

.items-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.item-card {
  background: #f9f9f9;
  border: 1px solid #eee;
  border-radius: 8px;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.item-image {
  width: 100%;
  height: 200px;
  border-radius: 4px;
  overflow: hidden;
  background: #f0f0f0;
}

.item-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-info h3 {
  color: #2c3e50;
  font-size: 1.125rem;
  margin: 0 0 0.5rem 0;
}

.item-details {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #666;
  margin-bottom: 0.5rem;
}

.item-description {
  color: #666;
  font-size: 0.875rem;
  line-height: 1.5;
}

.item-actions {
  display: flex;
  gap: 0.5rem;
  margin-top: auto;
}

.empty {
  text-align: center;
  padding: 2rem;
  color: #999;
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
  max-width: 600px;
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

.form-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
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
  font-family: inherit;
  box-sizing: border-box;
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus {
  outline: none;
  border-color: #42b983;
}

.form-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
  margin-top: 1.5rem;
}
</style>
