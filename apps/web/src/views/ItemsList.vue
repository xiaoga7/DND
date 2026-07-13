<template>
  <div class="items-list">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="content">
      <div class="header">
        <button @click="goBack" class="btn btn-secondary">← 返回世界</button>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" @click="openItemMdImport">Markdown 匯入</button>
          <button @click="showCreateModal = true" class="btn btn-primary">+ 新建物品</button>
        </div>
      </div>

      <h1>物品列表</h1>

      <div v-if="itemsLoading" class="loading">載入物品中...</div>
      <div v-else-if="itemsError" class="error">{{ itemsError }}</div>
      <div v-else-if="!items || items.length === 0" class="empty">
        <p>還沒有物品。創建你的第一個物品吧！</p>
      </div>
      <div v-else class="items-grid">
        <div v-for="item in items" :key="item.id" class="item-card" :class="{ 'item-hidden': !item.isRevealed }" @click="goToItem(item.id)">
          <div class="item-card-header">
            <button
              v-if="isDM"
              class="btn-reveal-item"
              :class="{ 'is-revealed': item.isRevealed }"
              :title="item.isRevealed ? '對玩家隱藏' : '向玩家揭露'"
              @click.stop="toggleReveal(item)"
            >
              {{ item.isRevealed ? '👁' : '🔒' }}
            </button>
          </div>
          <div v-if="item.imageUrl" class="item-image">
            <img :src="item.imageUrl" :alt="item.name" />
          </div>
          <div class="item-info">
            <h3>{{ item.name }}</h3>
            <div class="item-meta">
              <span v-if="item.type" class="meta-item">{{ item.type }}</span>
              <span v-if="item.rarity" class="meta-item rarity" :class="`rarity-${item.rarity.toLowerCase()}`">
                {{ item.rarity }}
              </span>
            </div>
            <p v-if="item.description" class="item-description">{{ truncate(item.description, 100) }}</p>
            <div class="item-stats">
              <span v-if="item.value !== null">價值: {{ item.value }} GP</span>
              <span v-if="item.weight !== null">重量: {{ item.weight }} lb</span>
              <span v-if="item.attunement" class="attunement-badge">需要同調</span>
              <span v-if="item.cursed" class="cursed-badge">詛咒</span>
            </div>
            <span v-if="isDM && !item.isRevealed" class="fog-badge">🔒 玩家不可見</span>
          </div>
        </div>
      </div>

      <MarkdownImportModal
        v-model:show="showImportMdModal"
        v-model:text="importMdText"
        title="從 Markdown 匯入（新建物品）"
        hint="貼上後按「套用並開啟新建表單」。「屬性」區塊可用 鍵: 值 或列表行；稀有度請與表單選項一致（例如 Uncommon）。"
        :example-text="ITEM_MARKDOWN_EXAMPLE"
        example-filename="item-example.md"
        :error="importMdError"
        placeholder="# 物品名稱&#10;&#10;類型: …&#10;…"
        @apply="applyItemMdImport"
      />

      <!-- Create Item Modal -->
      <div v-if="showCreateModal" class="modal-overlay" @click="showCreateModal = false">
        <div class="modal" @click.stop>
          <h2>新建物品</h2>
          <form @submit.prevent="handleCreate">
            <div class="form-group">
              <label for="item-name">名稱 *</label>
              <input
                id="item-name"
                v-model="createForm.name"
                type="text"
                required
                placeholder="物品名稱"
              />
            </div>
            <div class="form-group">
              <label for="item-description">描述</label>
              <textarea
                id="item-description"
                v-model="createForm.description"
                placeholder="物品描述"
                rows="4"
              ></textarea>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="item-type">類型</label>
                <input
                  id="item-type"
                  v-model="createForm.type"
                  type="text"
                  placeholder="例如：Weapon, Armor, Potion"
                />
              </div>
              <div class="form-group">
                <label for="item-rarity">稀有度</label>
                <select id="item-rarity" v-model="createForm.rarity">
                  <option value="">選擇稀有度</option>
                  <option value="Common">普通</option>
                  <option value="Uncommon">非普通</option>
                  <option value="Rare">稀有</option>
                  <option value="Very Rare">非常稀有</option>
                  <option value="Legendary">傳奇</option>
                  <option value="Artifact">神器</option>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="item-value">價值 (GP)</label>
                <input
                  id="item-value"
                  v-model.number="createForm.value"
                  type="number"
                  min="0"
                />
              </div>
              <div class="form-group">
                <label for="item-weight">重量 (lb)</label>
                <input
                  id="item-weight"
                  v-model.number="createForm.weight"
                  type="number"
                  min="0"
                  step="0.1"
                />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>
                  <input
                    v-model="createForm.attunement"
                    type="checkbox"
                  />
                  需要同調
                </label>
              </div>
              <div class="form-group">
                <label>
                  <input
                    v-model="createForm.cursed"
                    type="checkbox"
                  />
                  詛咒物品
                </label>
              </div>
            </div>
            <div class="form-group">
              <label for="item-image">圖片</label>
              <input
                id="item-image"
                type="file"
                accept="image/*"
                @change="handleImageUpload"
                class="file-input"
              />
              <div v-if="uploadingImage" class="upload-status">上傳中...</div>
              <div v-if="createForm.imageUrl" class="image-preview">
                <img :src="createForm.imageUrl" alt="Preview" />
                <button type="button" @click="createForm.imageUrl = ''" class="btn-remove-image">移除</button>
              </div>
            </div>
            <div class="form-actions">
              <button type="button" @click="showCreateModal = false" class="btn btn-secondary">
                取消
              </button>
              <button type="submit" class="btn btn-primary" :disabled="creating">
                {{ creating ? '創建中...' : '創建' }}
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
import { api } from '../services/api';
import { useAuth } from '../composables/useAuth';
import type { Item, CreateItemSchema } from '@dnd/shared';
import MarkdownImportModal from '../components/MarkdownImportModal.vue';
import { parseItemMarkdown } from '../lib/parseEntityMarkdown';
import { ITEM_MARKDOWN_EXAMPLE } from '../lib/entityMarkdownExamples';

