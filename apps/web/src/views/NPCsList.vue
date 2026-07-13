<template>
  <div class="npcs-list">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="content">
      <div class="header">
        <button @click="goBack" class="btn btn-secondary">← 返回世界</button>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" @click="openNpcMdImport">Markdown 匯入</button>
          <button type="button" class="btn btn-secondary" @click="openNpcBulkMdImport">批量匯入</button>
          <button @click="showCreateModal = true" class="btn btn-primary">+ 新建 NPC</button>
        </div>
      </div>

      <h1>NPC 列表</h1>

      <div v-if="npcsLoading" class="loading">載入 NPC 中...</div>
      <div v-else-if="npcsError" class="error">{{ npcsError }}</div>
      <div v-else-if="!npcs || npcs.length === 0" class="empty">
        <p>還沒有 NPC。創建你的第一個 NPC 吧！</p>
      </div>
      <div v-else class="npcs-grid">
        <div v-for="npc in npcs" :key="npc.id" class="npc-card" :class="{ 'npc-hidden': !npc.isRevealed }" @click="goToNPC(npc.id)">
          <div class="npc-card-top">
            <div v-if="npc.avatarUrl" class="npc-avatar">
              <img :src="npc.avatarUrl" :alt="npc.name" />
            </div>
            <div v-else class="npc-avatar-placeholder">
              <User :size="32" />
            </div>
            <button
              v-if="isDM"
              class="btn-reveal"
              :class="{ 'is-revealed': npc.isRevealed }"
              :title="npc.isRevealed ? '對玩家隱藏' : '向玩家揭露'"
              @click.stop="toggleReveal(npc)"
            >
              <Eye v-if="npc.isRevealed" :size="18" />
              <EyeOff v-else :size="18" />
            </button>
          </div>
          <div class="npc-info">
            <h3>{{ npc.name }}</h3>
            <p v-if="npc.alias" class="npc-alias">{{ npc.alias }}</p>
            <p v-if="npc.description" class="npc-description">{{ truncate(npc.description, 100) }}</p>
            <div v-if="npc.factionMemberships && npc.factionMemberships.length > 0" class="npc-factions">
              <span
                v-for="membership in npc.factionMemberships"
                :key="membership.id"
                class="faction-badge"
              >
                {{ membership.faction?.name }}
              </span>
            </div>
            <span v-if="isDM && !npc.isRevealed" class="fog-badge">🔒 玩家不可見</span>
          </div>
        </div>
      </div>

      <MarkdownImportModal
        v-model:show="showImportMdModal"
        v-model:text="importMdText"
        title="從 Markdown 匯入（新建 NPC）"
        hint="貼上後按「套用並開啟新建表單」。頭像 URL 須為有效網址，或可於表單內再上傳圖片。"
        :example-text="NPC_MARKDOWN_EXAMPLE"
        example-filename="npc-example.md"
        :error="importMdError"
        placeholder="# NPC 名稱&#10;&#10;別名: …&#10;…"
        @apply="applyNpcMdImport"
      />

      <MarkdownImportModal
        v-model:show="showBulkMdModal"
        v-model:text="bulkMdText"
        title="批量 Markdown 匯入（NPC）"
        hint="以 ## NPC名稱 分段；段內請用「描述:」一行。將直接建立多筆 NPC。"
        :example-text="NPC_BULK_MARKDOWN_EXAMPLE"
        example-filename="npc-bulk-example.md"
        :error="bulkMdError"
        apply-label="直接匯入"
        placeholder="## NPC 名稱&#10;&#10;別名: …&#10;描述: …"
        @apply="applyNpcBulkMd"
      />

      <!-- Create NPC Modal -->
      <div v-if="showCreateModal" class="modal-overlay" @click="showCreateModal = false">
        <div class="modal" @click.stop>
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
              />
            </div>
            <div class="form-group">
              <label for="npc-alias">別名</label>
              <input
                id="npc-alias"
                v-model="createForm.alias"
                type="text"
                placeholder="NPC 別名"
              />
            </div>
            <div class="form-group">
              <label for="npc-description">描述</label>
              <textarea
                id="npc-description"
                v-model="createForm.description"
                placeholder="NPC 描述"
                rows="4"
              ></textarea>
            </div>
            <div class="form-group">
              <label for="npc-faction">所屬派系</label>
              <select id="npc-faction" v-model="createFactionId" class="npc-faction-select">
                <option value="">（不加入派系）</option>
                <option v-for="f in worldFactions" :key="f.id" :value="f.id">
                  {{ f.name }}
                </option>
              </select>
            </div>
            <div class="form-group">
              <label for="npc-faction-role">派系內職稱</label>
              <input
                id="npc-faction-role"
                v-model="createFactionRoleTitle"
                type="text"
                placeholder="例如：幹事、線人（可選）"
                :disabled="!createFactionId"
              />
            </div>
            <div class="form-group">
              <label for="npc-avatar">頭像</label>
              <input
                id="npc-avatar"
                type="file"
                accept="image/*"
                @change="handleImageUpload"
                class="file-input"
              />
              <div v-if="uploadingImage" class="upload-status">上傳中...</div>
              <div v-if="createForm.avatarUrl" class="image-preview">
                <img :src="createForm.avatarUrl" alt="Preview" />
                <button type="button" @click="createForm.avatarUrl = ''" class="btn-remove-image">移除</button>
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
import { User, Eye, EyeOff } from 'lucide-vue-next';
import { api } from '../services/api';
import { useAuth } from '../composables/useAuth';
import type { NPC, CreateNPCSchema, Faction } from '@dnd/shared';
import MarkdownImportModal from '../components/MarkdownImportModal.vue';
import { parseNpcMarkdown, parseNpcEntriesMarkdown } from '../lib/parseEntityMarkdown';
import { NPC_MARKDOWN_EXAMPLE, NPC_BULK_MARKDOWN_EXAMPLE } from '../lib/entityMarkdownExamples';

