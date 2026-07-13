<template>
  <div class="monsters-list">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="content">
      <div class="header">
        <button @click="goBack" class="btn btn-secondary">← 返回世界</button>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" @click="openMonsterMdImport">Markdown 匯入</button>
          <button @click="showCreateModal = true" class="btn btn-primary">+ 新建怪物</button>
        </div>
      </div>

      <h1>怪物列表</h1>

      <div v-if="monstersLoading" class="loading">載入怪物中...</div>
      <div v-else-if="monstersError" class="error">{{ monstersError }}</div>
      <div v-else-if="!monsters || monsters.length === 0" class="empty">
        <p>還沒有怪物。創建你的第一個怪物吧！</p>
      </div>
      <div v-else class="monsters-grid">
        <div v-for="monster in monsters" :key="monster.id" class="monster-card" @click="goToMonster(monster.id)">
          <div v-if="monster.imageUrl" class="monster-image">
            <img :src="monster.imageUrl" :alt="monster.name" />
          </div>
          <div class="monster-info">
            <h3>{{ monster.name }}</h3>
            <div class="monster-meta">
              <span v-if="monster.type" class="meta-item">{{ monster.type }}</span>
              <span v-if="monster.size" class="meta-item">{{ monster.size }}</span>
              <span v-if="monster.challengeRating" class="meta-item">CR {{ monster.challengeRating }}</span>
            </div>
            <p v-if="monster.description" class="monster-description">{{ truncate(monster.description, 100) }}</p>
            <div class="monster-stats">
              <span v-if="monster.armorClass !== null">AC: {{ monster.armorClass }}</span>
              <span v-if="monster.hitPoints !== null">HP: {{ monster.hitPoints }}</span>
            </div>
          </div>
        </div>
      </div>

      <MarkdownImportModal
        v-model:show="showImportMdModal"
        v-model:text="importMdText"
        title="從 Markdown 匯入（新建怪物）"
        hint="貼上後按「套用並開啟新建表單」。特性／動作／傳奇動作可用列表項目；技能區塊可放 JSON 程式碼塊。"
        :example-text="MONSTER_MARKDOWN_EXAMPLE"
        example-filename="monster-example.md"
        :error="importMdError"
        placeholder="# 怪物名稱&#10;&#10;類型: …&#10;…"
        @apply="applyMonsterMdImport"
      />

      <!-- Create Monster Modal -->
      <div v-if="showCreateModal" class="modal-overlay" @click="showCreateModal = false">
        <div class="modal" @click.stop>
          <h2>新建怪物</h2>
          <form @submit.prevent="handleCreate">
            <div class="form-group">
              <label for="monster-name">名稱 *</label>
              <input
                id="monster-name"
                v-model="createForm.name"
                type="text"
                required
                placeholder="怪物名稱"
              />
            </div>
            <div class="form-group">
              <label for="monster-description">描述</label>
              <textarea
                id="monster-description"
                v-model="createForm.description"
                placeholder="怪物描述"
                rows="4"
              ></textarea>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="monster-type">類型</label>
                <input
                  id="monster-type"
                  v-model="createForm.type"
                  type="text"
                  placeholder="例如：Beast, Undead"
                />
              </div>
              <div class="form-group">
                <label for="monster-size">體型</label>
                <input
                  id="monster-size"
                  v-model="createForm.size"
                  type="text"
                  placeholder="例如：Medium, Large"
                />
              </div>
              <div class="form-group">
                <label for="monster-cr">挑戰等級</label>
                <input
                  id="monster-cr"
                  v-model="createForm.challengeRating"
                  type="text"
                  placeholder="例如：1/4, 1, 5"
                />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="monster-ac">護甲等級</label>
                <input
                  id="monster-ac"
                  v-model.number="createForm.armorClass"
                  type="number"
                  min="0"
                />
              </div>
            <div class="form-group">
              <label for="monster-hp">生命值</label>
              <input
                id="monster-hp"
                v-model.number="createForm.hitPoints"
                type="number"
                min="1"
              />
            </div>
            </div>
            <div class="form-group">
              <label for="monster-image">圖片</label>
              <input
                id="monster-image"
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
import type { Monster, CreateMonsterSchema } from '@dnd/shared';
import MarkdownImportModal from '../components/MarkdownImportModal.vue';
import { parseMonsterMarkdown } from '../lib/parseEntityMarkdown';
import { MONSTER_MARKDOWN_EXAMPLE } from '../lib/entityMarkdownExamples';

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;
const loading = ref(true);
const error = ref<string | null>(null);
const monsters = ref<Monster[]>([]);
const monstersLoading = ref(false);
const monstersError = ref<string | null>(null);
const showCreateModal = ref(false);
const creating = ref(false);
const showImportMdModal = ref(false);
const importMdText = ref('');
const importMdError = ref<string | null>(null);

