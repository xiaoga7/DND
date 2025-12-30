<template>
  <div class="pcs-list">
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
          + 新建角色
        </button>
      </div>

      <h1>角色列表</h1>

      <div
        v-if="pcsLoading"
        class="loading"
      >
        載入角色中...
      </div>
      <div
        v-else-if="pcsError"
        class="error"
      >
        {{ pcsError }}
      </div>
      <div
        v-else-if="!pcs || pcs.length === 0"
        class="empty"
      >
        <p>還沒有角色。創建你的第一個角色吧！</p>
      </div>
      <div
        v-else
        class="pcs-grid"
      >
        <div
          v-for="pc in pcs"
          :key="pc.id"
          class="pc-card"
          @click="goToPC(pc.id)"
        >
          <h3>{{ pc.name }}</h3>
          <div class="pc-info">
            <span
              v-if="pc.race"
              class="info-item"
            >{{ pc.race }}</span>
            <span
              v-if="pc.class"
              class="info-item"
            >{{ pc.class }}</span>
            <span class="info-item">等級 {{ pc.level }}</span>
          </div>
          <div class="pc-stats">
            <div class="stat">
              <span class="stat-label">HP:</span>
              <span class="stat-value">{{ pc.hpCurrent }}/{{ pc.hpMax }}</span>
            </div>
            <div class="stat">
              <span class="stat-label">AC:</span>
              <span class="stat-value">{{ pc.ac }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Create PC Modal -->
      <div
        v-if="showCreateModal"
        class="modal-overlay"
        @click="showCreateModal = false"
      >
        <div
          class="modal"
          @click.stop
        >
          <h2>創建新角色</h2>
          <form @submit.prevent="handleCreate">
            <div class="form-group">
              <label for="name">名稱 *</label>
              <input
                id="name"
                v-model="createForm.name"
                type="text"
                required
                placeholder="角色名稱"
              >
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="race">種族</label>
                <select
                  id="race"
                  v-model="createForm.race"
                >
                  <option value="">
                    選擇種族
                  </option>
                  <option
                    v-for="race in races"
                    :key="race.key"
                    :value="race.key"
                  >
                    {{ race.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label for="class">職業</label>
                <select
                  id="class"
                  v-model="createForm.class"
                >
                  <option value="">
                    選擇職業
                  </option>
                  <option
                    v-for="cls in classes"
                    :key="cls.key"
                    :value="cls.key"
                  >
                    {{ cls.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label for="level">等級</label>
                <input
                  id="level"
                  v-model.number="createForm.level"
                  type="number"
                  min="1"
                  max="20"
                  required
                >
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="hpMax">最大生命值</label>
                <input
                  id="hpMax"
                  v-model.number="createForm.hpMax"
                  type="number"
                  min="1"
                  required
                >
              </div>
              <div class="form-group">
                <label for="ac">護甲等級 (AC)</label>
                <input
                  id="ac"
                  v-model.number="createForm.ac"
                  type="number"
                  min="0"
                  required
                >
              </div>
              <div class="form-group">
                <label for="speed">移動速度</label>
                <input
                  id="speed"
                  v-model.number="createForm.speed"
                  type="number"
                  min="0"
                  required
                >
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
import { api } from '../services/api';
import { races, classes } from '@dnd/shared';
import type { PC, CreatePCSchema } from '@dnd/shared';

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;
const loading = ref(true);
const error = ref<string | null>(null);
const pcs = ref<PC[]>([]);
const pcsLoading = ref(false);
const pcsError = ref<string | null>(null);
const showCreateModal = ref(false);
const creating = ref(false);

const createForm = ref<CreatePCSchema>({
  name: '',
  race: '',
  class: '',
  level: 1,
  hpCurrent: 1,
  hpMax: 1,
  ac: 10,
  speed: 30,
  str: 10,
  dex: 10,
  con: 10,
  int: 10,
  wis: 10,
  cha: 10,
  skillsProficient: [],
  savesProficient: [],
  inventory: [],
});

const fetchPCs = async () => {
  pcsLoading.value = true;
  pcsError.value = null;
  try {
    pcs.value = await api.getWorldPCs(worldId);
  } catch (err) {
    pcsError.value = err instanceof Error ? err.message : '載入角色失敗';
  } finally {
    pcsLoading.value = false;
    loading.value = false;
  }
};

const handleCreate = async () => {
  if (!createForm.value.name.trim()) return;

  creating.value = true;
  try {
    const pc = await api.createPC(worldId, createForm.value);
    pcs.value.unshift(pc);
    showCreateModal.value = false;
    createForm.value = {
      name: '',
      race: '',
      class: '',
      level: 1,
      hpCurrent: 1,
      hpMax: 1,
      ac: 10,
      speed: 30,
      str: 10,
      dex: 10,
      con: 10,
      int: 10,
      wis: 10,
      cha: 10,
      skillsProficient: [],
      savesProficient: [],
      inventory: [],
    };
  } catch (err) {
    pcsError.value = err instanceof Error ? err.message : '創建角色失敗';
  } finally {
    creating.value = false;
  }
};

const goToPC = (id: string) => {
  router.push(`/pcs/${id}`);
};

const goBack = () => {
  router.push(`/worlds/${worldId}`);
};

onMounted(() => {
  fetchPCs();
});
</script>

<style scoped>
.pcs-list {
  max-width: 1200px;
  margin: 0 auto;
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
  font-size: 2rem;
  color: #2c3e50;
  margin-bottom: 2rem;
}

.pcs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.pc-card {
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.pc-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.pc-card h3 {
  margin-bottom: 0.5rem;
  color: #2c3e50;
}

.pc-info {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
  flex-wrap: wrap;
}

.info-item {
  font-size: 0.875rem;
  color: #666;
  padding: 0.25rem 0.5rem;
  background: #f0f0f0;
  border-radius: 4px;
}

.pc-stats {
  display: flex;
  gap: 1rem;
}

.stat {
  display: flex;
  gap: 0.5rem;
}

.stat-label {
  font-weight: 600;
  color: #2c3e50;
}

.stat-value {
  color: #666;
}

.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1rem;
  transition: background-color 0.2s;
}

.btn-primary {
  background-color: #42b983;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background-color: #35a372;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover {
  background-color: #5a6268;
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
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  width: 90%;
  max-width: 600px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal h2 {
  margin-bottom: 1.5rem;
  color: #2c3e50;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 1rem;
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
.form-group select {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  font-family: inherit;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #42b983;
}

.form-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
}
</style>