const { isDM } = useAuth();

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
const showImportMdModal = ref(false);
const importMdText = ref('');
const importMdError = ref<string | null>(null);
const showBulkMdModal = ref(false);
const bulkMdText = ref('');
const bulkMdError = ref<string | null>(null);
const bulkImporting = ref(false);

const createForm = ref<CreateNPCSchema>({
  name: '',
  alias: '',
  description: '',
  appearance: '',
  personality: '',
  motive: '',
  secret: '',
  avatarUrl: '',
  isRevealed: false,
});

/** 新建表單：派系（另存 ref 避免空字串與 UUID 型別衝突） */
const createFactionId = ref('');
const createFactionRoleTitle = ref('');
const worldFactions = ref<Faction[]>([]);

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

const loadWorldFactions = async () => {
  try {
    worldFactions.value = await api.getWorldFactions(worldId);
    worldFactions.value = [...worldFactions.value].sort((a, b) =>
      a.name.localeCompare(b.name, 'zh-Hant'),
    );
  } catch (err) {
    npcsError.value = err instanceof Error ? err.message : '載入派系失敗';
  }
};

function openNpcMdImport() {
  importMdError.value = null;
  importMdText.value = '';
  showImportMdModal.value = true;
}

function npcParseCtx() {
  return {
    factions: worldFactions.value.map((f) => ({ id: f.id, name: f.name })),
  };
}

function applyNpcMdImport() {
  importMdError.value = null;
  const raw = importMdText.value.trim();
  if (!raw) {
    importMdError.value = '請貼上 Markdown 內容';
    return;
  }
  const parsed = parseNpcMarkdown(raw, npcParseCtx());
  if (!parsed.name?.trim()) {
    importMdError.value = '請提供名稱（第一行 # 標題或「名稱:」）';
    return;
  }
  createForm.value = {
    name: parsed.name.trim(),
    alias: parsed.alias ?? '',
    description: (parsed.description ?? '').trim(),
    appearance: parsed.appearance ?? '',
    personality: parsed.personality ?? '',
    motive: parsed.motive ?? '',
    secret: parsed.secret ?? '',
    avatarUrl: parsed.avatarUrl ?? '',
    isRevealed: parsed.isRevealed ?? false,
  };
  createFactionId.value = parsed.factionId ?? '';
  createFactionRoleTitle.value = parsed.factionRoleTitle?.trim() ?? '';
  showImportMdModal.value = false;
  showCreateModal.value = true;
}

function openNpcBulkMdImport() {
  bulkMdError.value = null;
  bulkMdText.value = '';
  showBulkMdModal.value = true;
}

async function applyNpcBulkMd() {
  bulkMdError.value = null;
  const raw = bulkMdText.value.trim();
  if (!raw) {
    bulkMdError.value = '請貼上 Markdown 內容';
    return;
  }
  const parsed = parseNpcEntriesMarkdown(raw, npcParseCtx());
  if (parsed.length === 0) {
    bulkMdError.value = '無法解析 NPC，請使用 ## 名稱 分段';
    return;
  }
  bulkImporting.value = true;
  try {
    for (const p of parsed) {
      const npc = await api.createNPC(worldId, {
        name: p.name,
        alias: p.alias,
        description: p.description,
        appearance: p.appearance,
        personality: p.personality,
        motive: p.motive,
        secret: p.secret,
        avatarUrl: p.avatarUrl?.trim() || undefined,
        factionId: p.factionId || undefined,
        factionRoleTitle: p.factionRoleTitle?.trim() || undefined,
        isRevealed: p.isRevealed ?? false,
      });
      npcs.value.unshift(npc);
    }
    showBulkMdModal.value = false;
  } catch (err) {
    bulkMdError.value = err instanceof Error ? err.message : '批量匯入失敗';
  } finally {
    bulkImporting.value = false;
  }
}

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
    const payload: CreateNPCSchema = {
      ...createForm.value,
      avatarUrl: createForm.value.avatarUrl?.trim() || undefined,
      factionId: createFactionId.value || undefined,
      factionRoleTitle: createFactionRoleTitle.value.trim() || undefined,
    };
    const npc = await api.createNPC(worldId, payload);
    npcs.value.unshift(npc);
    showCreateModal.value = false;
    createForm.value = {
      name: '',
      alias: '',
      description: '',
      appearance: '',
      personality: '',
      motive: '',
      secret: '',
      avatarUrl: '',
      isRevealed: false,
    };
    createFactionId.value = '';
    createFactionRoleTitle.value = '';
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

const toggleReveal = async (npc: NPC) => {
  try {
    const updated = await api.updateNPC(npc.id, { isRevealed: !npc.isRevealed });
    const index = npcs.value.findIndex(n => n.id === npc.id);
    if (index !== -1) {
      npcs.value[index] = updated;
    }
  } catch (err) {
    npcsError.value = err instanceof Error ? err.message : '更新可見性失敗';
  }
};

onMounted(() => {
  fetchNPCs();
  loadWorldFactions();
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

.npc-card.npc-hidden {
  opacity: 0.65;
  border-left: 3px solid #aaa;
}

.npc-card-top {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
}

.btn-reveal {
  background: none;
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 0.35rem;
  cursor: pointer;
  color: #aaa;
  transition: all 0.2s;
  flex-shrink: 0;
}

.btn-reveal:hover {
  border-color: #42b983;
  color: #42b983;
}

.btn-reveal.is-revealed {
  color: #42b983;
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

