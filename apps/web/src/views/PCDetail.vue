<template>
  <div class="pc-detail">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="pc" class="content">
      <div class="header">
        <button @click="goBack" class="btn btn-secondary">← 返回</button>
        <div class="header-actions">
          <button type="button" @click="openImportMdModal" class="btn btn-secondary">Markdown 匯入</button>
          <button @click="showEditModal = true" class="btn btn-primary">編輯</button>
        </div>
      </div>

      <div class="character-sheet">
        <div class="sheet-header">
          <h1>{{ pc.name }}</h1>
          <div class="character-basics">
            <span v-if="pc.race" class="badge">{{ getRaceName(pc.race) }}</span>
            <span v-if="pc.class" class="badge">{{ getClassName(pc.class) }}</span>
            <span class="badge">等級 {{ pc.level }}</span>
          </div>
        </div>

        <!-- Quick Stats (可快速調整) -->
        <div class="quick-stats">
          <div class="stat-card hp-card">
            <label>HP</label>
            <div class="hp-controls">
              <button @click="adjustHP(-1)" class="btn-small">-</button>
              <input
                v-model.number="quickStats.hpCurrent"
                type="number"
                min="0"
                :max="quickStats.hpMax"
                @change="updateQuickStats"
                class="hp-input"
              />
              <span class="hp-separator">/</span>
              <input
                v-model.number="quickStats.hpMax"
                type="number"
                min="1"
                @change="updateQuickStats"
                class="hp-input"
              />
              <button @click="adjustHP(1)" class="btn-small">+</button>
            </div>
          </div>

          <div class="stat-card">
            <label>AC</label>
            <input
              v-model.number="quickStats.ac"
              type="number"
              min="0"
              @change="updateQuickStats"
              class="stat-input"
            />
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
            <div v-for="ability in abilities" :key="ability.key" class="ability-card">
              <div class="ability-name">{{ ability.abbr }}</div>
              <div class="ability-score">{{ pc[ability.key] }}</div>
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
            <div v-if="pc.skillsProficient.length === 0" class="empty-list">無</div>
            <div v-else class="proficiency-list">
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
            <div v-if="pc.savesProficient.length === 0" class="empty-list">無</div>
            <div v-else class="proficiency-list">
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

        <!-- Background / Personality / Appearance -->
        <div class="bio-grid">
          <div class="bio-card">
            <h3>身分背景</h3>
            <div class="bio-row">
              <span class="bio-label">背景</span>
              <span class="bio-value">{{ pc.background || '—' }}</span>
            </div>
            <div class="bio-row">
              <span class="bio-label">背景特性</span>
              <span class="bio-value">{{ pc.backgroundFeature || '—' }}</span>
            </div>
          </div>

          <div class="bio-card">
            <h3>性格特徵</h3>
            <div v-if="pc.personalityTraits.length === 0" class="empty-list">—</div>
            <ul v-else class="traits-list">
              <li v-for="(t, i) in pc.personalityTraits" :key="i">{{ t }}</li>
            </ul>
            <div class="bio-row">
              <span class="bio-label">理想</span>
              <span class="bio-value">{{ pc.ideals || '—' }}</span>
            </div>
            <div class="bio-row">
              <span class="bio-label">牽絆</span>
              <span class="bio-value">{{ pc.bonds || '—' }}</span>
            </div>
            <div class="bio-row">
              <span class="bio-label">缺點</span>
              <span class="bio-value">{{ pc.flaws || '—' }}</span>
            </div>
          </div>

          <div class="bio-card">
            <h3>外觀特徵</h3>
            <div v-if="pc.appearanceTraits.length === 0" class="empty-list">—</div>
            <ul v-else class="traits-list">
              <li v-for="(t, i) in pc.appearanceTraits" :key="i">{{ t }}</li>
            </ul>
          </div>
        </div>

        <!-- Traits -->
        <div class="traits-section">
          <h3>特性</h3>
          <div class="traits-grid">
            <div class="traits-col">
              <h4>種族特性</h4>
              <div v-if="pc.raceTraits.length === 0" class="empty-list">—</div>
              <ul v-else class="traits-list">
                <li v-for="(t, i) in pc.raceTraits" :key="i">{{ t }}</li>
              </ul>
            </div>
            <div class="traits-col">
              <h4>職業特性</h4>
              <div v-if="pc.classTraits.length === 0" class="empty-list">—</div>
              <ul v-else class="traits-list">
                <li v-for="(t, i) in pc.classTraits" :key="i">{{ t }}</li>
              </ul>
            </div>
            <div class="traits-col">
              <h4>背景特性</h4>
              <div v-if="pc.backgroundTraits.length === 0" class="empty-list">—</div>
              <ul v-else class="traits-list">
                <li v-for="(t, i) in pc.backgroundTraits" :key="i">{{ t }}</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Inventory -->
        <div class="inventory-section">
          <h3>物品欄</h3>
          <div v-if="pc.inventory.length === 0" class="empty-list">空</div>
          <ul v-else class="inventory-list">
            <li v-for="(item, index) in pc.inventory" :key="index">{{ item }}</li>
          </ul>
        </div>

        <!-- Notes -->
        <div class="notes-section">
          <h3>備註</h3>
          <textarea
            v-model="quickStats.notes"
            @blur="updateQuickStats"
            placeholder="添加備註..."
            class="notes-textarea"
            rows="4"
          ></textarea>
        </div>
      </div>

      <!-- Markdown import -->
      <div v-if="showImportMdModal" class="modal-overlay" @click="showImportMdModal = false">
        <div class="modal modal-wide" @click.stop>
          <h2>從 Markdown 匯入</h2>
          <p class="import-hint">
            貼上 Markdown 後按「套用至表單」，再於編輯視窗確認並按「更新」儲存。支援
            <code># 角色名</code>、<code>種族：</code>、<code>## 技能熟練</code> 下列表等格式。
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
            rows="16"
            placeholder="# 角色名稱&#10;&#10;種族: 人類&#10;職業: 戰士&#10;等級: 3&#10;&#10;## 戰鬥&#10;HP目前: 20&#10;HP上限: 20&#10;AC: 16&#10;速度: 30&#10;&#10;## 屬性&#10;力量: 16&#10;敏捷: 14&#10;..."
          ></textarea>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" @click="showImportMdModal = false">取消</button>
            <button type="button" class="btn btn-primary" @click="applyMarkdownImport">套用至表單</button>
          </div>
        </div>
      </div>

      <!-- Edit Modal -->
      <div v-if="showEditModal" class="modal-overlay" @click="showEditModal = false">
        <div class="modal" @click.stop>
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
              />
            </div>
            <div class="form-row">
              <div class="form-group">
                <label for="edit-race">種族</label>
                <select id="edit-race" v-model="editForm.race">
                  <option :value="null">無</option>
                  <option v-for="race in races" :key="race.key" :value="race.key">
                    {{ race.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label for="edit-class">職業</label>
                <select id="edit-class" v-model="editForm.class">
                  <option :value="null">無</option>
                  <option v-for="cls in classes" :key="cls.key" :value="cls.key">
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
                />
              </div>
              <div class="form-group">
                <label for="edit-speed">移動速度（呎）</label>
                <input id="edit-speed" v-model.number="editForm.speed" type="number" min="0" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label for="edit-background">背景</label>
                <input id="edit-background" v-model="editForm.background" type="text" placeholder="例如：罪犯、學者、士兵..." />
              </div>
              <div class="form-group">
                <label for="edit-backgroundFeature">背景特性</label>
                <input id="edit-backgroundFeature" v-model="editForm.backgroundFeature" type="text" placeholder="例如：城市秘密、人脈..." />
              </div>
            </div>

            <div class="section-split">
              <h3 class="modal-section-title">屬性</h3>
              <div class="form-row">
                <div class="form-group">
                  <label for="edit-str">STR</label>
                  <input id="edit-str" v-model.number="editForm.str" type="number" min="1" max="30" />
                </div>
                <div class="form-group">
                  <label for="edit-dex">DEX</label>
                  <input id="edit-dex" v-model.number="editForm.dex" type="number" min="1" max="30" />
                </div>
                <div class="form-group">
                  <label for="edit-con">CON</label>
                  <input id="edit-con" v-model.number="editForm.con" type="number" min="1" max="30" />
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="edit-int">INT</label>
                  <input id="edit-int" v-model.number="editForm.int" type="number" min="1" max="30" />
                </div>
                <div class="form-group">
                  <label for="edit-wis">WIS</label>
                  <input id="edit-wis" v-model.number="editForm.wis" type="number" min="1" max="30" />
                </div>
                <div class="form-group">
                  <label for="edit-cha">CHA</label>
                  <input id="edit-cha" v-model.number="editForm.cha" type="number" min="1" max="30" />
                </div>
              </div>
            </div>

            <div class="section-split">
              <h3 class="modal-section-title">技能 / 豁免 / 裝備（每行一項）</h3>
              <div class="form-row">
                <div class="form-group">
                  <label for="edit-skills">技能熟練</label>
                  <textarea id="edit-skills" v-model="skillsProficientText" rows="4" placeholder="例如：Athletics&#10;Stealth"></textarea>
                </div>
                <div class="form-group">
                  <label for="edit-saves">豁免熟練</label>
                  <textarea id="edit-saves" v-model="savesProficientText" rows="4" placeholder="例如：CON&#10;WIS"></textarea>
                </div>
              </div>
              <div class="form-group">
                <label for="edit-inventory">裝備 / 物品欄</label>
                <textarea id="edit-inventory" v-model="inventoryText" rows="5" placeholder="例如：長劍&#10;皮甲&#10;繩索 50 呎"></textarea>
              </div>
            </div>

            <div class="section-split">
              <h3 class="modal-section-title">特性（每行一項）</h3>
              <div class="form-row">
                <div class="form-group">
                  <label for="edit-raceTraits">種族特性</label>
                  <textarea id="edit-raceTraits" v-model="raceTraitsText" rows="4"></textarea>
                </div>
                <div class="form-group">
                  <label for="edit-classTraits">職業特性</label>
                  <textarea id="edit-classTraits" v-model="classTraitsText" rows="4"></textarea>
                </div>
              </div>
              <div class="form-group">
                <label for="edit-backgroundTraits">背景特性</label>
                <textarea id="edit-backgroundTraits" v-model="backgroundTraitsText" rows="4"></textarea>
              </div>
            </div>

            <div class="section-split">
              <h3 class="modal-section-title">性格 / 外觀</h3>
              <div class="form-group">
                <label for="edit-personalityTraits">性格特徵（每行一項）</label>
                <textarea id="edit-personalityTraits" v-model="personalityTraitsText" rows="4"></textarea>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="edit-ideals">理想</label>
                  <input id="edit-ideals" v-model="editForm.ideals" type="text" />
                </div>
                <div class="form-group">
                  <label for="edit-bonds">牽絆</label>
                  <input id="edit-bonds" v-model="editForm.bonds" type="text" />
                </div>
              </div>
              <div class="form-group">
                <label for="edit-flaws">缺點</label>
                <input id="edit-flaws" v-model="editForm.flaws" type="text" />
              </div>
              <div class="form-group">
                <label for="edit-appearanceTraits">外觀特徵（每行一項）</label>
                <textarea id="edit-appearanceTraits" v-model="appearanceTraitsText" rows="4"></textarea>
              </div>
            </div>

            <div class="form-actions">
              <button type="button" @click="showEditModal = false" class="btn btn-secondary">
                取消
              </button>
              <button type="submit" class="btn btn-primary" :disabled="updating">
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
import { parseCharacterMarkdown } from '../lib/parseCharacterMarkdown';
import { CHARACTER_MARKDOWN_EXAMPLE } from '../lib/characterMarkdownExample';

const router = useRouter();
const route = useRoute();
const pc = ref<PC | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const showEditModal = ref(false);
const showImportMdModal = ref(false);
const importMdText = ref('');
const importMdError = ref('');
const updating = ref(false);

const characterMarkdownExample = CHARACTER_MARKDOWN_EXAMPLE;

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

const applyMarkdownImport = () => {
  importMdError.value = '';
  const raw = importMdText.value.trim();
  if (!raw) {
    importMdError.value = '請貼上 Markdown 內容';
    return;
  }
  try {
    const parsed = parseCharacterMarkdown(raw, races, classes);
    if (!parsed.name?.trim()) {
      importMdError.value = '解析結果缺少名稱：請使用「# 角色名」或「名稱：」指定';
      return;
    }

    if (parsed.name !== undefined) editForm.value.name = parsed.name;
    if (parsed.race !== undefined) editForm.value.race = parsed.race;
    if (parsed.class !== undefined) editForm.value.class = parsed.class;
    if (parsed.background !== undefined) editForm.value.background = parsed.background;
    if (parsed.backgroundFeature !== undefined) editForm.value.backgroundFeature = parsed.backgroundFeature;
    if (parsed.level !== undefined) editForm.value.level = parsed.level;
    if (parsed.str !== undefined) editForm.value.str = parsed.str;
    if (parsed.dex !== undefined) editForm.value.dex = parsed.dex;
    if (parsed.con !== undefined) editForm.value.con = parsed.con;
    if (parsed.int !== undefined) editForm.value.int = parsed.int;
    if (parsed.wis !== undefined) editForm.value.wis = parsed.wis;
    if (parsed.cha !== undefined) editForm.value.cha = parsed.cha;
    if (parsed.speed !== undefined) editForm.value.speed = parsed.speed;
    if (parsed.ideals !== undefined) editForm.value.ideals = parsed.ideals;
    if (parsed.bonds !== undefined) editForm.value.bonds = parsed.bonds;
    if (parsed.flaws !== undefined) editForm.value.flaws = parsed.flaws;

    if (parsed.skillsProficient?.length) skillsProficientText.value = listToText(parsed.skillsProficient);
    if (parsed.savesProficient?.length) savesProficientText.value = listToText(parsed.savesProficient);
    if (parsed.inventory?.length) inventoryText.value = listToText(parsed.inventory);
    if (parsed.raceTraits?.length) raceTraitsText.value = listToText(parsed.raceTraits);
    if (parsed.classTraits?.length) classTraitsText.value = listToText(parsed.classTraits);
    if (parsed.backgroundTraits?.length) backgroundTraitsText.value = listToText(parsed.backgroundTraits);
    if (parsed.personalityTraits?.length) personalityTraitsText.value = listToText(parsed.personalityTraits);
    if (parsed.appearanceTraits?.length) appearanceTraitsText.value = listToText(parsed.appearanceTraits);

    if (parsed.hpCurrent !== undefined) quickStats.value.hpCurrent = parsed.hpCurrent;
    if (parsed.hpMax !== undefined) quickStats.value.hpMax = parsed.hpMax;
    if (parsed.ac !== undefined) quickStats.value.ac = parsed.ac;
    if (parsed.notes !== undefined) quickStats.value.notes = parsed.notes || '';

    showImportMdModal.value = false;
    showEditModal.value = true;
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

const listToText = (items: string[]) => items.join('\n');
const textToList = (text: string) =>
  text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

const skillsProficientText = ref('');
const savesProficientText = ref('');
const inventoryText = ref('');
const raceTraitsText = ref('');
const classTraitsText = ref('');
const backgroundTraitsText = ref('');
const personalityTraitsText = ref('');
const appearanceTraitsText = ref('');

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
  background: null,
  backgroundFeature: null,
  level: 1,
  speed: 30,
  str: 10,
  dex: 10,
  con: 10,
  int: 10,
  wis: 10,
  cha: 10,
  ideals: null,
  bonds: null,
  flaws: null,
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
      background: pc.value.background,
      backgroundFeature: pc.value.backgroundFeature,
      level: pc.value.level,
      speed: pc.value.speed,
      str: pc.value.str,
      dex: pc.value.dex,
      con: pc.value.con,
      int: pc.value.int,
      wis: pc.value.wis,
      cha: pc.value.cha,
      ideals: pc.value.ideals,
      bonds: pc.value.bonds,
      flaws: pc.value.flaws,
    };

    skillsProficientText.value = listToText(pc.value.skillsProficient);
    savesProficientText.value = listToText(pc.value.savesProficient);
    inventoryText.value = listToText(pc.value.inventory);
    raceTraitsText.value = listToText(pc.value.raceTraits);
    classTraitsText.value = listToText(pc.value.classTraits);
    backgroundTraitsText.value = listToText(pc.value.backgroundTraits);
    personalityTraitsText.value = listToText(pc.value.personalityTraits);
    appearanceTraitsText.value = listToText(pc.value.appearanceTraits);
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
    const payload: UpdatePCSchema = {
      ...editForm.value,
      hpCurrent: quickStats.value.hpCurrent,
      hpMax: quickStats.value.hpMax,
      ac: quickStats.value.ac,
      notes: quickStats.value.notes || null,
      skillsProficient: textToList(skillsProficientText.value),
      savesProficient: textToList(savesProficientText.value),
      inventory: textToList(inventoryText.value),
      raceTraits: textToList(raceTraitsText.value),
      classTraits: textToList(classTraitsText.value),
      backgroundTraits: textToList(backgroundTraitsText.value),
      personalityTraits: textToList(personalityTraitsText.value),
      appearanceTraits: textToList(appearanceTraitsText.value),
    };
    pc.value = await api.updatePC(pc.value.id, payload);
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

.header-actions {
  display: flex;
  gap: 0.75rem;
  align-items: center;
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

.bio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.bio-card {
  padding: 1.5rem;
  background: #f9f9f9;
  border-radius: 8px;
  border: 2px solid #eee;
}

.bio-card h3 {
  color: #2c3e50;
  margin-bottom: 0.75rem;
}

.bio-row {
  display: flex;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.bio-label {
  min-width: 72px;
  color: #666;
  font-weight: 600;
}

.bio-value {
  color: #2c3e50;
  word-break: break-word;
}

.traits-section {
  margin-bottom: 2rem;
}

.traits-section h3 {
  color: #2c3e50;
  margin-bottom: 0.75rem;
}

.traits-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
}

.traits-col h4 {
  margin-bottom: 0.5rem;
  color: #2c3e50;
}

.traits-list {
  list-style: none;
  padding: 0;
}

.traits-list li {
  padding: 0.5rem;
  background: #f9f9f9;
  margin-bottom: 0.5rem;
  border-radius: 4px;
  border: 1px solid #eee;
}

.section-split {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid #eee;
}

.modal-section-title {
  margin: 0 0 0.75rem 0;
  color: #2c3e50;
  font-size: 1.05rem;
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

.modal-wide {
  max-width: 720px;
}

.import-hint {
  font-size: 0.9rem;
  color: #555;
  margin-bottom: 0.75rem;
  line-height: 1.5;
}

.import-hint code {
  font-size: 0.85em;
  background: #f0f0f0;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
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
.form-group select,
.form-group textarea {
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

