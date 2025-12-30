<template>
  <div class="map-detail">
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
      v-else-if="map"
      class="content"
    >
      <div class="header">
        <button
          class="btn btn-secondary"
          @click="goBack"
        >
          ← 返回
        </button>
        <div class="actions">
          <template v-if="isDmMode">
            <button
              class="btn btn-secondary"
              @click="showImportModal = true"
            >
              匯入 Excel
            </button>
            <button
              class="btn btn-secondary"
              @click="handleExport"
            >
              匯出 Excel
            </button>
          </template>
          <button
            class="btn btn-primary"
            @click="showEditModal = true"
          >
            編輯地圖
          </button>
          <button
            class="btn btn-primary"
            @click="showAddLayerModal = true"
          >
            + 新增圖層
          </button>
          <button
            class="btn btn-primary"
            @click="showAddMarkerModal = true"
          >
            + 添加標記
          </button>
        </div>
      </div>

      <div class="map-info">
        <h1>{{ map.name }}</h1>
        <p
          v-if="map.description"
          class="description"
        >
          {{ map.description }}
        </p>
      </div>

      <!-- Map Canvas -->
      <div class="map-canvas-container">
        <div
          v-if="map.imageUrl"
          ref="canvasRef"
          class="map-canvas"
          :style="{ backgroundImage: `url(${map.imageUrl})` }"
          @click="handleCanvasClick"
        >
          <!-- Map Markers -->
          <div
            v-for="marker in map.markers"
            :key="marker.id"
            class="map-marker"
            :style="{
              left: `${(marker.dataJson as any).x}%`,
              top: `${(marker.dataJson as any).y}%`,
              backgroundColor: (marker.dataJson as any).color || '#e74c3c',
            }"
            :class="{ selected: selectedMarkerId === marker.id }"
            @click.stop="selectMarker(marker.id)"
          >
            <span
              v-if="(marker.dataJson as any).icon"
              class="marker-icon"
            >
              {{ (marker.dataJson as any).icon }}
            </span>
            <div
              v-if="selectedMarkerId === marker.id"
              class="marker-tooltip"
            >
              <div
                v-if="(marker.dataJson as any).note"
                class="marker-note"
              >
                {{ (marker.dataJson as any).note }}
              </div>
              <button
                class="btn-delete-marker"
                @click="handleDeleteMarker(marker.id)"
              >
                刪除
              </button>
            </div>
          </div>
          <!-- Locations -->
          <div
            v-for="location in locations"
            :key="location.id"
            class="map-location"
            :style="{
              left: `${location.x}%`,
              top: `${location.y}%`,
            }"
            :title="location.name"
            @click.stop="goToLocation(location.id)"
          >
            <div
              class="location-marker"
              :class="`location-type-${location.type}`"
            >
              <span class="location-marker-icon">{{ getLocationIcon(location.type) }}</span>
            </div>
            <div class="location-label">
              {{ location.name }}
            </div>
          </div>
        </div>
        <div
          v-else
          class="map-placeholder"
        >
          <p>尚未上傳地圖圖片</p>
          <p class="hint">
            請在編輯地圖時添加圖片 URL
          </p>
        </div>
      </div>

      <!-- Locations Section -->
      <div class="locations-section">
        <div class="section-header">
          <h2>地點列表</h2>
          <button
            v-if="isDmMode"
            class="btn btn-primary"
            @click="showAddLocationModal = true"
          >
            + 新增地點
          </button>
        </div>
        <div
          v-if="locationsLoading"
          class="loading"
        >
          載入地點中...
        </div>
        <div
          v-else-if="locationsError"
          class="error"
        >
          {{ locationsError }}
        </div>
        <div
          v-else-if="!locations || locations.length === 0"
          class="empty"
        >
          <p>還沒有地點。點擊地圖或新增按鈕來添加地點！</p>
        </div>
        <div
          v-else
          class="locations-list"
        >
          <div
            v-for="location in locations"
            :key="location.id"
            class="location-item"
            @click="goToLocation(location.id)"
          >
            <div class="location-info">
              <h3>{{ location.name }}</h3>
              <div class="location-meta">
                <span class="location-type">{{ getLocationTypeLabel(location.type) }}</span>
                <span 
                  v-if="location.npc" 
                  class="location-npc-link" 
                  @click.stop="goToNPC(location.npc!.id)"
                >
                  NPC: {{ location.npc.name }}
                </span>
                <span
                  v-if="location.items && location.items.length > 0"
                  class="location-items-count"
                >
                  {{ location.items.length }} 項物品
                  <span
                    v-if="location.items.length > 0"
                    class="location-items-price"
                  >
                    (總價: {{ getTotalShopPrice(location.items) }} GP)
                  </span>
                </span>
              </div>
              <p
                v-if="location.description"
                class="location-description"
              >
                {{ location.description }}
              </p>
              <div
                v-if="location.items && location.items.length > 0"
                class="shop-items-preview"
              >
                <div 
                  v-for="item in location.items.slice(0, 3)" 
                  :key="item.id" 
                  class="shop-item-preview"
                >
                  <span class="item-name">{{ item.item?.name || 'Unknown' }}</span>
                  <span class="item-quantity">x{{ item.quantity }}</span>
                  <span class="item-price">
                    {{ item.price !== null ? `${item.price} GP` : (item.item?.value ? `${item.item.value} GP` : '未設定') }}
                  </span>
                </div>
                <div
                  v-if="location.items.length > 3"
                  class="more-items"
                >
                  還有 {{ location.items.length - 3 }} 項物品...
                </div>
              </div>
            </div>
            <button
              class="btn btn-secondary"
              @click.stop="goToLocation(location.id)"
            >
              查看
            </button>
          </div>
        </div>
      </div>


      <!-- Layers Section -->
      <div class="layers-section">
        <div class="section-header">
          <h2>圖層列表</h2>
          <button
            class="btn btn-primary"
            @click="showAddLayerModal = true"
          >
            + 新增圖層
          </button>
        </div>
        <div
          v-if="!map.layers || map.layers.length === 0"
          class="empty"
        >
          <p>還沒有圖層。點擊新增按鈕來添加圖層！</p>
        </div>
        <div
          v-else
          class="layers-list"
        >
          <div
            v-for="layer in map.layers"
            :key="layer.id"
            class="layer-item"
          >
            <div class="layer-info">
              <h3>{{ layer.name }}</h3>
              <div class="layer-meta">
                <span>排序順序: {{ layer.sortOrder }}</span>
                <span>透明度: {{ Math.round(layer.opacity * 100) }}%</span>
              </div>
            </div>
            <div class="layer-actions">
              <button
                class="btn btn-secondary"
                @click="handleEditLayer(layer)"
              >
                編輯
              </button>
              <button
                class="btn-remove"
                @click="handleDeleteLayer(layer.id)"
              >
                刪除
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Markers List -->
      <div class="markers-section">
        <div class="section-header">
          <h2>標記列表</h2>
          <button
            class="btn btn-primary"
            @click="showAddMarkerModal = true"
          >
            + 添加標記
          </button>
        </div>
        <div
          v-if="!map.markers || map.markers.length === 0"
          class="empty"
        >
          <p>還沒有標記。點擊地圖添加標記！</p>
        </div>
        <div
          v-else
          class="markers-list"
        >
          <div
            v-for="marker in map.markers"
            :key="marker.id"
            class="marker-item"
            :class="{ selected: selectedMarkerId === marker.id }"
            @click="selectMarker(marker.id)"
          >
            <div class="marker-info">
              <span class="marker-position">
                ({{ Math.round((marker.dataJson as any).x) }}%, {{ Math.round((marker.dataJson as any).y) }}%)
              </span>
              <span
                v-if="(marker.dataJson as any).note"
                class="marker-note-text"
              >
                {{ (marker.dataJson as any).note }}
              </span>
            </div>
            <button
              class="btn-remove"
              @click.stop="handleDeleteMarker(marker.id)"
            >
              刪除
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Add Location Modal -->
    <div
      v-if="showAddLocationModal && map"
      class="modal-overlay"
      @click="showAddLocationModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>新增地點</h2>
        <form @submit.prevent="handleAddLocation">
          <div class="form-group">
            <label for="location-name">名稱 *</label>
            <input
              id="location-name"
              v-model="locationForm.name"
              type="text"
              required
              placeholder="地點名稱"
            >
          </div>
          <div class="form-group">
            <label for="location-description">描述</label>
            <textarea
              id="location-description"
              v-model="locationForm.description"
              placeholder="地點描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="location-type">屬性 *</label>
            <select
              id="location-type"
              v-model="locationForm.type"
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
            <label for="location-npc">關聯 NPC</label>
            <select
              id="location-npc"
              v-model="locationForm.npcId"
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
          <div class="form-row">
            <div class="form-group">
              <label for="location-x">X 位置 (0-100)</label>
              <input
                id="location-x"
                v-model.number="locationForm.x"
                type="number"
                min="0"
                max="100"
                step="0.1"
              >
            </div>
            <div class="form-group">
              <label for="location-y">Y 位置 (0-100)</label>
              <input
                id="location-y"
                v-model.number="locationForm.y"
                type="number"
                min="0"
                max="100"
                step="0.1"
              >
            </div>
          </div>
          <div
            v-if="isDmMode"
            class="form-group"
          >
            <label>
              <input
                v-model="locationForm.isVisible"
                type="checkbox"
              >
              對玩家可見
            </label>
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showAddLocationModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="addingLocation"
            >
              {{ addingLocation ? '新增中...' : '新增' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Edit Map Modal -->
    <div
      v-if="showEditModal && map"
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
            <label for="edit-name">名稱 *</label>
            <input
              id="edit-name"
              v-model="editForm.name"
              type="text"
              required
              placeholder="地圖名稱"
            >
          </div>
          <div class="form-group">
            <label for="edit-description">描述</label>
            <textarea
              id="edit-description"
              v-model="editForm.description"
              placeholder="地圖描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="edit-image-url">圖片 URL</label>
            <input
              id="edit-image-url"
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


    <!-- Add Layer Modal -->
    <div
      v-if="showAddLayerModal && map"
      class="modal-overlay"
      @click="showAddLayerModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>新增圖層</h2>
        <form @submit.prevent="handleAddLayer">
          <div class="form-group">
            <label for="layer-name">名稱 *</label>
            <input
              id="layer-name"
              v-model="layerForm.name"
              type="text"
              required
              placeholder="圖層名稱"
            >
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="layer-sort-order">排序順序</label>
              <input
                id="layer-sort-order"
                v-model.number="layerForm.sortOrder"
                type="number"
                min="0"
              >
            </div>
            <div class="form-group">
              <label for="layer-opacity">透明度 (0-1)</label>
              <input
                id="layer-opacity"
                v-model.number="layerForm.opacity"
                type="number"
                min="0"
                max="1"
                step="0.1"
              >
            </div>
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showAddLayerModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="addingLayer"
            >
              {{ addingLayer ? '新增中...' : '新增' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Edit Layer Modal -->
    <div
      v-if="showEditLayerModal && editingLayer"
      class="modal-overlay"
      @click="showEditLayerModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>編輯圖層</h2>
        <form @submit.prevent="handleUpdateLayer">
          <div class="form-group">
            <label for="edit-layer-name">名稱 *</label>
            <input
              id="edit-layer-name"
              v-model="editLayerForm.name"
              type="text"
              required
              placeholder="圖層名稱"
            >
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="edit-layer-sort-order">排序順序</label>
              <input
                id="edit-layer-sort-order"
                v-model.number="editLayerForm.sortOrder"
                type="number"
                min="0"
              >
            </div>
            <div class="form-group">
              <label for="edit-layer-opacity">透明度 (0-1)</label>
              <input
                id="edit-layer-opacity"
                v-model.number="editLayerForm.opacity"
                type="number"
                min="0"
                max="1"
                step="0.1"
              >
            </div>
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showEditLayerModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="updatingLayer"
            >
              {{ updatingLayer ? '更新中...' : '更新' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Import Modal -->
    <div
      v-if="showImportModal"
      class="modal-overlay"
      @click="showImportModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>匯入地點 (Excel)</h2>
        <p class="hint">
          Excel 欄位: Name, Description, Type, X, Y, Visible (TRUE/FALSE)
        </p>
        <div class="form-group">
          <input
            type="file"
            accept=".xlsx, .xls"
            @change="handleFileChange"
          >
        </div>
        <div class="form-actions">
          <button
            class="btn btn-secondary"
            @click="showImportModal = false"
          >
            取消
          </button>
          <button
            class="btn btn-primary"
            :disabled="!importFile || importing"
            @click="handleImport"
          >
            {{ importing ? '匯入中...' : '匯入' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Add Marker Modal -->
    <div
      v-if="showAddMarkerModal && map"
      class="modal-overlay"
      @click="showAddMarkerModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>添加標記</h2>
        <form @submit.prevent="handleAddMarker">
          <div class="form-group">
            <label for="marker-x">X 位置 (%) *</label>
            <input
              id="marker-x"
              v-model.number="markerForm.x"
              type="number"
              min="0"
              max="100"
              step="0.1"
              required
            >
          </div>
          <div class="form-group">
            <label for="marker-y">Y 位置 (%) *</label>
            <input
              id="marker-y"
              v-model.number="markerForm.y"
              type="number"
              min="0"
              max="100"
              step="0.1"
              required
            >
          </div>
          <div class="form-group">
            <label for="marker-color">顏色</label>
            <input
              id="marker-color"
              v-model="markerForm.color"
              type="color"
            >
          </div>
          <div class="form-group">
            <label for="marker-icon">圖標</label>
            <input
              id="marker-icon"
              v-model="markerForm.icon"
              type="text"
              placeholder="例如: 📍, ⚔️, 🏰"
            >
          </div>
          <div class="form-group">
            <label for="marker-note">備註</label>
            <textarea
              id="marker-note"
              v-model="markerForm.note"
              placeholder="標記備註"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="linked-entity-type">連結實體類型</label>
            <select
              id="linked-entity-type"
              v-model="markerForm.linkedEntityType"
            >
              <option :value="null">
                無
              </option>
              <option value="npc">
                NPC
              </option>
              <option value="pc">
                PC
              </option>
              <option value="faction">
                派系
              </option>
              <option value="session">
                會話
              </option>
            </select>
          </div>
          <div
            v-if="markerForm.linkedEntityType === 'npc'"
            class="form-group"
          >
            <label for="linked-npc">選擇 NPC</label>
            <select
              id="linked-npc"
              v-model="markerForm.linkedEntityId"
            >
              <option :value="null">
                選擇 NPC
              </option>
              <option
                v-for="npc in npcs"
                :key="npc.id"
                :value="npc.id"
              >
                {{ npc.name }}
              </option>
            </select>
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showAddMarkerModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="addingMarker"
            >
              {{ addingMarker ? '添加中...' : '添加' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import { useDmMode } from '../composables/useDmMode';
import type { Map, UpdateMapSchema, CreateMapMarkerSchema, NPC, Location, CreateLocationSchema, CreateMapLayerSchema, UpdateMapLayerSchema, MapLayer } from '@dnd/shared';

const router = useRouter();
const route = useRoute();
const { isDmMode } = useDmMode();

const map = ref<Map | null>(null);
const npcs = ref<NPC[]>([]);
const locations = ref<Location[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const locationsLoading = ref(false);
const locationsError = ref<string | null>(null);
const showEditModal = ref(false);
const showAddMarkerModal = ref(false);
const showAddLocationModal = ref(false);
const showAddLayerModal = ref(false);
const showEditLayerModal = ref(false);
const showImportModal = ref(false);
const importFile = ref<File | null>(null);
const importing = ref(false);
const updating = ref(false);
const addingMarker = ref(false);
const addingLocation = ref(false);
const addingLayer = ref(false);
const updatingLayer = ref(false);
const selectedMarkerId = ref<string | null>(null);
const editingLayer = ref<any>(null);
const canvasRef = ref<HTMLElement | null>(null);

const editForm = ref<UpdateMapSchema>({
  name: '',
  description: '',
  imageUrl: '',
});

const markerForm = ref({
  x: 50,
  y: 50,
  color: '#e74c3c',
  icon: '',
  note: '',
  linkedEntityType: null as 'pc' | 'npc' | 'faction' | 'session' | null,
  linkedEntityId: null as string | null,
});

const locationForm = ref<CreateLocationSchema & { isVisible?: boolean }>({
  name: '',
  description: '',
  type: 'general_building',
  npcId: null,
  x: 50,
  y: 50,
  isVisible: false,
});


const layerForm = ref<CreateMapLayerSchema>({
  name: '',
  sortOrder: 0,
  opacity: 1.0,
});

const editLayerForm = ref<UpdateMapLayerSchema>({
  name: '',
  sortOrder: 0,
  opacity: 1.0,
});

const fetchMap = async () => {
  const id = route.params.id as string;
  loading.value = true;
  error.value = null;
  try {
    map.value = await api.getMap(id);
    editForm.value = {
      name: map.value.name,
      description: map.value.description || '',
      imageUrl: map.value.imageUrl || '',
    };
    await Promise.all([fetchNPCs(), fetchLocations()]);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入地圖失敗';
  } finally {
    loading.value = false;
  }
};

const fetchNPCs = async () => {
  if (!map.value) return;
  try {
    npcs.value = await api.getWorldNPCs(map.value.worldId);
  } catch (err) {
    console.error('Failed to fetch NPCs:', err);
  }
};

const fetchLocations = async () => {
  if (!map.value) return;
  locationsLoading.value = true;
  locationsError.value = null;
  try {
    // Manually fetch with query param since typed api client might not support it yet
    const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/maps/${map.value.id}/locations?dmMode=${isDmMode.value}`);
    if (!response.ok) throw new Error('Failed to fetch locations');
    locations.value = await response.json();
  } catch (err) {
    locationsError.value = err instanceof Error ? err.message : '載入地點失敗';
  } finally {
    locationsLoading.value = false;
  }
};

watch(isDmMode, () => {
  if (map.value) {
    fetchLocations();
  }
});

const handleUpdate = async () => {
  if (!map.value || !editForm.value.name?.trim()) return;

  updating.value = true;
  try {
    map.value = await api.updateMap(map.value.id, editForm.value);
    showEditModal.value = false;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新地圖失敗';
  } finally {
    updating.value = false;
  }
};

const handleCanvasClick = (event: MouseEvent) => {
  if (!canvasRef.value || !map.value) return;

  const rect = canvasRef.value.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 100;
  const y = ((event.clientY - rect.top) / rect.height) * 100;

  markerForm.value.x = Math.max(0, Math.min(100, x));
  markerForm.value.y = Math.max(0, Math.min(100, y));
  showAddMarkerModal.value = true;
};

const handleAddMarker = async () => {
  if (!map.value) return;

  addingMarker.value = true;
  try {
    const data: CreateMapMarkerSchema = {
      dataJson: {
        x: markerForm.value.x,
        y: markerForm.value.y,
        ...(markerForm.value.color && { color: markerForm.value.color }),
        ...(markerForm.value.icon && { icon: markerForm.value.icon }),
        ...(markerForm.value.note && { note: markerForm.value.note }),
      },
      linkedEntityType: markerForm.value.linkedEntityType || null,
      linkedEntityId: markerForm.value.linkedEntityId || null,
    };
    const newMarker = await api.createMapMarker(map.value.id, data);
    if (map.value.markers) {
      map.value.markers.push(newMarker);
    } else {
      map.value.markers = [newMarker];
    }
    showAddMarkerModal.value = false;
    markerForm.value = {
      x: 50,
      y: 50,
      color: '#e74c3c',
      icon: '',
      note: '',
      linkedEntityType: null,
      linkedEntityId: null,
    };
  } catch (err) {
    error.value = err instanceof Error ? err.message : '添加標記失敗';
  } finally {
    addingMarker.value = false;
  }
};

const selectMarker = (markerId: string) => {
  selectedMarkerId.value = selectedMarkerId.value === markerId ? null : markerId;
};

const handleDeleteMarker = async (markerId: string) => {
  if (!map.value) return;

  if (!confirm('確定要刪除這個標記嗎？')) {
    return;
  }

  try {
    await api.deleteMapMarker(map.value.id, markerId);
    if (map.value.markers) {
      map.value.markers = map.value.markers.filter((m) => m.id !== markerId);
    }
    if (selectedMarkerId.value === markerId) {
      selectedMarkerId.value = null;
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '刪除標記失敗';
  }
};

const handleAddLocation = async () => {
  if (!map.value || !locationForm.value.name?.trim()) return;

  addingLocation.value = true;
  try {
    // Need to cast to any or update schema if types were available, but here we just send it.
    // The API expects 'isVisible' in body.
    const newLocation = await api.createLocation(map.value.id, locationForm.value);
    locations.value.push(newLocation);
    showAddLocationModal.value = false;
    locationForm.value = {
      name: '',
      description: '',
      type: 'general_building',
      npcId: null,
      x: 50,
      y: 50,
      isVisible: false,
    };
  } catch (err) {
    locationsError.value = err instanceof Error ? err.message : '新增地點失敗';
  } finally {
    addingLocation.value = false;
  }
};

const goToLocation = (locationId: string) => {
  router.push(`/locations/${locationId}`);
};

const goToNPC = (npcId: string) => {
  router.push(`/npcs/${npcId}`);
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

const getTotalShopPrice = (items: Location['items']): number => {
  if (!items || items.length === 0) return 0;
  return items.reduce((total, locationItem) => {
    const price = locationItem.price !== null 
      ? locationItem.price 
      : (locationItem.item?.value || 0);
    return total + (price * locationItem.quantity);
  }, 0);
};

const getLocationIcon = (type: string): string => {
  const icons: Record<string, string> = {
    shop: '🏪',
    tavern: '🍺',
    inn: '🛏️',
    temple: '⛪',
    guild: '🏛️',
    residence: '🏠',
    dungeon: '⚔️',
    landmark: '🗿',
    other: '📍',
  };
  return icons[type] || '📍';
};


const handleAddLayer = async () => {
  if (!map.value || !layerForm.value.name?.trim()) return;

  addingLayer.value = true;
  try {
    const newLayer = await api.createMapLayer(map.value.id, layerForm.value);
    if (map.value.layers) {
      map.value.layers.push(newLayer);
      map.value.layers.sort((a, b) => a.sortOrder - b.sortOrder);
    } else {
      map.value.layers = [newLayer];
    }
    showAddLayerModal.value = false;
    layerForm.value = {
      name: '',
      sortOrder: 0,
      opacity: 1.0,
    };
  } catch (err) {
    error.value = err instanceof Error ? err.message : '新增圖層失敗';
  } finally {
    addingLayer.value = false;
  }
};

const handleEditLayer = (layer: MapLayer) => {
  editingLayer.value = layer;
  editLayerForm.value = {
    name: layer.name,
    sortOrder: layer.sortOrder,
    opacity: layer.opacity,
  };
  showEditLayerModal.value = true;
};

const handleUpdateLayer = async () => {
  if (!map.value || !editingLayer.value) return;

  updatingLayer.value = true;
  try {
    const updated = await api.updateMapLayer(map.value.id, editingLayer.value.id, editLayerForm.value);
    if (map.value.layers) {
      const index = map.value.layers.findIndex((l) => l.id === updated.id);
      if (index !== -1) {
        map.value.layers[index] = updated;
        map.value.layers.sort((a, b) => a.sortOrder - b.sortOrder);
      }
    }
    showEditLayerModal.value = false;
    editingLayer.value = null;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新圖層失敗';
  } finally {
    updatingLayer.value = false;
  }
};

const handleDeleteLayer = async (layerId: string) => {
  if (!map.value) return;

  if (!confirm('確定要刪除這個圖層嗎？')) {
    return;
  }

  try {
    await api.deleteMapLayer(map.value.id, layerId);
    if (map.value.layers) {
      map.value.layers = map.value.layers.filter((l) => l.id !== layerId);
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '刪除圖層失敗';
  }
};

const handleFileChange = (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.files && target.files.length > 0) {
    importFile.value = target.files[0];
  }
};

const handleImport = async () => {
  if (!map.value || !importFile.value) return;

  importing.value = true;
  try {
    const formData = new FormData();
    formData.append('file', importFile.value);

    const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/maps/${map.value.id}/import-locations`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) throw new Error('Import failed');

    const result = await response.json();
    alert(result.message);
    showImportModal.value = false;
    fetchLocations();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '匯入失敗';
  } finally {
    importing.value = false;
  }
};

const handleExport = () => {
  if (!map.value) return;
  const url = `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/maps/${map.value.id}/export-locations`;
  window.open(url, '_blank');
};

const goBack = () => {
  if (map.value) {
    router.push(`/worlds/${map.value.worldId}/maps`);
  } else {
    router.push('/worlds');
  }
};

onMounted(() => {
  fetchMap();
});
</script>

<style scoped>
.map-detail {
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

.actions {
  display: flex;
  gap: 0.5rem;
}

.map-info {
  margin-bottom: 2rem;
}

.map-info h1 {
  font-size: 2.5rem;
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.description {
  color: #666;
  line-height: 1.6;
}

.map-canvas-container {
  margin-bottom: 2rem;
  background: white;
  border-radius: 8px;
  padding: 1rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.map-canvas {
  position: relative;
  width: 100%;
  min-height: 500px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  background-color: #f5f5f5;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: crosshair;
}

.map-placeholder {
  padding: 4rem;
  text-align: center;
  background: #f9f9f9;
  border-radius: 8px;
  color: #999;
}

.hint {
  font-size: 0.875rem;
  margin-top: 0.5rem;
}

.map-marker {
  position: absolute;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid white;
  cursor: pointer;
  transform: translate(-50%, -50%);
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.map-marker:hover {
  transform: translate(-50%, -50%) scale(1.2);
  z-index: 10;
}

.map-marker.selected {
  transform: translate(-50%, -50%) scale(1.3);
  z-index: 20;
  border-color: #42b983;
  border-width: 3px;
}

.map-location {
  position: absolute;
  transform: translate(-50%, -50%);
  cursor: pointer;
  z-index: 15;
  transition: all 0.2s;
}

.map-location:hover {
  z-index: 25;
}

.map-location:hover .location-label {
  display: block;
}

.location-marker {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2px solid white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  background: #42b983;
}

.location-marker-icon {
  display: block;
}

.location-label {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 0.5rem;
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
  white-space: nowrap;
  display: none;
  pointer-events: none;
}

.marker-icon {
  color: white;
  font-size: 14px;
}

.marker-tooltip {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 0.5rem;
  background: white;
  border: 1px solid #ddd;
  border-radius: 4px;
  padding: 0.5rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  white-space: nowrap;
  z-index: 100;
}

.marker-note {
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  color: #666;
}

.btn-delete-marker {
  padding: 0.25rem 0.5rem;
  border: 1px solid #e74c3c;
  border-radius: 4px;
  background: white;
  color: #e74c3c;
  cursor: pointer;
  font-size: 0.75rem;
}

.btn-delete-marker:hover {
  background: #e74c3c;
  color: white;
}

.markers-section {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.markers-section h2 {
  color: #2c3e50;
  font-size: 1.5rem;
  margin-bottom: 1rem;
}

.markers-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.marker-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem;
  border: 1px solid #eee;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.marker-item:hover {
  background: #f9f9f9;
}

.marker-item.selected {
  background: #e3f2fd;
  border-color: #42b983;
}

.marker-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.marker-position {
  font-family: 'Courier New', monospace;
  font-size: 0.875rem;
  color: #666;
}

.marker-note-text {
  color: #2c3e50;
}

.btn-remove {
  padding: 0.5rem 1rem;
  border: 1px solid #e74c3c;
  border-radius: 4px;
  background: white;
  color: #e74c3c;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-remove:hover {
  background: #e74c3c;
  color: white;
}

.empty {
  text-align: center;
  padding: 2rem;
  color: #999;
}

/* Modal and form styles (same as other components) */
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

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.locations-section {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  margin-bottom: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.locations-section h2 {
  color: #2c3e50;
  font-size: 1.5rem;
  margin: 0;
}

.locations-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 1.5rem;
}

.location-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border: 1px solid #eee;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.location-item:hover {
  background: #f9f9f9;
  border-color: #42b983;
}

.location-info h3 {
  color: #2c3e50;
  font-size: 1.125rem;
  margin: 0 0 0.5rem 0;
}

.location-meta {
  display: flex;
  gap: 1rem;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
}

.location-type {
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  background: #e3f2fd;
  color: #1976d2;
  font-weight: 500;
}

.location-npc-link {
  color: #42b983;
  cursor: pointer;
  text-decoration: underline;
}

.location-npc-link:hover {
  color: #35a372;
}

.location-items-count {
  color: #666;
}

.location-description {
  color: #666;
  font-size: 0.875rem;
  margin: 0.5rem 0 0 0;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
}

.shop-items-preview {
  margin-top: 0.75rem;
  padding: 0.75rem;
  background: #f9f9f9;
  border-radius: 4px;
  font-size: 0.875rem;
}

.shop-item-preview {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0;
  border-bottom: 1px solid #eee;
}

.shop-item-preview:last-child {
  border-bottom: none;
}

.item-name {
  flex: 1;
  color: #2c3e50;
  font-weight: 500;
}

.item-quantity {
  color: #666;
  font-size: 0.8125rem;
}

.item-price {
  color: #42b983;
  font-weight: 600;
}

.location-items-price {
  color: #42b983;
  font-weight: 500;
  margin-left: 0.5rem;
}

.more-items {
  margin-top: 0.5rem;
  color: #999;
  font-style: italic;
  text-align: center;
}

.child-maps-section,
.layers-section {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  margin-bottom: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.child-maps-section h2,
.layers-section h2 {
  color: #2c3e50;
  font-size: 1.5rem;
  margin: 0;
}

.child-maps-list,
.layers-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 1.5rem;
}

.child-map-item,
.layer-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border: 1px solid #eee;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.child-map-item:hover {
  background: #f9f9f9;
  border-color: #42b983;
}

.child-map-info h3 {
  color: #2c3e50;
  font-size: 1.125rem;
  margin: 0 0 0.5rem 0;
}

.child-map-description {
  color: #666;
  font-size: 0.875rem;
  margin: 0;
}

.layer-item {
  cursor: default;
}

.layer-item:hover {
  background: #f9f9f9;
}

.layer-info h3 {
  color: #2c3e50;
  font-size: 1.125rem;
  margin: 0 0 0.5rem 0;
}

.layer-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #666;
}

.layer-actions {
  display: flex;
  gap: 0.5rem;
}
</style>
