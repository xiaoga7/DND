<template>
  <div class="pcs-list">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="content">
      <div class="header">
        <button @click="goBack" class="btn btn-secondary">← 返回世界</button>
        <div class="header-actions">
          <button type="button" @click="openImportMdModal" class="btn btn-secondary">Markdown 匯入</button>
          <button @click="showCreateModal = true" class="btn btn-primary">+ 新建角色</button>
        </div>
      </div>

      <h1>角色列表</h1>

      <div v-if="pcsLoading" class="loading">載入角色中...</div>
      <div v-else-if="pcsError" class="error">{{ pcsError }}</div>
      <div v-else-if="!pcs || pcs.length === 0" class="empty">
        <p>還沒有角色。創建你的第一個角色吧！</p>
      </div>
      <div v-else class="pcs-grid">
        <div v-for="pc in pcs" :key="pc.id" class="pc-card" @click="goToPC(pc.id)">
          <h3>{{ pc.name }}</h3>
          <div class="pc-info">
              <span v-if="pc.race" class="info-item">{{ getRaceName(pc.race) }}</span>
              <span v-if="pc.class" class="info-item">{{ getClassName(pc.class) }}</span>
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
          <div class="pc-bind" @click.stop>
            <label>綁定玩家</label>
            <select
              :value="pc.userId || ''"
              @change="bindPlayer(pc.id, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">未綁定</option>
              <option v-for="u in playerUsers" :key="u.id" :value="u.id">{{ u.username }}</option>
            </select>
            <span v-if="pc.user" class="bound">@{{ pc.user.username }}</span>
          </div>
        </div>
      </div>

      <div v-if="showImportMdModal" class="modal-overlay" @click="showImportMdModal = false">
        <div class="modal modal-wide" @click.stop>
          <h2>從 Markdown 匯入（新建角色）</h2>
          <p class="import-hint">
            貼上後按「套用並開啟新建表單」，確認後按「創建」。格式與角色詳情頁的 Markdown 匯入相同。
          </p>
          <details class="import-example">
            <summary class="import-example-summary">
              <span>範例格式</span>
              <button
                type="button"
                class="btn-download-example"
                @click.stop.prevent="downloadCharacterExample"
              >
                下載範例 .md
              </button>
            </summary>
            <pre class="import-pre">{{ characterMarkdownExample }}</pre>
          </details>
          <div v-if="importMdError" class="import-error">{{ importMdError }}</div>
          <textarea
            v-model="importMdText"
            class="import-md-textarea"
            rows="14"
            placeholder="# 角色名稱&#10;&#10;種族: 精靈&#10;職業: 遊俠&#10;..."
          ></textarea>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" @click="showImportMdModal = false">取消</button>
            <button type="button" class="btn btn-primary" @click="applyMarkdownToCreateForm">套用並開啟新建表單</button>
          </div>
        </div>
      </div>

      <!-- Create PC Modal -->
      <div v-if="showCreateModal" class="modal-overlay" @click="showCreateModal = false">
        <div class="modal" @click.stop>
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
              />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="race">種族</label>
                <select id="race" v-model="createForm.race">
                  <option value="">選擇種族</option>
                  <option v-for="race in races" :key="race.key" :value="race.key">
                    {{ race.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label for="class">職業</label>
                <select id="class" v-model="createForm.class">
                  <option value="">選擇職業</option>
                  <option v-for="cls in classes" :key="cls.key" :value="cls.key">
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
                />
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
                />
              </div>
              <div class="form-group">
                <label for="ac">護甲等級 (AC)</label>
                <input
                  id="ac"
                  v-model.number="createForm.ac"
                  type="number"
                  min="0"
                  required
                />
              </div>
              <div class="form-group">
                <label for="speed">移動速度</label>
                <input
                  id="speed"
                  v-model.number="createForm.speed"
                  type="number"
                  min="0"
                  required
                />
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
import { races, classes } from '@dnd/shared';
import type { PC, CreatePCSchema } from '@dnd/shared';
import { parseCharacterMarkdown } from '../lib/parseCharacterMarkdown';
import { CHARACTER_MARKDOWN_EXAMPLE } from '../lib/characterMarkdownExample';

const characterMarkdownExample = CHARACTER_MARKDOWN_EXAMPLE;

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;
const loading = ref(true);
const error = ref<string | null>(null);
const pcs = ref<PC[]>([]);
const playerUsers = ref<Array<{ id: string; username: string; role: string }>>([]);
const pcsLoading = ref(false);
const pcsError = ref<string | null>(null);
const showCreateModal = ref(false);
const showImportMdModal = ref(false);
const importMdText = ref('');
const importMdError = ref('');
const creating = ref(false);

const emptyCreateForm = (): CreatePCSchema => ({
  name: '',
  race: '',
  class: '',
  background: '',
  backgroundFeature: '',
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
  raceTraits: [],
  classTraits: [],
  backgroundTraits: [],
  personalityTraits: [],
  ideals: '',
  bonds: '',
  flaws: '',
  appearanceTraits: [],
  inventory: [],
  notes: '',
});

const createForm = ref<CreatePCSchema>(emptyCreateForm());

const openImportMdModal = () => {
  importMdError.value = '';
  showImportMdModal.value = true;
};

function downloadCharacterExample() {
  const blob = new Blob([characterMarkdownExample], {
    type: 'text/markdown;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'character-example.md';
  a.click();
  URL.revokeObjectURL(url);
}

const applyMarkdownToCreateForm = () => {
  importMdError.value = '';
  const raw = importMdText.value.trim();
  if (!raw) {
    importMdError.value = '請貼上 Markdown 內容';
    return;
  }
  try {
    const parsed = parseCharacterMarkdown(raw, races, classes);
    if (!parsed.name?.trim()) {
      importMdError.value = '解析結果缺少名稱：請使用「# 角色名」或「名稱：」';
      return;
    }
    const next = emptyCreateForm();
    next.name = parsed.name.trim();
    if (parsed.race != null) next.race = parsed.race || '';
    if (parsed.class != null) next.class = parsed.class || '';
    if (parsed.background != null) next.background = parsed.background || '';
    if (parsed.backgroundFeature != null) next.backgroundFeature = parsed.backgroundFeature || '';
    if (parsed.level !== undefined) next.level = parsed.level;
    if (parsed.str !== undefined) next.str = parsed.str;
    if (parsed.dex !== undefined) next.dex = parsed.dex;
    if (parsed.con !== undefined) next.con = parsed.con;
    if (parsed.int !== undefined) next.int = parsed.int;
    if (parsed.wis !== undefined) next.wis = parsed.wis;
    if (parsed.cha !== undefined) next.cha = parsed.cha;
    if (parsed.hpCurrent !== undefined) next.hpCurrent = parsed.hpCurrent;
    if (parsed.hpMax !== undefined) next.hpMax = parsed.hpMax;
    if (parsed.ac !== undefined) next.ac = parsed.ac;
    if (parsed.speed !== undefined) next.speed = parsed.speed;
    if (parsed.ideals != null) next.ideals = parsed.ideals || '';
    if (parsed.bonds != null) next.bonds = parsed.bonds || '';
    if (parsed.flaws != null) next.flaws = parsed.flaws || '';
    if (parsed.notes != null) next.notes = parsed.notes || '';
    if (parsed.skillsProficient?.length) next.skillsProficient = parsed.skillsProficient;
    if (parsed.savesProficient?.length) next.savesProficient = parsed.savesProficient;
    if (parsed.inventory?.length) next.inventory = parsed.inventory;
    if (parsed.raceTraits?.length) next.raceTraits = parsed.raceTraits;
    if (parsed.classTraits?.length) next.classTraits = parsed.classTraits;
    if (parsed.backgroundTraits?.length) next.backgroundTraits = parsed.backgroundTraits;
    if (parsed.personalityTraits?.length) next.personalityTraits = parsed.personalityTraits;
    if (parsed.appearanceTraits?.length) next.appearanceTraits = parsed.appearanceTraits;

    createForm.value = next;
    showImportMdModal.value = false;
    showCreateModal.value = true;
  } catch (e) {
    importMdError.value = e instanceof Error ? e.message : '解析失敗';
  }
};

const getRaceName = (key: string | null) => {
  if (!key) return '';
  return races.find((r) => r.key === key)?.name || key;
};

const getClassName = (key: string | null) => {
  if (!key) return '';
  return classes.find((c) => c.key === key)?.name || key;
};

const fetchPCs = async () => {
  pcsLoading.value = true;
  pcsError.value = null;
  try {
    const [pcList, users] = await Promise.all([
      api.getWorldPCs(worldId),
      api.getUsers().catch(() => []),
    ]);
    pcs.value = pcList;
    playerUsers.value = users.filter((u) => u.role === 'PLAYER');
  } catch (err) {
    pcsError.value = err instanceof Error ? err.message : '載入角色失敗';
  } finally {
    pcsLoading.value = false;
    loading.value = false;
  }
};

const bindPlayer = async (pcId: string, userId: string) => {
  try {
    const updated = await api.updatePC(pcId, { userId: userId || null });
    const idx = pcs.value.findIndex((p) => p.id === pcId);
    if (idx >= 0) pcs.value[idx] = updated;
  } catch (err) {
    pcsError.value = err instanceof Error ? err.message : '綁定玩家失敗';
  }
};

const handleCreate = async () => {
  if (!createForm.value.name.trim()) return;

  creating.value = true;
  try {
    const pc = await api.createPC(worldId, createForm.value);
    pcs.value.unshift(pc);
    showCreateModal.value = false;
    createForm.value = emptyCreateForm();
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

.header-actions {
  display: flex;
  gap: 0.75rem;
  align-items: center;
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

.pc-bind {
  margin-top: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: #666;
}

.pc-bind select {
  flex: 1;
  padding: 0.25rem;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.pc-bind .bound {
  color: #2980b9;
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

.modal-wide {
  max-width: 720px;
}

.import-hint {
  font-size: 0.9rem;
  color: #555;
  margin-bottom: 0.75rem;
  line-height: 1.5;
}

.import-example {
  margin-bottom: 1rem;
  font-size: 0.9rem;
}

.import-example-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  cursor: pointer;
  color: #1976d2;
  margin-bottom: 0.5rem;
  list-style: none;
}

.import-example-summary::-webkit-details-marker {
  display: none;
}

.btn-download-example {
  flex-shrink: 0;
  padding: 0.35rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 500;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  background: #fff;
  color: #334155;
  cursor: pointer;
}

.btn-download-example:hover {
  background: #f1f5f9;
  border-color: #94a3b8;
}

.import-pre {
  background: #f7f7f7;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 0.75rem;
  font-size: 0.8rem;
  overflow-x: auto;
  white-space: pre-wrap;
  max-height: 200px;
  overflow-y: auto;
}

.import-md-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-family: ui-monospace, monospace;
  font-size: 0.875rem;
  margin-bottom: 1rem;
  resize: vertical;
}

.import-error {
  color: #c0392b;
  margin-bottom: 0.75rem;
  font-size: 0.9rem;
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

