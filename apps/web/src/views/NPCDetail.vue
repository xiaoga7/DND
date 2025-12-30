<template>
  <div class="npc-detail">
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
      v-else-if="npc"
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

      <div class="npc-info">
        <div class="npc-header">
          <div
            v-if="npc.avatarUrl"
            class="avatar"
          >
            <img
              :src="npc.avatarUrl"
              :alt="npc.name"
            >
          </div>
          <div class="npc-name-section">
            <h1>{{ npc.name }}</h1>
            <p
              v-if="npc.alias"
              class="alias"
            >
              別名：{{ npc.alias }}
            </p>
          </div>
        </div>
      </div>

      <div class="npc-content">
        <!-- Basic Info -->
        <div class="info-section">
          <h2>基本資訊</h2>
          <div class="info-grid">
            <div class="info-item">
              <label>描述</label>
              <p v-if="npc.description">
                {{ npc.description }}
              </p>
              <p
                v-else
                class="empty-text"
              >
                未填寫
              </p>
            </div>
            <div class="info-item">
              <label>外觀</label>
              <p v-if="npc.appearance">
                {{ npc.appearance }}
              </p>
              <p
                v-else
                class="empty-text"
              >
                未填寫
              </p>
            </div>
            <div class="info-item">
              <label>性格</label>
              <p v-if="npc.personality">
                {{ npc.personality }}
              </p>
              <p
                v-else
                class="empty-text"
              >
                未填寫
              </p>
            </div>
            <div class="info-item">
              <label>動機</label>
              <p v-if="npc.motive">
                {{ npc.motive }}
              </p>
              <p
                v-else
                class="empty-text"
              >
                未填寫
              </p>
            </div>
            <div class="info-item">
              <label>秘密</label>
              <p v-if="npc.secret">
                {{ npc.secret }}
              </p>
              <p
                v-else
                class="empty-text"
              >
                未填寫
              </p>
            </div>
          </div>
        </div>

        <!-- Faction Memberships -->
        <div class="factions-section">
          <div class="section-header">
            <h2>所屬派系</h2>
            <button
              class="btn btn-primary"
              @click="showAddFactionModal = true"
            >
              + 加入派系
            </button>
          </div>
          <div
            v-if="!npc.factionMemberships || npc.factionMemberships.length === 0"
            class="empty"
          >
            <p>還沒有加入任何派系</p>
          </div>
          <div
            v-else
            class="factions-list"
          >
            <div
              v-for="membership in npc.factionMemberships"
              :key="membership.id"
              class="faction-membership-card"
            >
              <div class="membership-info">
                <h3>{{ membership.faction?.name || 'Unknown' }}</h3>
                <div class="membership-details">
                  <span
                    v-if="membership.roleTitle"
                    class="role"
                  >角色：{{ membership.roleTitle }}</span>
                  <span class="loyalty">忠誠度：{{ membership.loyalty }}</span>
                  <span
                    v-if="membership.note"
                    class="note"
                  >{{ membership.note }}</span>
                </div>
              </div>
              <div class="membership-actions">
                <button
                  class="btn-edit"
                  @click="handleEditMembership(membership)"
                >
                  編輯
                </button>
                <button
                  class="btn-delete"
                  @click="handleDeleteMembership(membership.id)"
                >
                  移除
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit NPC Modal -->
    <div
      v-if="showEditModal && npc"
      class="modal-overlay"
      @click="showEditModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>編輯 NPC</h2>
        <form @submit.prevent="handleUpdate">
          <div class="form-group">
            <label for="edit-name">名稱 *</label>
            <input
              id="edit-name"
              v-model="editForm.name"
              type="text"
              required
              placeholder="NPC 名稱"
            >
          </div>
          <div class="form-group">
            <label for="edit-alias">別名</label>
            <input
              id="edit-alias"
              v-model="editForm.alias"
              type="text"
              placeholder="別名"
            >
          </div>
          <div class="form-group">
            <label for="edit-description">描述</label>
            <textarea
              id="edit-description"
              v-model="editForm.description"
              placeholder="NPC 描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="edit-appearance">外觀</label>
            <textarea
              id="edit-appearance"
              v-model="editForm.appearance"
              placeholder="外觀描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="edit-personality">性格</label>
            <textarea
              id="edit-personality"
              v-model="editForm.personality"
              placeholder="性格描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="edit-motive">動機</label>
            <textarea
              id="edit-motive"
              v-model="editForm.motive"
              placeholder="動機描述"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="edit-secret">秘密</label>
            <textarea
              id="edit-secret"
              v-model="editForm.secret"
              placeholder="秘密（僅 GM 可見）"
              rows="3"
            />
          </div>
          <div class="form-group">
            <label for="edit-avatar">頭像</label>
            <input
              id="edit-avatar"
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
              v-if="editForm.avatarUrl"
              class="image-preview"
            >
              <img
                :src="editForm.avatarUrl"
                alt="Preview"
              >
              <button
                type="button"
                class="btn-remove-image"
                @click="editForm.avatarUrl = ''"
              >
                移除
              </button>
            </div>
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

    <!-- Add Faction Modal -->
    <div
      v-if="showAddFactionModal && npc"
      class="modal-overlay"
      @click="showAddFactionModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>加入派系</h2>
        <form @submit.prevent="handleAddFaction">
          <div class="form-group">
            <label for="faction-select">派系 *</label>
            <select
              id="faction-select"
              v-model="membershipForm.factionId"
              required
            >
              <option value="">
                選擇派系
              </option>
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
            <label for="role-title">角色職位</label>
            <input
              id="role-title"
              v-model="membershipForm.roleTitle"
              type="text"
              placeholder="例如：隊長、顧問"
            >
          </div>
          <div class="form-group">
            <label for="loyalty">忠誠度 (0-100) *</label>
            <input
              id="loyalty"
              v-model.number="membershipForm.loyalty"
              type="number"
              min="0"
              max="100"
              required
            >
          </div>
          <div class="form-group">
            <label for="membership-note">備註</label>
            <textarea
              id="membership-note"
              v-model="membershipForm.note"
              placeholder="備註"
              rows="3"
            />
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showAddFactionModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="addingFaction"
            >
              {{ addingFaction ? '加入中...' : '加入' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Edit Membership Modal -->
    <div
      v-if="showEditMembershipModal && editingMembership"
      class="modal-overlay"
      @click="showEditMembershipModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>編輯派系成員資格</h2>
        <form @submit.prevent="handleUpdateMembership">
          <div class="form-group">
            <label for="edit-role-title">角色職位</label>
            <input
              id="edit-role-title"
              v-model="editMembershipForm.roleTitle"
              type="text"
              placeholder="例如：隊長、顧問"
            >
          </div>
          <div class="form-group">
            <label for="edit-loyalty">忠誠度 (0-100) *</label>
            <input
              id="edit-loyalty"
              v-model.number="editMembershipForm.loyalty"
              type="number"
              min="0"
              max="100"
              required
            >
          </div>
          <div class="form-group">
            <label for="edit-membership-note">備註</label>
            <textarea
              id="edit-membership-note"
              v-model="editMembershipForm.note"
              placeholder="備註"
              rows="3"
            />
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showEditMembershipModal = false"
            >
              取消
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="updatingMembership"
            >
              {{ updatingMembership ? '更新中...' : '更新' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import type {
  NPC,
  UpdateNPCSchema,
  Faction,
  NPCFactionMembership,
  CreateNPCFactionMembershipSchema,
  UpdateNPCFactionMembershipSchema,
} from '@dnd/shared';

const router = useRouter();
const route = useRoute();

const npc = ref<NPC | null>(null);
const factions = ref<Faction[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const showEditModal = ref(false);
const showAddFactionModal = ref(false);
const showEditMembershipModal = ref(false);
const updating = ref(false);
const deleting = ref(false);
const uploadingImage = ref(false);
const addingFaction = ref(false);
const updatingMembership = ref(false);
const editingMembership = ref<NPCFactionMembership | null>(null);

const editForm = ref<UpdateNPCSchema>({
  name: '',
  alias: '',
  description: '',
  appearance: '',
  personality: '',
  motive: '',
  secret: '',
  avatarUrl: '',
});

const membershipForm = ref<CreateNPCFactionMembershipSchema>({
  factionId: '',
  roleTitle: '',
  loyalty: 50,
  note: '',
});

const editMembershipForm = ref<UpdateNPCFactionMembershipSchema>({
  roleTitle: '',
  loyalty: 50,
  note: '',
});

const availableFactions = ref<Faction[]>([]);

const fetchNPC = async () => {
  const id = route.params.id as string;
  loading.value = true;
  error.value = null;
  try {
    npc.value = await api.getNPC(id);
    editForm.value = {
      name: npc.value.name,
      alias: npc.value.alias || '',
      description: npc.value.description || '',
      appearance: npc.value.appearance || '',
      personality: npc.value.personality || '',
      motive: npc.value.motive || '',
      secret: npc.value.secret || '',
      avatarUrl: npc.value.avatarUrl || '',
    };
    await fetchFactions();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入 NPC 失敗';
  } finally {
    loading.value = false;
  }
};

const fetchFactions = async () => {
  if (!npc.value) return;
  try {
    const allFactions = await api.getWorldFactions(npc.value.worldId);
    // Filter out factions that NPC is already a member of
    const memberFactionIds = new Set(
      (npc.value.factionMemberships || []).map((m) => m.factionId)
    );
    availableFactions.value = allFactions.filter((f) => !memberFactionIds.has(f.id));
  } catch (err) {
    console.error('Failed to fetch factions:', err);
  }
};

const handleImageUpload = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  uploadingImage.value = true;
  try {
    const result = await api.uploadImage('npc', file);
    editForm.value.avatarUrl = result.imageUrl;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '上傳圖片失敗';
  } finally {
    uploadingImage.value = false;
  }
};

const handleUpdate = async () => {
  if (!npc.value || !editForm.value.name?.trim()) return;

  updating.value = true;
  try {
    npc.value = await api.updateNPC(npc.value.id, editForm.value);
    showEditModal.value = false;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新 NPC 失敗';
  } finally {
    updating.value = false;
  }
};

const handleDelete = async () => {
  if (!npc.value) return;

  if (!confirm(`確定要刪除「${npc.value.name}」嗎？`)) {
    return;
  }

  deleting.value = true;
  try {
    await api.deleteNPC(npc.value.id);
    if (npc.value.worldId) {
      router.push(`/worlds/${npc.value.worldId}`);
    } else {
      router.push('/worlds');
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '刪除 NPC 失敗';
    deleting.value = false;
  }
};

const handleAddFaction = async () => {
  if (!npc.value || !membershipForm.value.factionId) return;

  addingFaction.value = true;
  try {
    const membership = await api.createNPCFactionMembership(npc.value.id, membershipForm.value);
    if (npc.value.factionMemberships) {
      npc.value.factionMemberships.push(membership);
    } else {
      npc.value.factionMemberships = [membership];
    }
    showAddFactionModal.value = false;
    membershipForm.value = { factionId: '', roleTitle: '', loyalty: 50, note: '' };
    await fetchFactions();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加入派系失敗';
  } finally {
    addingFaction.value = false;
  }
};

const handleEditMembership = (membership: NPCFactionMembership) => {
  editingMembership.value = membership;
  editMembershipForm.value = {
    roleTitle: membership.roleTitle || '',
    loyalty: membership.loyalty,
    note: membership.note || '',
  };
  showEditMembershipModal.value = true;
};

const handleUpdateMembership = async () => {
  if (!npc.value || !editingMembership.value) return;

  updatingMembership.value = true;
  try {
    const updated = await api.updateNPCFactionMembership(
      npc.value.id,
      editingMembership.value.id,
      editMembershipForm.value
    );
    if (npc.value.factionMemberships) {
      const index = npc.value.factionMemberships.findIndex((m) => m.id === updated.id);
      if (index !== -1) {
        npc.value.factionMemberships[index] = updated;
      }
    }
    showEditMembershipModal.value = false;
    editingMembership.value = null;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新成員資格失敗';
  } finally {
    updatingMembership.value = false;
  }
};

const handleDeleteMembership = async (membershipId: string) => {
  if (!npc.value) return;

  if (!confirm('確定要移除這個派系成員資格嗎？')) {
    return;
  }

  try {
    await api.deleteNPCFactionMembership(npc.value.id, membershipId);
    if (npc.value.factionMemberships) {
      npc.value.factionMemberships = npc.value.factionMemberships.filter(
        (m) => m.id !== membershipId
      );
    }
    await fetchFactions();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '移除成員資格失敗';
  }
};

const goBack = () => {
  if (npc.value) {
    router.push(`/worlds/${npc.value.worldId}`);
  } else {
    router.push('/worlds');
  }
};

onMounted(() => {
  fetchNPC();
});
</script>

<style scoped>
.npc-detail {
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

.npc-info {
  margin-bottom: 2rem;
}

.npc-header {
  display: flex;
  gap: 2rem;
  align-items: flex-start;
}

.avatar {
  flex-shrink: 0;
  width: 150px;
  height: 150px;
  border-radius: 8px;
  overflow: hidden;
  border: 2px solid #ddd;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.npc-name-section h1 {
  font-size: 2.5rem;
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.alias {
  color: #666;
  font-size: 1.125rem;
}

.npc-content {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

.info-section,
.factions-section {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.info-section h2,
.factions-section h2 {
  color: #2c3e50;
  font-size: 1.5rem;
  margin-bottom: 1.5rem;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
}

.info-item label {
  display: block;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.info-item p {
  color: #666;
  line-height: 1.6;
}

.empty-text {
  color: #999;
  font-style: italic;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.factions-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.faction-membership-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border: 1px solid #eee;
  border-radius: 8px;
  background: #f9f9f9;
}

.membership-info h3 {
  color: #2c3e50;
  font-size: 1.125rem;
  margin-bottom: 0.5rem;
}

.membership-details {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  font-size: 0.875rem;
  color: #666;
}

.membership-actions {
  display: flex;
  gap: 0.5rem;
}

.btn-edit,
.btn-delete {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.875rem;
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