const { isDM } = useAuth();

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;
const loading = ref(true);
const error = ref<string | null>(null);
const items = ref<Item[]>([]);
const itemsLoading = ref(false);
const itemsError = ref<string | null>(null);
const showCreateModal = ref(false);
const creating = ref(false);
const showImportMdModal = ref(false);
const importMdText = ref('');
const importMdError = ref<string | null>(null);

function emptyItemForm(): CreateItemSchema {
  return {
    name: '',
    description: '',
    type: '',
    rarity: '',
    value: undefined,
    weight: undefined,
    properties: undefined,
    attunement: false,
    cursed: false,
    imageUrl: '',
    notes: '',
    isRevealed: false,
  };
}

const createForm = ref<CreateItemSchema>(emptyItemForm());

const uploadingImage = ref(false);

function openItemMdImport() {
  importMdError.value = null;
  importMdText.value = '';
  showImportMdModal.value = true;
}

function applyItemMdImport() {
  importMdError.value = null;
  const raw = importMdText.value.trim();
  if (!raw) {
    importMdError.value = '請貼上 Markdown 內容';
    return;
  }
  const parsed = parseItemMarkdown(raw);
  if (!parsed.name?.trim()) {
    importMdError.value = '請提供名稱（第一行 # 標題或「名稱:」）';
    return;
  }
  const base = emptyItemForm();
  const fromMd = Object.fromEntries(
    Object.entries(parsed).filter(([, v]) => v !== undefined),
  ) as Partial<CreateItemSchema>;
  createForm.value = {
    ...base,
    ...fromMd,
    name: parsed.name.trim(),
  };
  showImportMdModal.value = false;
  showCreateModal.value = true;
}

const handleImageUpload = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  uploadingImage.value = true;
  try {
    const result = await api.uploadImage('item', file);
    createForm.value.imageUrl = result.imageUrl;
  } catch (err) {
    itemsError.value = err instanceof Error ? err.message : '上傳圖片失敗';
  } finally {
    uploadingImage.value = false;
  }
};

const fetchItems = async () => {
  itemsLoading.value = true;
  itemsError.value = null;
  try {
    items.value = await api.getWorldItems(worldId);
  } catch (err) {
    itemsError.value = err instanceof Error ? err.message : '載入物品失敗';
  } finally {
    itemsLoading.value = false;
    loading.value = false;
  }
};

