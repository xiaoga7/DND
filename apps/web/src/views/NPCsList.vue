<template>
  <div class="npcs-list">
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
      class="content"
    >
      <div class="header">
        <button
          class="btn btn-secondary"
          @click="goBack"
        >
          ← 返回世界
        </button>
        <button
          class="btn btn-primary"
          @click="showCreateModal = true"
        >
          + 新建 NPC
        </button>
      </div>

      <h1>NPC 列表</h1>

      <div
        v-if="npcsLoading"
        class="loading"
      >
        載入 NPC 中...
      </div>
      <div
        v-else-if="npcsError"
        class="error"
      >
        {{ npcsError }}
      </div>
      <div
        v-else-if="!npcs || npcs.length === 0"
        class="empty"
      >
        <p>還沒有 NPC。創建你的第一個 NPC 吧！</p>
      </div>
      <div
        v-else
        class="npcs-grid"
      >
        <div
          v-for="npc in npcs"
          :key="npc.id"
          class="npc-card"
          @click="goToNPC(npc.id)"
        >
          <div
            v-if="npc.avatarUrl"
            class="npc-avatar"
          >
            <img
              :src="npc.avatarUrl"
              :alt="npc.name"
            >
          </div>
          <div
            v-else
            class="npc-avatar-placeholder"
          >
            <User :size="32" />
          </div>
          <div class="npc-info">
            <h3>{{ npc.name }}</h3>
            <p
              v-if="npc.alias"
              class="npc-alias"
            >
              {{ npc.alias }}
            </p>
            <p
              v-if="npc.description"
              class="npc-description"
            >
              {{ truncate(npc.description, 100) }}
            </p>
            <div
              v-if="npc.factionMemberships && npc.factionMemberships.length > 0"
              class="npc-factions"
            >
              <span
                v-for="membership in npc.factionMemberships"
                :key="membership.id"
                class="faction-badge"
              >
                {{ membership.faction?.name }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Create NPC Modal -->
      <div
        v-if="showCreateModal"
        class="modal-overlay"
        @click="showCreateModal = false"
      >
        <div
          class="modal"
          @click.stop
        >
          <h2>新建 NPC</h2>
          <form @submit.prevent="handleCreate">
            <div class="form-group">
              <label for="npc-name">名稱 *</label>
              <input
                id="npc-name"
                v-model="createForm.name"
                type="text"
                required
                placeholder="NPC 名稱"
              >
            </div>
            <div class="form-group">
              <label for="npc-alias">別名</label>
              <input
                id="npc-alias"
                v-model="createForm.alias"
                type="text"
                placeholder="NPC 別名"
              >
            </div>
            <div class="form-group">
              <label for="npc-description">描述</label>
              <textarea
                id="npc-description"
                v-model="createForm.description"
                placeholder="NPC 描述"
                rows="4"
              />
            </div>
            <div class="form-group">
              <label for="npc-avatar">頭像</label>
              <input
                id="npc-avatar"
                type="file"
                accept="image/*"
                class="file-input"
                @change="handleImageUpload"
              >
              <div
                v-if="uploadingImage"
                class="upload-status"
              >
                上傳中...
              </div>
              <div
                v-if="createForm.avatarUrl"
                class="image-preview"
              >
                <img
                  :src="createForm.avatarUrl"
                  alt="Preview"
                >
                <button
                  type="button"
                  class="btn-remove-image"
                  @click="createForm.avatarUrl = ''"
                >
                  移除
                </button>
              </div>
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
import { User } from 'lucide-vue-next';
import { api } from '../services/api';
import type { NPC, CreateNPCSchema } from '@dnd/shared';

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;
const loading = ref(true);
const error = ref<string | null>(null);
const npcs = ref<NPC[]>([]);
const npcsLoading = ref(false);
const npcsError = ref<string | null>(null);
const showCreateModal = ref(false);
const creating = ref(false);

const createForm = ref<CreateNPCSchema>({
  name: '',
  alias: '',
  description: '',
  avatarUrl: '',
});

const uploadingImage = ref(false);

const fetchNPCs = async () => {
  npcsLoading.value = true;
  npcsError.value = null;
  try {
    npcs.value = await api.getWorldNPCs(worldId);
  } catch (err) {
    npcsError.value = err instanceof Error ? err.message : '載入 NPC 失敗';
  } finally {
    npcsLoading.value = false;
    loading.value = false;
  }
};

const handleImageUpload = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  uploadingImage.value = true;
  try {
    const result = await api.uploadImage('npc', file);
    createForm.value.avatarUrl = result.imageUrl;
  } catch (err) {
    npcsError.value = err instanceof Error ? err.message : '上傳圖片失敗';
  } finally {
    uploadingImage.value = false;
  }
};

const handleCreate = async () => {
  if (!createForm.value.name.trim()) return;

  creating.value = true;
  try {
    const npc = await api.createNPC(worldId, createForm.value);
    npcs.value.unshift(npc);
    showCreateModal.value = false;
    createForm.value = {
      name: '',
      alias: '',
      description: '',
      avatarUrl: '',
    };
  } catch (err) {
    npcsError.value = err instanceof Error ? err.message : '創建 NPC 失敗';
  } finally {
    creating.value = false;
  }
};

const goToNPC = (id: string) => {
  router.push(`/npcs/${id}`);
};

const goBack = () => {
  router.push(`/worlds/${worldId}`);
};

const truncate = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

onMounted(() => {
  fetchNPCs();
});
</script>

<style scoped>
.npcs-list {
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

h1 {
  color: #2c3e50;
  font-size: 2rem;
  margin-bottom: 2rem;
}

.npcs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.npc-card {
  background: white;
  border: 1px solid #eee;
  border-radius: 8px;
  padding: 1.5rem;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}

.npc-card:hover {
  border-color: #42b983;
  box-shadow: 0 2px 8px rgba(66, 185, 131, 0.1);
  transform: translateY(-2px);
}

.npc-avatar,
.npc-avatar-placeholder {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  flex-shrink: 0;
  overflow: hidden;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.npc-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.npc-info {
  flex: 1;
  min-width: 0;
}

.npc-info h3 {
  color: #2c3e50;
  font-size: 1.25rem;
  margin: 0 0 0.5rem 0;
}

.npc-alias {
  color: #666;
  font-size: 0.875rem;
  font-style: italic;
  margin: 0 0 0.5rem 0;
}

.npc-description {
  color: #666;
  font-size: 0.875rem;
  line-height: 1.5;
  margin: 0 0 0.75rem 0;
}

.npc-factions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.faction-badge {
  background: #e3f2fd;
  color: #1976d2;
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-size: 0.75rem;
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

