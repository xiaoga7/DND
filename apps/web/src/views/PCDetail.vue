<template>
  <div class="pc-detail">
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
      v-else-if="pc"
      class="content"
    >
      <div class="header">
        <button
          class="btn btn-secondary"
          @click="goBack"
        >
          ← 返回
        </button>
        <button
          class="btn btn-primary"
          @click="showEditModal = true"
        >
          編輯
        </button>
      </div>

      <div class="character-sheet">
        <div class="sheet-header">
          <h1>{{ pc.name }}</h1>
          <div class="character-basics">
            <span
              v-if="pc.race"
              class="badge"
            >{{ pc.race }}</span>
            <span
              v-if="pc.class"
              class="badge"
            >{{ pc.class }}</span>
            <span class="badge">等級 {{ pc.level }}</span>
          </div>
        </div>

        <!-- Quick Stats (可快速調整) -->
        <div class="quick-stats">
          <div class="stat-card hp-card">
            <label>HP</label>
            <div class="hp-controls">
              <button
                class="btn-small"
                @click="adjustHP(-1)"
              >
                -
              </button>
              <input
                v-model.number="quickStats.hpCurrent"
                type="number"
                min="0"
                :max="quickStats.hpMax"
                class="hp-input"
                @change="updateQuickStats"
              >
              <span class="hp-separator">/</span>
              <input
                v-model.number="quickStats.hpMax"
                type="number"
                min="1"
                class="hp-input"
                @change="updateQuickStats"
              >
              <button
                class="btn-small"
                @click="adjustHP(1)"
              >
                +
              </button>
            </div>
          </div>

          <div class="stat-card">
            <label>AC</label>
            <input
              v-model.number="quickStats.ac"
              type="number"
              min="0"
              class="stat-input"
              @change="updateQuickStats"
            >
          </div>

          <div class="stat-card">
            <label>移動速度</label>
            <span class="stat-value">{{ pc.speed }} 呎</span>
          </div>

          <div class="stat-card">
            <label>熟練加值</label>
            <span class="stat-value">+{{ pc.profBonus || getProficiencyBonus(pc.level) }}</span>
          </div>
        </div>

        <!-- Abilities -->
        <div class="abilities-section">
          <h2>屬性</h2>
          <div class="abilities-grid">
            <div
              v-for="ability in abilities"
              :key="ability.key"
              class="ability-card"
            >
              <div class="ability-name">
                {{ ability.abbr }}
              </div>
              <div class="ability-score">
                {{ pc[ability.key] }}
              </div>
              <div class="ability-modifier">
                {{ getModifier(pc[ability.key]) >= 0 ? '+' : '' }}{{ getModifier(pc[ability.key]) }}
              </div>
            </div>
          </div>
        </div>

        <!-- Skills & Saves -->
        <div class="proficiencies-section">
          <div class="proficiency-group">
            <h3>技能熟練</h3>
            <div
              v-if="pc.skillsProficient.length === 0"
              class="empty-list"
            >
              無
            </div>
            <div
              v-else
              class="proficiency-list"
            >
              <span
                v-for="skill in pc.skillsProficient"
                :key="skill"
                class="proficiency-badge"
              >
                {{ skill }}
              </span>
            </div>
          </div>
          <div class="proficiency-group">
            <h3>豁免熟練</h3>
            <div
              v-if="pc.savesProficient.length === 0"
              class="empty-list"
            >
              無
            </div>
            <div
              v-else
              class="proficiency-list"
            >
              <span
                v-for="save in pc.savesProficient"
                :key="save"
                class="proficiency-badge"
              >
                {{ save }}
              </span>
            </div>
          </div>
        </div>

        <!-- Inventory -->
        <div class="inventory-section">
          <h3>物品欄</h3>
          <div
            v-if="pc.inventory.length === 0"
            class="empty-list"
          >
            空
          </div>
          <ul
            v-else
            class="inventory-list"
          >
            <li
              v-for="(item, index) in pc.inventory"
              :key="index"
            >
              {{ item }}
            </li>
          </ul>
        </div>

        <!-- Notes -->
        <div class="notes-section">
          <h3>備註</h3>
          <textarea
            v-model="quickStats.notes"
            placeholder="添加備註..."
            class="notes-textarea"
            rows="4"
            @blur="updateQuickStats"
          />
        </div>
      </div>

      <!-- Edit Modal -->
      <div
        v-if="showEditModal"
        class="modal-overlay"
        @click="showEditModal = false"
      >
        <div
          class="modal"
          @click.stop
        >
          <h2>編輯角色</h2>
          <form @submit.prevent="handleUpdate">
            <div class="form-group">
              <label for="edit-name">名稱 *</label>
              <input
                id="edit-name"
                v-model="editForm.name"
                type="text"
                required
                placeholder="角色名稱"
              >
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="edit-race">種族</label>
                <select
                  id="edit-race"
                  v-model="editForm.race"
                >
                  <option :value="null">
                    無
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
                <label for="edit-class">職業</label>
                <select
                  id="edit-class"
                  v-model="editForm.class"
                >
                  <option :value="null">
                    無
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
                <label for="edit-level">等級</label>
                <input
                  id="edit-level"
                  v-model.number="editForm.level"
                  type="number"
                  min="1"
                  max="20"
                  required
                >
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
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import { abilities, races, classes, getProficiencyBonus } from '@dnd/shared';
import type { PC, UpdatePCSchema } from '@dnd/shared';

