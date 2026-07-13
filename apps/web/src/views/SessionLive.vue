<template>
  <div class="session-live">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="session" class="content">
      <div class="header">
        <h1>{{ session.title }}</h1>
        <div class="header-actions">
          <button
            v-if="isDM"
            @click="toggleDMmode"
            class="btn btn-dm"
            :class="{ active: isDMmode }"
          >
            {{ isDMmode ? '🎲 DM模式' : '👤 預覽玩家視圖' }}
          </button>
          <span v-else class="role-chip">👤 玩家 Live</span>
          <button @click="goBack" class="btn btn-secondary">← 返回</button>
        </div>
      </div>

      <div class="live-grid">
        <!-- Quick Log Section (DM tools) -->
        <div v-if="showDmTools" class="section quick-log-section">
          <h2>快速記錄</h2>
          <div class="log-types">
            <button
              v-for="type in logTypes"
              :key="type.value"
              @click="handleQuickLog(type.value)"
              class="btn-log-type"
              :class="{ active: quickLogType === type.value }"
            >
              {{ type.label }}
            </button>
          </div>
          <div v-if="quickLogType" class="quick-log-form">
            <textarea
              v-model="quickLogContent"
              placeholder="輸入記錄內容..."
              rows="4"
              class="log-textarea"
            ></textarea>
            <label class="reveal-check">
              <input type="checkbox" v-model="quickLogRevealed" />
              立即向玩家揭露
            </label>
            <div class="form-actions">
              <button @click="clearQuickLog" class="btn btn-secondary">取消</button>
              <button @click="submitQuickLog" class="btn btn-primary" :disabled="addingLog || !quickLogContent.trim()">
                {{ addingLog ? '添加中...' : '添加記錄' }}
              </button>
            </div>
          </div>
        </div>

        <!-- Revealed logs feed (always visible) -->
        <div class="section logs-feed-section">
          <h2>{{ showDmTools ? '場次日誌' : '已揭露日誌' }}</h2>
          <div v-if="visibleLogs.length === 0" class="empty"><p>尚無日誌</p></div>
          <div v-else class="logs-feed">
            <div
              v-for="log in visibleLogs"
              :key="log.id"
              class="feed-log"
              :class="{ hidden: !log.isRevealed }"
            >
              <div class="feed-log-meta">
                <span class="feed-type">{{ logTypeLabel(log.type) }}</span>
                <span v-if="showDmTools && !log.isRevealed" class="feed-hidden">隱藏</span>
                <button
                  v-if="showDmTools"
                  class="btn-tiny"
                  @click="toggleLiveLogReveal(log)"
                >
                  {{ log.isRevealed ? '隱藏' : '揭露' }}
                </button>
              </div>
              <div class="feed-log-content">{{ log.content }}</div>
            </div>
          </div>
        </div>

        <!-- Dice Section -->
        <div class="section dice-section">
          <h2>骰子</h2>
          <div class="dice-input-group">
            <input
              v-model="diceNotation"
              type="text"
              placeholder="例如: 1d20+5, 2d6"
              class="dice-input"
              @keyup.enter="handleRollDice"
            />
            <button @click="handleRollDice" class="btn btn-primary" :disabled="rollingDice || !diceNotation.trim()">
              {{ rollingDice ? '擲骰中...' : '擲骰' }}
            </button>
          </div>
          <div class="quick-dice-buttons">
            <button @click="quickRoll('1d20')" class="btn-quick-dice">d20</button>
            <button @click="quickRoll('1d12')" class="btn-quick-dice">d12</button>
            <button @click="quickRoll('1d10')" class="btn-quick-dice">d10</button>
            <button @click="quickRoll('1d8')" class="btn-quick-dice">d8</button>
            <button @click="quickRoll('1d6')" class="btn-quick-dice">d6</button>
            <button @click="quickRoll('1d4')" class="btn-quick-dice">d4</button>
          </div>
          <div v-if="lastDiceRoll" class="last-roll">
            <div class="roll-result">
              <span class="roll-label">{{ lastDiceRoll.label || lastDiceRoll.notation }}</span>
              <span class="roll-total">{{ lastDiceRoll.total }}</span>
            </div>
            <div v-if="lastDiceRoll.individualRolls.length > 1" class="roll-details">
              ({{ lastDiceRoll.individualRolls.join(', ') }})
            </div>
          </div>
        </div>

        <!-- Scene Section -->
        <div v-if="showDmTools" class="section scene-section">
          <h2>場景</h2>
          <div class="scene-form">
            <textarea
              v-model="scenePrompt"
              placeholder="描述場景，例如：一個陰暗的地牢，牆上掛著火把..."
              rows="3"
              class="scene-textarea"
            ></textarea>
            <button
              @click="handleGenerateScene"
              class="btn btn-primary"
              :disabled="generatingScene || !scenePrompt.trim()"
            >
              {{ generatingScene ? '生成中...' : '生成場景' }}
            </button>
          </div>
          <div v-if="latestScene" class="scene-display">
            <img
              :src="getImageUrl(latestScene.imageUrl)"
              :alt="latestScene.prompt || '場景圖'"
              class="scene-image"
            />
            <p v-if="latestScene.prompt" class="scene-prompt">{{ latestScene.prompt }}</p>
          </div>
          <div v-else-if="sceneGenerations.length > 0" class="scene-loading">
            <div v-for="gen in sceneGenerations" :key="gen.id" class="generation-status">
              <span v-if="generationStatuses[gen.id]?.status === 'running' || gen.status === 'running'">🎨 生成中...</span>
              <span v-else-if="gen.status === 'queued'">⏳ 排隊中...</span>
              <span v-else-if="generationStatuses[gen.id]?.status === 'failed' || gen.status === 'failed'" class="error">
                ❌ 生成失敗: {{ generationStatuses[gen.id]?.error || gen.error }}
              </span>
            </div>
          </div>
        </div>

        <!-- AI World Building (DM only) -->
        <div v-if="showDmTools" class="section ai-building-section">
          <h2>AI 世界構建</h2>
          <div class="ai-form">
            <textarea
              v-model="storyText"
              placeholder="貼上你的冒險故事或設定文字，讓 AI 提取地圖、NPC 與物品..."
              rows="4"
              class="ai-textarea"
            ></textarea>
            <button 
              @click="handleAnalyzeStory" 
              class="btn btn-ai"
              :disabled="analyzingStory || !storyText.trim()"
            >
              {{ analyzingStory ? '分析中...' : '提交分析' }}
            </button>
          </div>
        </div>

        <!-- Staging Area (DM only) -->
        <div v-if="showDmTools" class="section staging-section">
          <h2>審核暫存區 ({{ stagingEntities.length }})</h2>
          <div v-if="stagingEntities.length === 0" class="empty">
            <p>目前沒有待審核的實體</p>
          </div>
          <div v-else class="staging-list">
            <div v-for="entity in stagingEntities" :key="entity.id" class="staging-item">
              <div class="staging-info">
                <span class="kind-badge" :data-kind="entity.kind">{{ entity.kind }}</span>
                <strong>{{ entity.data.name }}</strong>
                <p class="staging-desc">{{ entity.data.description }}</p>
              </div>
              <div class="staging-actions">
                <button @click="rejectStagingEntity(entity.id)" class="btn btn-small btn-danger">拒絕</button>
                <button @click="approveStagingEntity(entity.id)" class="btn btn-small btn-success">核准</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Combat Panel -->
        <CombatPanel
          v-if="session"
          :world-id="session.worldId"
          :session-id="session.id"
        />

        <!-- Party Section -->
        <div class="section party-section">
          <h2>隊伍</h2>
          <div v-if="!participants || participants.length === 0" class="empty">
            <p>還沒有參與者</p>
          </div>
          <div v-else class="party-list">
            <div
              v-for="participant in participants"
              :key="participant.id"
              class="party-member"
              :class="{ mine: isMyPC(participant.pc?.userId) }"
            >
              <div class="member-header">
                <h3>{{ participant.pc?.name || 'Unknown' }}</h3>
                <span class="member-level">Lv.{{ participant.pc?.level || 1 }}</span>
                <span v-if="isMyPC(participant.pc?.userId)" class="mine-badge">我的角色</span>
              </div>
              <div class="member-stats">
                <div class="stat-item">
                  <label>HP</label>
                  <div class="hp-controls">
                    <button
                      v-if="canEditPC(participant.pc)"
                      @click="adjustHP(participant.pc!.id, -1)"
                      class="btn-hp"
                    >-1</button>
                    <template v-if="canEditPC(participant.pc)">
                      <input
                        :value="participant.pc!.hpCurrent"
                        @change="updateHP(participant.pc!.id, $event)"
                        type="number"
                        class="hp-input"
                        min="0"
                        :max="participant.pc!.hpMax"
                      />
                    </template>
                    <span v-else class="hp-ro">{{ participant.pc!.hpCurrent }}</span>
                    <span class="hp-max">/ {{ participant.pc!.hpMax }}</span>
                    <button
                      v-if="canEditPC(participant.pc)"
                      @click="adjustHP(participant.pc!.id, 1)"
                      class="btn-hp"
                    >+1</button>
                  </div>
                </div>
                <div class="stat-item">
                  <label>AC</label>
                  <input
                    v-if="canEditPC(participant.pc)"
                    :value="participant.pc!.ac"
                    @change="updateAC(participant.pc!.id, $event)"
                    type="number"
                    class="ac-input"
                    min="0"
                  />
                  <span v-else class="hp-ro">{{ participant.pc!.ac }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import { useDMmode } from '../composables/useDMmode';
import { useAuth } from '../composables/useAuth';
import { useSessionStore } from '../stores/session';
import CombatPanel from '../components/CombatPanel.vue';
import type {
  CreateSessionLogSchema,
  LogType,
  SessionLog,
  PC,
} from '@dnd/shared';

const router = useRouter();
const route = useRoute();
const sessionStore = useSessionStore();
const { isDM, currentUser } = useAuth();

const { isDMmode, toggleDMmode, setDMmode } = useDMmode();
const showDmTools = computed(() => isDM.value && isDMmode.value);

// Local UI state
const quickLogType = ref<LogType | null>(null);
const quickLogContent = ref('');
const quickLogRevealed = ref(true);
const addingLog = ref(false);
const diceNotation = ref('');
const rollingDice = ref(false);
const scenePrompt = ref('');
const generatingScene = ref(false);
const storyText = ref('');
const analyzingStory = ref(false);

const logTypes: { value: LogType; label: string }[] = [
  { value: 'combat', label: '戰鬥' },
  { value: 'dialogue', label: '對話' },
  { value: 'exploration', label: '探索' },
  { value: 'narrative', label: '敘事' },
  { value: 'ruling', label: '判定' },
  { value: 'loot', label: '戰利品' },
  { value: 'clue', label: '線索' },
];

const logTypeLabel = (type: string) => {
  const found = logTypes.find((t) => t.value === type);
  return found?.label || type;
};

const visibleLogs = computed(() => {
  const logs = sessionStore.session?.sessionLogs ?? [];
  if (showDmTools.value) return [...logs].reverse();
  return logs.filter((l) => l.isRevealed).reverse();
});

const isMyPC = (userId?: string | null) =>
  !!userId && userId === currentUser.value?.id;

const canEditPC = (pc?: PC | null) => {
  if (!pc) return false;
  if (showDmTools.value) return true;
  return isMyPC(pc.userId);
};

const handleQuickLog = (type: LogType) => {
  quickLogType.value = type;
  quickLogContent.value = '';
  quickLogRevealed.value = true;
};

const clearQuickLog = () => {
  quickLogType.value = null;
  quickLogContent.value = '';
};

const submitQuickLog = async () => {
  if (!sessionStore.session || !quickLogType.value || !quickLogContent.value.trim()) return;

  addingLog.value = true;
  try {
    const logData: CreateSessionLogSchema = {
      type: quickLogType.value,
      content: quickLogContent.value.trim(),
      isRevealed: quickLogRevealed.value,
    };
    const log = await api.createSessionLog(sessionStore.session.id, logData);
    if (sessionStore.session.sessionLogs) {
      sessionStore.session.sessionLogs.push(log);
    } else {
      sessionStore.session.sessionLogs = [log];
    }
    clearQuickLog();
  } catch (err) {
    sessionStore.error = err instanceof Error ? err.message : '添加記錄失敗';
  } finally {
    addingLog.value = false;
  }
};

const toggleLiveLogReveal = async (log: SessionLog) => {
  if (!sessionStore.session) return;
  try {
    const updated = await api.updateSessionLog(sessionStore.session.id, log.id, {
      isRevealed: !log.isRevealed,
    });
    const logs = sessionStore.session.sessionLogs;
    if (!logs) return;
    const idx = logs.findIndex((l) => l.id === log.id);
    if (idx >= 0) logs[idx] = updated;
  } catch (err) {
    sessionStore.error = err instanceof Error ? err.message : '更新揭露失敗';
  }
};

const quickRoll = (notation: string) => {
  diceNotation.value = notation;
  handleRollDice();
};

const handleRollDice = async () => {
  if (!sessionStore.session || !diceNotation.value.trim()) return;

  rollingDice.value = true;
  try {
    await api.rollDice(sessionStore.session.id, {
      notation: diceNotation.value.trim(),
    });
    diceNotation.value = '';
  } catch (err) {
    sessionStore.error = err instanceof Error ? err.message : '擲骰失敗';
  } finally {
    rollingDice.value = false;
  }
};

const handleGenerateScene = async () => {
  if (!sessionStore.session || !scenePrompt.value.trim()) return;

  generatingScene.value = true;
  try {
    const generation = await api.createGeneration(sessionStore.session.worldId, {
      kind: 'scene',
      sessionId: sessionStore.session.id,
      requestJson: {
        prompt: scenePrompt.value.trim(),
      },
    });
    sessionStore.sceneGenerations.unshift(generation);
    scenePrompt.value = '';
  } catch (err) {
    sessionStore.error = err instanceof Error ? err.message : '生成場景失敗';
  } finally {
    generatingScene.value = false;
  }
};
const handleAnalyzeStory = async () => {
  if (!sessionStore.session || !storyText.value.trim()) return;

  analyzingStory.value = true;
  try {
    await api.analyzeStory(sessionStore.session.worldId, storyText.value.trim());
    storyText.value = '';
    // Success message or toast could be added here
  } catch (err) {
    sessionStore.error = err instanceof Error ? err.message : '分析故事失敗';
  } finally {
    analyzingStory.value = false;
  }
};

const approveStagingEntity = async (id: string) => {
  await sessionStore.approveStagingEntity(id);
};

const rejectStagingEntity = async (id: string) => {
  await sessionStore.rejectStagingEntity(id);
};

const adjustHP = async (pcId: string, delta: number) => {
  if (!sessionStore.session) return;
  
  const participant = sessionStore.participants.find((p) => p.pc?.id === pcId);
  if (!participant?.pc) return;
  
  const newHP = Math.max(0, Math.min(participant.pc.hpMax, participant.pc.hpCurrent + delta));
  await updateHPValue(pcId, newHP);
};

const updateHP = async (pcId: string, event: Event) => {
  const target = event.target as HTMLInputElement;
  const newHP = parseInt(target.value, 10);
  if (isNaN(newHP)) return;
  await updateHPValue(pcId, newHP);
};

const updateHPValue = async (pcId: string, newHP: number) => {
  if (!sessionStore.session) return;
  
  try {
    await api.updatePC(pcId, {
      hpCurrent: newHP,
      sessionId: sessionStore.session.id,
    });
  } catch (err) {
    sessionStore.error = err instanceof Error ? err.message : '更新 HP 失敗';
  }
};

const updateAC = async (pcId: string, event: Event) => {
  const target = event.target as HTMLInputElement;
  const newAC = parseInt(target.value, 10);
  if (isNaN(newAC)) return;
  
  if (!sessionStore.session) return;
  
  try {
    await api.updatePC(pcId, {
      ac: newAC,
      sessionId: sessionStore.session.id,
    });
  } catch (err) {
    sessionStore.error = err instanceof Error ? err.message : '更新 AC 失敗';
  }
};

const getImageUrl = (url: string | null | undefined): string => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
  return `${API_BASE_URL}${url}`;
};

