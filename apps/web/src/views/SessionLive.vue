<template>
  <div class="session-live">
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
      v-else-if="session"
      class="content"
    >
      <div class="header">
        <h1>{{ session.name }}</h1>
        <button
          class="btn btn-secondary"
          @click="goBack"
        >
          ← 返回詳情
        </button>
      </div>

      <div class="live-grid">
        <!-- Quick Log Section -->
        <div class="section quick-log-section">
          <h2>快速記錄</h2>
          <div class="log-types">
            <button
              v-for="type in logTypes"
              :key="type.value"
              class="btn-log-type"
              :class="{ active: quickLogType === type.value }"
              @click="handleQuickLog(type.value)"
            >
              {{ type.label }}
            </button>
          </div>
          <div
            v-if="quickLogType"
            class="quick-log-form"
          >
            <textarea
              v-model="quickLogContent"
              placeholder="輸入記錄內容..."
              rows="4"
              class="log-textarea"
            />
            <div class="form-actions">
              <button
                class="btn btn-secondary"
                @click="clearQuickLog"
              >
                取消
              </button>
              <button
                class="btn btn-primary"
                :disabled="addingLog || !quickLogContent.trim()"
                @click="submitQuickLog"
              >
                {{ addingLog ? '添加中...' : '添加記錄' }}
              </button>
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
            >
            <button
              class="btn btn-primary"
              :disabled="rollingDice || !diceNotation.trim()"
              @click="handleRollDice"
            >
              {{ rollingDice ? '擲骰中...' : '擲骰' }}
            </button>
          </div>
          <div class="quick-dice-buttons">
            <button
              class="btn-quick-dice"
              @click="quickRoll('1d20')"
            >
              d20
            </button>
            <button
              class="btn-quick-dice"
              @click="quickRoll('1d12')"
            >
              d12
            </button>
            <button
              class="btn-quick-dice"
              @click="quickRoll('1d10')"
            >
              d10
            </button>
            <button
              class="btn-quick-dice"
              @click="quickRoll('1d8')"
            >
              d8
            </button>
            <button
              class="btn-quick-dice"
              @click="quickRoll('1d6')"
            >
              d6
            </button>
            <button
              class="btn-quick-dice"
              @click="quickRoll('1d4')"
            >
              d4
            </button>
          </div>
          <div
            v-if="lastDiceRoll"
            class="last-roll"
          >
            <div class="roll-result">
              <span class="roll-label">{{ lastDiceRoll.label || lastDiceRoll.notation }}</span>
              <span class="roll-total">{{ lastDiceRoll.total }}</span>
            </div>
            <div
              v-if="lastDiceRoll.individualRolls.length > 1"
              class="roll-details"
            >
              ({{ lastDiceRoll.individualRolls.join(', ') }})
            </div>
          </div>
        </div>

        <!-- Scene Section -->
        <div class="section scene-section">
          <h2>場景</h2>
          <div class="scene-form">
            <textarea
              v-model="scenePrompt"
              placeholder="描述場景，例如：一個陰暗的地牢，牆上掛著火把..."
              rows="3"
              class="scene-textarea"
            />
            <button
              class="btn btn-primary"
              :disabled="generatingScene || !scenePrompt.trim()"
              @click="handleGenerateScene"
            >
              {{ generatingScene ? '生成中...' : '生成場景' }}
            </button>
          </div>
          <div
            v-if="latestScene"
            class="scene-display"
          >
            <img
              :src="getImageUrl(latestScene.imageUrl)"
              :alt="latestScene.prompt || '場景圖'"
              class="scene-image"
            >
            <p
              v-if="latestScene.prompt"
              class="scene-prompt"
            >
              {{ latestScene.prompt }}
            </p>
          </div>
          <div
            v-else-if="sceneGenerations.length > 0"
            class="scene-loading"
          >
            <div
              v-for="gen in sceneGenerations"
              :key="gen.id"
              class="generation-status"
            >
              <span v-if="gen.status === 'queued'">⏳ 排隊中...</span>
              <span v-else-if="gen.status === 'running'">🎨 生成中...</span>
              <span
                v-else-if="gen.status === 'failed'"
                class="error"
              >❌ 生成失敗: {{ gen.error }}</span>
            </div>
          </div>
        </div>

        <!-- Party Section -->
        <div class="section party-section">
          <h2>隊伍</h2>
          <div
            v-if="!participants || participants.length === 0"
            class="empty"
          >
            <p>還沒有參與者</p>
          </div>
          <div
            v-else
            class="party-list"
          >
            <div
              v-for="participant in participants"
              :key="participant.id"
              class="party-member"
            >
              <div class="member-header">
                <h3>{{ participant.pc?.name || 'Unknown' }}</h3>
                <span class="member-level">Lv.{{ participant.pc?.level || 1 }}</span>
              </div>
              <div class="member-stats">
                <div class="stat-item">
                  <label>HP</label>
                  <div class="hp-controls">
                    <button
                      class="btn-hp"
                      @click="adjustHP(participant.pc!.id, -1)"
                    >
                      -1
                    </button>
                    <input
                      :value="participant.pc!.hpCurrent"
                      type="number"
                      class="hp-input"
                      min="0"
                      :max="participant.pc!.hpMax"
                      @change="updateHP(participant.pc!.id, $event)"
                    >
                    <span class="hp-max">/ {{ participant.pc!.hpMax }}</span>
                    <button
                      class="btn-hp"
                      @click="adjustHP(participant.pc!.id, 1)"
                    >
                      +1
                    </button>
                  </div>
                </div>
                <div class="stat-item">
                  <label>AC</label>
                  <input
                    :value="participant.pc!.ac"
                    type="number"
                    class="ac-input"
                    min="0"
                    @change="updateAC(participant.pc!.id, $event)"
                  >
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
import { ref, onMounted, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import type {
  Session,
  SessionParticipant,
  PC,
  CreateSessionLogSchema,
  LogType,
  DiceRoll,
  Generation,
  SceneShot,
} from '@dnd/shared';

const router = useRouter();
const route = useRoute();

const session = ref<Session | null>(null);
const participants = ref<SessionParticipant[]>([]);
const sceneShots = ref<SceneShot[]>([]);
const sceneGenerations = ref<Generation[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

// Quick Log
const quickLogType = ref<LogType | null>(null);
const quickLogContent = ref('');
const addingLog = ref(false);

// Dice
const diceNotation = ref('');
const rollingDice = ref(false);
const lastDiceRoll = ref<DiceRoll | null>(null);

// Scene
const scenePrompt = ref('');
const generatingScene = ref(false);

const logTypes: { value: LogType; label: string }[] = [
  { value: 'combat', label: '戰鬥' },
  { value: 'dialogue', label: '對話' },
  { value: 'exploration', label: '探索' },
  { value: 'narrative', label: '敘事' },
  { value: 'ruling', label: '判定' },
  { value: 'loot', label: '戰利品' },
  { value: 'clue', label: '線索' },
];

const latestScene = computed(() => {
  return sceneShots.value.length > 0 ? sceneShots.value[0] : null;
});

const fetchSession = async () => {
  const id = route.params.id as string;
  loading.value = true;
  error.value = null;
  try {
    session.value = await api.getSession(id);
    await Promise.all([fetchParticipants(), fetchSceneShots(), fetchSceneGenerations()]);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入會話失敗';
  } finally {
    loading.value = false;
  }
};

const fetchParticipants = async () => {
  if (!session.value) return;
  try {
    // Get participants from session object
    if (session.value.participants) {
      participants.value = session.value.participants;
    } else {
      participants.value = [];
    }
  } catch (err) {
    console.error('Failed to fetch participants:', err);
  }
};

const fetchSceneShots = async () => {
  if (!session.value) return;
  try {
    // Fetch scene shots from completed scene generations
    const allGenerations = await api.getWorldGenerations(session.value.worldId);
    const sceneGens = allGenerations
      .filter((g) => g.kind === 'scene' && g.sessionId === session.value!.id && g.status === 'succeeded')
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    
    if (sceneGens.length > 0) {
      const latestGen = sceneGens[0];
      if (latestGen.resultJson?.imageUrl) {
        sceneShots.value = [
          {
            id: latestGen.id,
            sessionId: session.value.id,
            imageUrl: latestGen.resultJson.imageUrl as string,
            prompt: latestGen.requestJson.prompt as string || null,
            createdAt: latestGen.updatedAt,
          },
        ];
      }
    } else {
      sceneShots.value = [];
    }
  } catch (err) {
    console.error('Failed to fetch scene shots:', err);
  }
};

const fetchSceneGenerations = async () => {
  if (!session.value) return;
  try {
    const allGenerations = await api.getWorldGenerations(session.value.worldId);
    sceneGenerations.value = allGenerations
      .filter((g) => g.kind === 'scene' && g.sessionId === session.value!.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    // Check for completed generations and fetch scene shots
    const completedGenerations = sceneGenerations.value.filter(
      (g) => g.status === 'succeeded' && g.resultJson?.imageUrl
    );
    if (completedGenerations.length > 0) {
      // Fetch scene shots - we'll need to add this API endpoint
      // For now, we'll construct from generation result
      const latestGen = completedGenerations[0];
      if (latestGen.resultJson?.imageUrl) {
        sceneShots.value = [
          {
            id: latestGen.id,
            sessionId: session.value.id,
            imageUrl: latestGen.resultJson.imageUrl as string,
            prompt: latestGen.requestJson.prompt as string || null,
            createdAt: latestGen.updatedAt,
          },
        ];
      }
    }
  } catch (err) {
    console.error('Failed to fetch scene generations:', err);
  }
};

const handleQuickLog = (type: LogType) => {
  quickLogType.value = type;
  quickLogContent.value = '';
};

const clearQuickLog = () => {
  quickLogType.value = null;
  quickLogContent.value = '';
};

const submitQuickLog = async () => {
  if (!session.value || !quickLogType.value || !quickLogContent.value.trim()) return;

  addingLog.value = true;
  try {
    const logData: CreateSessionLogSchema = {
      type: quickLogType.value,
      content: quickLogContent.value.trim(),
    };
    await api.createSessionLog(session.value.id, logData);
    clearQuickLog();
    // Optionally refresh session to show new log
  } catch (err) {
    error.value = err instanceof Error ? err.message : '添加記錄失敗';
  } finally {
    addingLog.value = false;
  }
};

const quickRoll = (notation: string) => {
  diceNotation.value = notation;
  handleRollDice();
};

const handleRollDice = async () => {
  if (!session.value || !diceNotation.value.trim()) return;

  rollingDice.value = true;
  try {
    const roll = await api.rollDice(session.value.id, {
      notation: diceNotation.value.trim(),
    });
    lastDiceRoll.value = roll;
    diceNotation.value = '';
  } catch (err) {
    error.value = err instanceof Error ? err.message : '擲骰失敗';
  } finally {
    rollingDice.value = false;
  }
};

const handleGenerateScene = async () => {
  if (!session.value || !scenePrompt.value.trim()) return;

  generatingScene.value = true;
  try {
    const generation = await api.createGeneration(session.value.worldId, {
      kind: 'scene',
      sessionId: session.value.id,
      requestJson: {
        prompt: scenePrompt.value.trim(),
      },
    });
    sceneGenerations.value.unshift(generation);
    scenePrompt.value = '';
    
    // Poll for completion
    pollGenerationStatus(generation.id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '生成場景失敗';
  } finally {
    generatingScene.value = false;
  }
};

const pollGenerationStatus = async (generationId: string) => {
  const maxAttempts = 60; // 5 minutes max
  let attempts = 0;
  
  const poll = async () => {
    if (attempts >= maxAttempts) return;
    
    try {
      const gen = await api.getGeneration(generationId);
      const index = sceneGenerations.value.findIndex((g) => g.id === generationId);
      if (index !== -1) {
        sceneGenerations.value[index] = gen;
      }
      
      if (gen.status === 'succeeded' && gen.resultJson?.imageUrl) {
        // Refresh scene shots
        await fetchSceneShots();
        // Also refresh from generations
        await fetchSceneGenerations();
      } else if (gen.status === 'failed') {
        return; // Stop polling on failure
      } else {
        // Continue polling
        attempts++;
        setTimeout(poll, 5000); // Poll every 5 seconds
      }
    } catch (err) {
      console.error('Failed to poll generation status:', err);
    }
  };
  
  poll();
};

const adjustHP = async (pcId: string, delta: number) => {
  if (!session.value) return;
  
  const participant = participants.value.find((p) => p.pc?.id === pcId);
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
  if (!session.value) return;
  
  try {
    const participant = participants.value.find((p) => p.pc?.id === pcId);
    if (!participant?.pc) return;
    
    await api.updatePC(pcId, {
      hpCurrent: newHP,
      sessionId: session.value.id,
    });
    
    // Refresh participants by refreshing session
    await fetchSession();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新 HP 失敗';
  }
};

const updateAC = async (pcId: string, event: Event) => {
  const target = event.target as HTMLInputElement;
  const newAC = parseInt(target.value, 10);
  if (isNaN(newAC)) return;
  
  if (!session.value) return;
  
  try {
    await api.updatePC(pcId, {
      ac: newAC,
      sessionId: session.value.id,
    });
    
    // Refresh participants by refreshing session
    await fetchSession();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '更新 AC 失敗';
  }
};

const getImageUrl = (url: string | null | undefined): string => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
  return `${API_BASE_URL}${url}`;
};

const goBack = () => {
  router.push({ name: 'session-detail', params: { id: session.value!.id } });
};

onMounted(() => {
  fetchSession();
});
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

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>