const handleCreate = async () => {
  if (!createForm.value.name.trim()) return;

  creating.value = true;
  try {
    const item = await api.createItem(worldId, createForm.value);
    items.value.unshift(item);
    showCreateModal.value = false;
    createForm.value = emptyItemForm();
  } catch (err) {
    itemsError.value = err instanceof Error ? err.message : '創建物品失敗';
  } finally {
    creating.value = false;
  }
};

const goToItem = (id: string) => {
  router.push(`/items/${id}`);
};

const goBack = () => {
  router.push(`/worlds/${worldId}`);
};

const truncate = (text: string, maxLength: number): string => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

const toggleReveal = async (item: Item) => {
  try {
    const updated = await api.updateItem(item.id, { isRevealed: !item.isRevealed });
    const index = items.value.findIndex(i => i.id === item.id);
    if (index !== -1) {
      items.value[index] = updated;
    }
  } catch (err) {
    itemsError.value = err instanceof Error ? err.message : '更新可見性失敗';
  }
};

onMounted(() => {
  fetchItems();
});
</script>

<style scoped>
.items-list {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

.loading,
.error,
.empty {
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

h1 {
  color: #2c3e50;
  font-size: 2rem;
  margin-bottom: 2rem;
}

.items-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.item-card {
  background: white;
  border: 1px solid #eee;
  border-radius: 8px;
  padding: 1.5rem;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.item-card:hover {
  border-color: #42b983;
  box-shadow: 0 2px 8px rgba(66, 185, 131, 0.1);
  transform: translateY(-2px);
}

.item-card.item-hidden {
  opacity: 0.65;
  border-left: 3px solid #aaa;
}

.item-card-header {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 0.25rem;
}

.btn-reveal-item {
  background: none;
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 0.25rem 0.5rem;
  cursor: pointer;
  font-size: 0.85rem;
  transition: all 0.2s;
}

.btn-reveal-item:hover {
  border-color: #42b983;
}

.btn-reveal-item.is-revealed {
  border-color: #42b983;
}

.fog-badge {
  display: inline-block;
  background: #f0f0f0;
  color: #888;
  font-size: 0.75rem;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  margin-top: 0.5rem;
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

.item-info {
  flex: 1;
}

.item-info h3 {
  color: #2c3e50;
  font-size: 1.25rem;
  margin: 0 0 0.5rem 0;
}

.item-meta {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.5rem;
}

.meta-item {
  background: #e3f2fd;
  color: #1976d2;
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 500;
}

.rarity-common {
  background: #e0e0e0;
  color: #424242;
}

.rarity-uncommon {
  background: #c8e6c9;
  color: #2e7d32;
}

.rarity-rare {
  background: #90caf9;
  color: #1565c0;
}

.rarity-very.rare,
.rarity-veryrare {
  background: #ce93d8;
  color: #6a1b9a;
}

.rarity-legendary {
  background: #ffb74d;
  color: #e65100;
}

.rarity-artifact {
  background: #ffccbc;
  color: #bf360c;
}

.item-description {
  color: #666;
  font-size: 0.875rem;
  line-height: 1.5;
  margin: 0 0 0.75rem 0;
}

.item-stats {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  font-size: 0.875rem;
  color: #666;
  font-weight: 500;
}

.attunement-badge {
  background: #fff3cd;
  color: #856404;
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.75rem;
}

.cursed-badge {
  background: #f8d7da;
  color: #721c24;
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.75rem;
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
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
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

.form-group input[type="checkbox"] {
  width: auto;
  margin-right: 0.5rem;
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
}

.file-input {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.875rem;
}

.upload-status {
  color: #666;
  font-size: 0.875rem;
  margin-top: 0.5rem;
}

.image-preview {
  margin-top: 1rem;
  position: relative;
  display: inline-block;
}

.image-preview img {
  max-width: 200px;
  max-height: 200px;
  border-radius: 4px;
  border: 1px solid #ddd;
}

.btn-remove-image {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  background: rgba(231, 76, 60, 0.9);
  color: white;
  border: none;
  border-radius: 4px;
  padding: 0.25rem 0.5rem;
  cursor: pointer;
  font-size: 0.75rem;
}

.btn-remove-image:hover {
  background: rgba(231, 76, 60, 1);
}
</style>