function emptyMonsterForm(): CreateMonsterSchema {
  return {
    name: '',
    description: '',
    type: '',
    size: '',
    alignment: '',
    challengeRating: '',
    armorClass: undefined,
    hitPoints: undefined,
    speed: '',
    str: undefined,
    dex: undefined,
    con: undefined,
    int: undefined,
    wis: undefined,
    cha: undefined,
    skills: undefined,
    senses: '',
    languages: '',
    traits: undefined,
    actions: undefined,
    legendaryActions: undefined,
    imageUrl: '',
    notes: '',
  };
}

const createForm = ref<CreateMonsterSchema>(emptyMonsterForm());

const uploadingImage = ref(false);

function openMonsterMdImport() {
  importMdError.value = null;
  importMdText.value = '';
  showImportMdModal.value = true;
}

function applyMonsterMdImport() {
  importMdError.value = null;
  const raw = importMdText.value.trim();
  if (!raw) {
    importMdError.value = '請貼上 Markdown 內容';
    return;
  }
  const parsed = parseMonsterMarkdown(raw);
  if (!parsed.name?.trim()) {
    importMdError.value = '請提供名稱（第一行 # 標題或「名稱:」）';
    return;
  }
  const base = emptyMonsterForm();
  const fromMd = Object.fromEntries(
    Object.entries(parsed).filter(([, v]) => v !== undefined),
  ) as Partial<CreateMonsterSchema>;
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
    const result = await api.uploadImage('monster', file);
    createForm.value.imageUrl = result.imageUrl;
  } catch (err) {
    monstersError.value = err instanceof Error ? err.message : '上傳圖片失敗';
  } finally {
    uploadingImage.value = false;
  }
};

const fetchMonsters = async () => {
  monstersLoading.value = true;
  monstersError.value = null;
  try {
    monsters.value = await api.getWorldMonsters(worldId);
  } catch (err) {
    monstersError.value = err instanceof Error ? err.message : '載入怪物失敗';
  } finally {
    monstersLoading.value = false;
    loading.value = false;
  }
};

const handleCreate = async () => {
  if (!createForm.value.name.trim()) return;

  creating.value = true;
  try {
    const monster = await api.createMonster(worldId, createForm.value);
    monsters.value.unshift(monster);
    showCreateModal.value = false;
    createForm.value = emptyMonsterForm();
  } catch (err) {
    monstersError.value = err instanceof Error ? err.message : '創建怪物失敗';
  } finally {
    creating.value = false;
  }
};

const goToMonster = (id: string) => {
  router.push(`/monsters/${id}`);
};

const goBack = () => {
  router.push(`/worlds/${worldId}`);
};

const truncate = (text: string, maxLength: number): string => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

onMounted(() => {
  fetchMonsters();
});
</script>

<style scoped>
.monsters-list {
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

.monsters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.monster-card {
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

.monster-card:hover {
  border-color: #42b983;
  box-shadow: 0 2px 8px rgba(66, 185, 131, 0.1);
  transform: translateY(-2px);
}

.monster-image {
  width: 100%;
  height: 200px;
  border-radius: 4px;
  overflow: hidden;
  background: #f0f0f0;
}

.monster-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.monster-info {
  flex: 1;
}

.monster-info h3 {
  color: #2c3e50;
  font-size: 1.25rem;
  margin: 0 0 0.5rem 0;
}

.monster-meta {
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

.monster-description {
  color: #666;
  font-size: 0.875rem;
  line-height: 1.5;
  margin: 0 0 0.75rem 0;
}

.monster-stats {
  display: flex;
  gap: 1rem;
  font-size: 0.875rem;
  color: #666;
  font-weight: 500;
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
.form-group textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  font-family: inherit;
  box-sizing: border-box;
}

.form-group input:focus,
.form-group textarea:focus {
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