const router = useRouter();
const route = useRoute();
const pc = ref<PC | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const showEditModal = ref(false);
const updating = ref(false);

const quickStats = ref({
  hpCurrent: 1,
  hpMax: 1,
  ac: 10,
  notes: '',
});

const editForm = ref<UpdatePCSchema>({
  name: '',
  race: null,
  class: null,
  level: 1,
});

const fetchPC = async () => {
  const id = route.params.id as string;
  loading.value = true;
  error.value = null;
  try {
    pc.value = await api.getPC(id);
    quickStats.value = {
      hpCurrent: pc.value.hpCurrent,
      hpMax: pc.value.hpMax,
      ac: pc.value.ac,
      notes: pc.value.notes || '',
    };
    editForm.value = {
      name: pc.value.name,
      race: pc.value.race,
      class: pc.value.class,
      level: pc.value.level,
    };
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入角色失敗';
  } finally {
    loading.value = false;
  }
};

const adjustHP = (delta: number) => {
  if (!pc.value) return;
  const newHP = Math.max(0, Math.min(pc.value.hpMax, quickStats.value.hpCurrent + delta));
  quickStats.value.hpCurrent = newHP;
  updateQuickStats();
};

const updateQuickStats = async () => {
  if (!pc.value) return;
  
  try {
    // Get sessionId from query parameter if available
    const sessionId = route.query.sessionId as string | undefined;
    
    pc.value = await api.updatePC(pc.value.id, {
      hpCurrent: quickStats.value.hpCurrent,
      hpMax: quickStats.value.hpMax,
      ac: quickStats.value.ac,
      notes: quickStats.value.notes || null,
      ...(sessionId && { sessionId }),
    });
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新角色失敗';
  }
};

const handleUpdate = async () => {
  if (!pc.value || !editForm.value.name?.trim()) return;

  updating.value = true;
  try {
    pc.value = await api.updatePC(pc.value.id, editForm.value);
    showEditModal.value = false;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新角色失敗';
  } finally {
    updating.value = false;
  }
};

const getModifier = (score: number): number => {
  return Math.floor((score - 10) / 2);
};

const goBack = () => {
  if (pc.value?.worldId) {
    router.push(`/worlds/${pc.value.worldId}/pcs`);
  } else {
    router.push('/worlds');
  }
};

onMounted(() => {
  fetchPC();
});
</script>

<style scoped>
.pc-detail {
  max-width: 1200px;
  margin: 0 auto;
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

.character-sheet {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.sheet-header {
  margin-bottom: 2rem;
  padding-bottom: 1rem;
  border-bottom: 2px solid #eee;
}

.sheet-header h1 {
  font-size: 2.5rem;
  color: #2c3e50;
  margin-bottom: 1rem;
}

.character-basics {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.badge {
  padding: 0.5rem 1rem;
  background: #42b983;
  color: white;
  border-radius: 4px;
  font-size: 0.875rem;
  font-weight: 600;
}

.quick-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.stat-card {
  padding: 1.5rem;
  background: #f9f9f9;
  border-radius: 8px;
  border: 2px solid #eee;
}

.stat-card label {
  display: block;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.hp-card {
  grid-column: span 2;
}

.hp-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.hp-input {
  width: 60px;
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  text-align: center;
  font-size: 1.125rem;
  font-weight: 600;
}

.hp-separator {
  font-size: 1.25rem;
  font-weight: 600;
  color: #666;
}

.stat-input {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  text-align: center;
  font-size: 1.125rem;
  font-weight: 600;
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 600;
  color: #2c3e50;
}

.btn-small {
  padding: 0.25rem 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: white;
  cursor: pointer;
  font-size: 1.25rem;
  font-weight: 600;
  color: #666;
  transition: all 0.2s;
}

.btn-small:hover {
  background: #f0f0f0;
  border-color: #42b983;
  color: #42b983;
}

.abilities-section {
  margin-bottom: 2rem;
}

.abilities-section h2 {
  color: #2c3e50;
  margin-bottom: 1rem;
}

.abilities-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 1rem;
}

.ability-card {
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 8px;
  text-align: center;
  border: 2px solid #eee;
}

.ability-name {
  font-weight: 600;
  color: #666;
  margin-bottom: 0.5rem;
}

.ability-score {
  font-size: 2rem;
  font-weight: 700;
  color: #2c3e50;
  margin-bottom: 0.25rem;
}

.ability-modifier {
  font-size: 1.25rem;
  font-weight: 600;
  color: #42b983;
}

.proficiencies-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 2rem;
  margin-bottom: 2rem;
}

.proficiency-group h3 {
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.proficiency-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.proficiency-badge {
  padding: 0.25rem 0.75rem;
  background: #e3f2fd;
  color: #1976d2;
  border-radius: 4px;
  font-size: 0.875rem;
}

.empty-list {
  color: #999;
  font-style: italic;
}

.inventory-section,
.notes-section {
  margin-bottom: 2rem;
}

.inventory-section h3,
.notes-section h3 {
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.inventory-list {
  list-style: none;
  padding: 0;
}

.inventory-list li {
  padding: 0.5rem;
  background: #f9f9f9;
  margin-bottom: 0.5rem;
  border-radius: 4px;
}

.notes-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  font-family: inherit;
  resize: vertical;
}

.notes-textarea:focus {
  outline: none;
  border-color: #42b983;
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