const goBack = () => {
  const id = sessionStore.session!.id;
  const worldId = sessionStore.session!.worldId;
  if (isDM.value) {
    router.push({ name: 'session-detail', params: { id } });
  } else {
    router.push(`/player/worlds/${worldId}`);
  }
};

onMounted(async () => {
  setDMmode(isDM.value);
  const id = route.params.id as string;
  await sessionStore.fetchSession(id);
  sessionStore.connectWebSocket(id);
});

onUnmounted(() => {
  sessionStore.disconnectWebSocket();
});

// Alias for template ease of use
const session = computed(() => sessionStore.session);
const loading = computed(() => sessionStore.loading);
const error = computed(() => sessionStore.error);
const participants = computed(() => sessionStore.participants);
const lastDiceRoll = computed(() => sessionStore.lastDiceRoll);
const latestScene = computed(() => sessionStore.latestScene);
const sceneGenerations = computed(() => sessionStore.sceneGenerations);
const stagingEntities = computed(() => sessionStore.stagingEntities);
const generationStatuses = computed(() => sessionStore.generationStatuses);
</script>

<style scoped>
.session-live {
  max-width: 1400px;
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

.header-actions {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.role-chip {
  background: #27ae60;
  color: white;
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 600;
}

.reveal-check {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0.5rem 0;
  font-size: 0.9rem;
  color: #555;
}

.logs-feed {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-height: 320px;
  overflow-y: auto;
}

.feed-log {
  background: #f8f9fa;
  border-left: 3px solid #3498db;
  padding: 0.75rem;
  border-radius: 4px;
}

.feed-log.hidden {
  border-left-color: #95a5a6;
  opacity: 0.8;
}

.feed-log-meta {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-bottom: 0.35rem;
  font-size: 0.8rem;
}

.feed-type {
  background: #dfe6e9;
  padding: 0.1rem 0.4rem;
  border-radius: 3px;
}

.feed-hidden {
  color: #7f8c8d;
}

.btn-tiny {
  margin-left: auto;
  font-size: 0.75rem;
  padding: 0.15rem 0.45rem;
  border: 1px solid #bdc3c7;
  background: white;
  border-radius: 3px;
  cursor: pointer;
}

.party-member.mine {
  border: 2px solid #27ae60;
}

.mine-badge {
  margin-left: auto;
  background: #27ae60;
  color: white;
  font-size: 0.7rem;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
}

.hp-ro {
  font-weight: 600;
  min-width: 2rem;
  text-align: center;
}

.header h1 {
  font-size: 2rem;
  color: #2c3e50;
  margin: 0;
}

.live-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2rem;
}

.section {
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.section h2 {
  color: #2c3e50;
  font-size: 1.25rem;
  margin-bottom: 1rem;
  margin-top: 0;
}

/* Quick Log Section */
.log-types {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.btn-log-type {
  padding: 0.5rem 1rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: white;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 0.875rem;
}

.btn-log-type:hover {
  background: #f5f5f5;
}

.btn-log-type.active {
  background: #42b983;
  color: white;
  border-color: #42b983;
}

.quick-log-form {
  margin-top: 1rem;
}

.log-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  font-family: inherit;
  resize: vertical;
  margin-bottom: 0.5rem;
}

/* Dice Section */
.dice-input-group {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.dice-input {
  flex: 1;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
}

.quick-dice-buttons {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.btn-quick-dice {
  padding: 0.5rem 1rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: white;
  cursor: pointer;
  font-size: 0.875rem;
  transition: all 0.2s;
}

.btn-quick-dice:hover {
  background: #f5f5f5;
  border-color: #42b983;
}

.last-roll {
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 4px;
  border: 1px solid #eee;
}

.roll-result {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.25rem;
}

.roll-label {
  font-size: 0.875rem;
  color: #666;
}

.roll-total {
  font-size: 1.5rem;
  font-weight: bold;
  color: #2c3e50;
}

.roll-details {
  font-size: 0.75rem;
  color: #999;
}

/* Scene Section */
.scene-form {
  margin-bottom: 1rem;
}

.scene-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  font-family: inherit;
  resize: vertical;
  margin-bottom: 0.5rem;
}

.scene-display {
  margin-top: 1rem;
}

.scene-image {
  width: 100%;
  max-height: 300px;
  object-fit: contain;
  border-radius: 4px;
  border: 1px solid #eee;
}

.scene-prompt {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  color: #666;
  font-style: italic;
}

.scene-loading {
  margin-top: 1rem;
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 4px;
}

.generation-status {
  padding: 0.5rem 0;
  font-size: 0.875rem;
  color: #666;
}

/* Party Section */
.party-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.party-member {
  padding: 1rem;
  background: #f9f9f9;
  border-radius: 4px;
  border: 1px solid #eee;
}

.member-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}

.member-header h3 {
  margin: 0;
  font-size: 1.125rem;
  color: #2c3e50;
}

.member-level {
  font-size: 0.875rem;
  color: #666;
}

.member-stats {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.stat-item label {
  min-width: 40px;
  font-weight: 500;
  color: #2c3e50;
}

.hp-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.btn-hp {
  padding: 0.25rem 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: white;
  cursor: pointer;
  font-size: 0.875rem;
  min-width: 32px;
}

.btn-hp:hover {
  background: #f5f5f5;
}

.hp-input {
  width: 60px;
  padding: 0.25rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  text-align: center;
}

.hp-max {
  font-size: 0.875rem;
  color: #666;
}

.ac-input {
  width: 60px;
  padding: 0.25rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  text-align: center;
}

.empty {
  text-align: center;
  padding: 2rem;
  color: #999;
}

.form-actions {
  display: flex;
  gap: 0.5rem;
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

.btn-dm {
  background: #6c757d;
  color: white;
}

.btn-dm:hover:not(:disabled) {
  background: #5a6268;
}

.btn-dm.active {
  background: #e74c3c;
}

.btn-dm.active:hover:not(:disabled) {
  background: #c0392b;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* AI Building & Staging */
.ai-building-section, .staging-section {
  grid-column: span 2;
  border: 1px solid #e0e0e0;
}

.ai-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.ai-textarea {
  width: 100%;
  padding: 1rem;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 1rem;
  font-family: inherit;
  resize: vertical;
  background: #f8f9fa;
}

.btn-ai {
  background: #6366f1;
  color: white;
  align-self: flex-end;
}

.staging-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.staging-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  background: #fdfdfd;
  border: 1px solid #eee;
  border-radius: 8px;
  transition: transform 0.2s;
}

.staging-item:hover {
  transform: translateX(4px);
}

.staging-info {
  flex: 1;
}

.kind-badge {
  display: inline-block;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-size: 0.7rem;
  text-transform: uppercase;
  font-weight: bold;
  margin-right: 0.5rem;
  background: #eee;
}

.kind-badge[data-kind="npc"] { background: #fee2e2; color: #991b1b; }
.kind-badge[data-kind="item"] { background: #fef3c7; color: #92400e; }
.kind-badge[data-kind="location"] { background: #dcfce7; color: #166534; }
.kind-badge[data-kind="map"] { background: #dbeafe; color: #1e40af; }
.kind-badge[data-kind="monster"] { background: #f3e8ff; color: #6b21a8; }

.staging-desc {
  font-size: 0.85rem;
  color: #666;
  margin: 0.25rem 0 0 0;
}

.staging-actions {
  display: flex;
  gap: 0.5rem;
}

.btn-small {
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
}

.btn-success { background: #10b981; color: white; }
.btn-danger { background: #ef4444; color: white; }

@media (max-width: 1024px) {
  .live-grid {
    grid-template-columns: 1fr;
  }
  .ai-building-section, .staging-section {
    grid-column: span 1;
  }
}
</style>

