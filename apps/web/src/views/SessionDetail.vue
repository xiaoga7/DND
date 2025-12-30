<template>
  <div class="session-detail">
    <div
      v-if="loading"
      class="loading"
    >
      Loading...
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
        <button
          class="btn btn-secondary"
          @click="goBack"
        >
          ← Back
        </button>
        <div class="actions">
          <button
            class="btn btn-primary"
            @click="showEditModal = true"
          >
            Edit
          </button>
          <button
            class="btn btn-danger"
            :disabled="deleting"
            @click="handleDelete"
          >
            {{ deleting ? 'Deleting...' : 'Delete' }}
          </button>
        </div>
      </div>

      <div class="session-info">
        <h1>{{ session.title }}</h1>
        <p
          v-if="session.description"
          class="description"
        >
          {{ session.description }}
        </p>
        <div class="meta">
          <div
            v-if="session.sessionDate"
            class="meta-item"
          >
            <strong>Session Date:</strong> {{ formatDate(session.sessionDate) }}
          </div>
          <div class="meta-item">
            <strong>Created:</strong> {{ formatDate(session.createdAt) }}
          </div>
          <div
            v-if="session.sessionLogs"
            class="meta-item"
          >
            <strong>Logs:</strong> {{ session.sessionLogs.length }}
          </div>
        </div>
      </div>

      <!-- Participants Section -->
      <div class="participants-section">
        <div class="section-header">
          <h2>參與角色</h2>
          <button
            class="btn btn-primary"
            @click="showAddParticipantModal = true"
          >
            + 添加角色
          </button>
        </div>

        <div
          v-if="participantsLoading"
          class="loading"
        >
          載入中...
        </div>
        <div
          v-else-if="participantsError"
          class="error"
        >
          {{ participantsError }}
        </div>
        <div
          v-else-if="!session.participants || session.participants.length === 0"
          class="empty"
        >
          <p>還沒有參與角色。添加角色到這個會話中！</p>
        </div>
        <div
          v-else
          class="participants-list"
        >
          <div
            v-for="participant in session.participants"
            :key="participant.id"
            class="participant-card"
          >
            <div class="participant-info">
              <h4
                class="participant-name"
                @click="goToPC(participant.pcId)"
              >
                {{ participant.pc?.name || 'Unknown' }}
              </h4>
              <div
                v-if="participant.pc"
                class="participant-details"
              >
                <span v-if="participant.pc.race">{{ participant.pc.race }}</span>
                <span v-if="participant.pc.class">{{ participant.pc.class }}</span>
                <span>等級 {{ participant.pc.level }}</span>
                <span class="hp-info">HP: {{ participant.pc.hpCurrent }}/{{ participant.pc.hpMax }}</span>
              </div>
            </div>
            <button
              class="btn-remove"
              :disabled="removingParticipant === participant.pcId"
              @click="handleRemoveParticipant(participant.pcId)"
            >
              {{ removingParticipant === participant.pcId ? '移除中...' : '移除' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Dice Panel -->
      <div class="dice-section">
        <div class="section-header">
          <h2>骰子面板</h2>
        </div>
        
        <div class="dice-input-group">
          <textarea
            v-model="diceNotation"
            placeholder="例如: 1d20+5&#10;2d6&#10;1d20+3 adv&#10;（每行一個骰子，或用逗號分隔）"
            class="dice-input-textarea"
            rows="3"
            @keydown.ctrl.enter="handleRollDice"
            @keydown.meta.enter="handleRollDice"
          />
          <input
            v-model="diceLabel"
            type="text"
            placeholder="標籤（選填，適用於所有骰子）"
            class="dice-label-input"
            @keyup.enter="handleRollDice"
          >
          <button
            class="btn btn-primary"
            :disabled="rollingDice"
            @click="handleRollDice"
          >
            {{ rollingDice ? '擲骰中...' : '擲骰' }}
          </button>
        </div>
        <p class="dice-hint">
          提示：可以一次輸入多個骰子，每行一個或用逗號分隔。按 Ctrl+Enter 或點擊按鈕擲骰。
        </p>

        <div class="dice-shortcuts">
          <button
            class="dice-shortcut-btn"
            @click="quickRoll('1d20')"
          >
            d20
          </button>
          <button
            class="dice-shortcut-btn"
            @click="quickRoll('1d12')"
          >
            d12
          </button>
          <button
            class="dice-shortcut-btn"
            @click="quickRoll('1d10')"
          >
            d10
          </button>
          <button
            class="dice-shortcut-btn"
            @click="quickRoll('1d8')"
          >
            d8
          </button>
          <button
            class="dice-shortcut-btn"
            @click="quickRoll('1d6')"
          >
            d6
          </button>
          <button
            class="dice-shortcut-btn"
            @click="quickRoll('1d4')"
          >
            d4
          </button>
          <button
            class="dice-shortcut-btn"
            @click="quickRoll('1d20 adv')"
          >
            優勢
          </button>
          <button
            class="dice-shortcut-btn"
            @click="quickRoll('1d20 dis')"
          >
            劣勢
          </button>
        </div>

        <div
          v-if="diceRollsLoading"
          class="loading"
        >
          載入中...
        </div>
        <div
          v-else-if="diceRollsError"
          class="error"
        >
          {{ diceRollsError }}
        </div>
        <div
          v-else-if="diceRolls.length === 0"
          class="empty"
        >
          <p>還沒有擲骰記錄</p>
        </div>
        <div
          v-else
          class="dice-rolls-list"
        >
          <div
            v-for="roll in diceRolls"
            :key="roll.id"
            class="dice-roll-item"
          >
            <div class="dice-roll-header">
              <span class="dice-notation">{{ roll.notation }}</span>
              <span
                v-if="roll.label"
                class="dice-label"
              >{{ roll.label }}</span>
              <span class="dice-total">{{ roll.total }}</span>
            </div>
            <div class="dice-roll-details">
              <span class="dice-individual">
                [{{ roll.individualRolls.join(', ') }}]
              </span>
              <span class="dice-time">{{ formatDate(roll.createdAt) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Logs Section -->
      <div class="logs-section">
        <div class="logs-header">
          <h2>Session Logs</h2>
          <button
            class="btn btn-primary"
            @click="showCreateLogModal = true"
          >
            + Add Log
          </button>
        </div>

        <div
          v-if="logsLoading"
          class="loading"
        >
          Loading logs...
        </div>
        <div
          v-else-if="logsError"
          class="error"
        >
          {{ logsError }}
        </div>
        <div
          v-else-if="!logs || logs.length === 0"
          class="empty"
        >
          <p>No logs yet. Add your first log entry!</p>
        </div>
        <div
          v-else
          class="logs-timeline"
        >
          <div
            v-for="log in sortedLogs"
            :key="log.id"
            class="log-item"
            :class="{ pinned: log.pinned }"
          >
            <div class="log-header">
              <span
                class="log-type"
                :class="`type-${log.type}`"
              >{{ log.type }}</span>
              <span class="log-date">{{ formatDate(log.createdAt) }}</span>
              <span
                v-if="log.pinned"
                class="pinned-badge"
              >📌 Pinned</span>
            </div>
            <div class="log-content">
              {{ log.content }}
            </div>
          </div>
        </div>
      </div>

      <!-- Add Participant Modal -->
      <div
        v-if="showAddParticipantModal"
        class="modal-overlay"
        @click="showAddParticipantModal = false"
      >
        <div
          class="modal"
          @click.stop
        >
          <h2>添加參與角色</h2>
          <form @submit.prevent="handleAddParticipant">
            <div class="form-group">
              <label for="pc-select">選擇角色 *</label>
              <select
                id="pc-select"
                v-model="selectedPCId"
                required
                :disabled="availablePCs.length === 0"
              >
                <option value="">
                  選擇角色
                </option>
                <option
                  v-for="pc in availablePCs"
                  :key="pc.id"
                  :value="pc.id"
                >
                  {{ pc.name }} ({{ pc.race || '未知' }} {{ pc.class || '未知' }})
                </option>
              </select>
              <p
                v-if="availablePCs.length === 0"
                class="form-hint"
              >
                所有角色都已參與此會話
              </p>
            </div>
            <div class="form-actions">
              <button
                type="button"
                class="btn btn-secondary"
                @click="showAddParticipantModal = false"
              >
                取消
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="addingParticipant || !selectedPCId"
              >
                {{ addingParticipant ? '添加中...' : '添加' }}
              </button>
            </div>
          </form>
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
          <h2>Edit Session</h2>
          <form @submit.prevent="handleUpdate">
            <div class="form-group">
              <label for="edit-title">Title *</label>
              <input
                id="edit-title"
                v-model="editForm.title"
                type="text"
                required
                placeholder="Enter session title"
              >
            </div>
            <div class="form-group">
              <label for="edit-description">Description</label>
              <textarea
                id="edit-description"
                v-model="editForm.description"
                placeholder="Enter session description"
                rows="4"
              />
            </div>
            <div class="form-group">
              <label for="edit-date">Session Date</label>
              <input
                id="edit-date"
                v-model="editForm.sessionDate"
                type="datetime-local"
              >
            </div>
            <div class="form-actions">
              <button
                type="button"
                class="btn btn-secondary"
                @click="showEditModal = false"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="updating"
              >
                {{ updating ? 'Updating...' : 'Update' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Create Log Modal -->
      <div
        v-if="showCreateLogModal"
        class="modal-overlay"
        @click="showCreateLogModal = false"
      >
        <div
          class="modal"
          @click.stop
        >
          <h2>Add Log Entry</h2>
          <form @submit.prevent="handleCreateLog">
            <div class="form-group">
              <label for="log-type">Type *</label>
              <select
                id="log-type"
                v-model="createLogForm.type"
                required
              >
                <option value="narrative">
                  Narrative
                </option>
                <option value="combat">
                  Combat
                </option>
                <option value="exploration">
                  Exploration
                </option>
                <option value="dialogue">
                  Dialogue
                </option>
                <option value="ruling">
                  Ruling
                </option>
                <option value="loot">
                  Loot
                </option>
                <option value="clue">
                  Clue
                </option>
              </select>
            </div>
            <div class="form-group">
              <label for="log-content">Content *</label>
              <textarea
                id="log-content"
                v-model="createLogForm.content"
                required
                placeholder="Enter log content (Markdown supported)"
                rows="6"
              />
            </div>
            <div class="form-group">
              <label>
                <input
                  v-model="createLogForm.pinned"
                  type="checkbox"
                >
                Pin this log
              </label>
            </div>
            <div class="form-actions">
              <button
                type="button"
                class="btn btn-secondary"
                @click="showCreateLogModal = false"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                :disabled="creatingLog"
              >
                {{ creatingLog ? 'Adding...' : 'Add Log' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import type {
  Session,
  UpdateSessionSchema,
  SessionLog,
  CreateSessionLogSchema,
  SessionParticipant,
  PC,
} from '@dnd/shared';

const router = useRouter();
const route = useRoute();
const session = ref<Session | null>(null);
const logs = ref<SessionLog[]>([]);
const diceRolls = ref<DiceRoll[]>([]);
const availablePCs = ref<PC[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const logsLoading = ref(false);
const logsError = ref<string | null>(null);
const diceRollsLoading = ref(false);
const diceRollsError = ref<string | null>(null);
const participantsLoading = ref(false);
const participantsError = ref<string | null>(null);
const showEditModal = ref(false);
const showCreateLogModal = ref(false);
const showAddParticipantModal = ref(false);
const updating = ref(false);
const deleting = ref(false);
const creatingLog = ref(false);
const addingParticipant = ref(false);
const removingParticipant = ref<string | null>(null);
const selectedPCId = ref('');
const diceNotation = ref('');
const diceLabel = ref('');
const rollingDice = ref(false);

const editForm = ref<UpdateSessionSchema>({
  title: '',
  description: '',
  sessionDate: '',
});

const createLogForm = ref<CreateSessionLogSchema>({
  content: '',
  type: 'narrative',
  pinned: false,
});

const sortedLogs = computed(() => {
  if (!logs.value) return [];
  return [...logs.value].sort((a, b) => {
    // Pinned logs first
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    // Then by creation time (ascending)
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
});

const fetchSession = async () => {
  const id = route.params.id as string;
  loading.value = true;
  error.value = null;
  try {
    session.value = await api.getSession(id);
    editForm.value = {
      title: session.value.title,
      description: session.value.description || '',
      sessionDate: session.value.sessionDate
        ? new Date(session.value.sessionDate).toISOString().slice(0, 16)
        : '',
    };
    await Promise.all([fetchLogs(), fetchAvailablePCs(), fetchDiceRolls()]);
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to fetch session';
  } finally {
    loading.value = false;
  }
};

const fetchAvailablePCs = async () => {
  if (!session.value) return;
  participantsLoading.value = true;
  participantsError.value = null;
  try {
    const worldId = session.value.worldId;
    const allPCs = await api.getWorldPCs(worldId);
    // Filter out PCs that are already participants
    const participantPCIds = new Set(
      (session.value.participants || []).map((p: SessionParticipant) => p.pcId)
    );
    availablePCs.value = allPCs.filter((pc) => !participantPCIds.has(pc.id));
  } catch (err) {
    participantsError.value = err instanceof Error ? err.message : 'Failed to fetch PCs';
  } finally {
    participantsLoading.value = false;
  }
};

const fetchLogs = async () => {
  if (!session.value) return;
  logsLoading.value = true;
  logsError.value = null;
  try {
    logs.value = await api.getSessionLogs(session.value.id);
  } catch (err) {
    logsError.value = err instanceof Error ? err.message : 'Failed to fetch logs';
  } finally {
    logsLoading.value = false;
  }
};

const handleUpdate = async () => {
  if (!session.value || !editForm.value.title?.trim()) return;

  updating.value = true;
  try {
    session.value = await api.updateSession(session.value.id, editForm.value);
    showEditModal.value = false;
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to update session';
  } finally {
    updating.value = false;
  }
};

const handleDelete = async () => {
  if (!session.value) return;

  if (!confirm(`Are you sure you want to delete "${session.value.title}"?`)) {
    return;
  }

  deleting.value = true;
  try {
    await api.deleteSession(session.value.id);
    if (session.value.worldId) {
      router.push(`/worlds/${session.value.worldId}`);
    } else {
      router.push('/worlds');
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to delete session';
    deleting.value = false;
  }
};

const handleCreateLog = async () => {
  if (!session.value || !createLogForm.value.content.trim()) return;

  creatingLog.value = true;
  try {
    const log = await api.createSessionLog(session.value.id, createLogForm.value);
    logs.value.push(log);
    showCreateLogModal.value = false;
    createLogForm.value = { content: '', type: 'narrative', pinned: false };
  } catch (err) {
    logsError.value = err instanceof Error ? err.message : 'Failed to create log';
  } finally {
    creatingLog.value = false;
  }
};

const handleAddParticipant = async () => {
  if (!session.value || !selectedPCId.value) return;

  addingParticipant.value = true;
  try {
    const participant = await api.addParticipant(session.value.id, {
      pcId: selectedPCId.value,
    });
    if (session.value.participants) {
      session.value.participants.push(participant);
    } else {
      session.value.participants = [participant];
    }
    showAddParticipantModal.value = false;
    selectedPCId.value = '';
    await fetchAvailablePCs();
  } catch (err) {
    participantsError.value = err instanceof Error ? err.message : 'Failed to add participant';
  } finally {
    addingParticipant.value = false;
  }
};

const handleRemoveParticipant = async (pcId: string) => {
  if (!session.value) return;

  removingParticipant.value = pcId;
  try {
    await api.removeParticipant(session.value.id, pcId);
    if (session.value.participants) {
      session.value.participants = session.value.participants.filter(
        (p: SessionParticipant) => p.pcId !== pcId
      );
    }
    await fetchAvailablePCs();
  } catch (err) {
    participantsError.value = err instanceof Error ? err.message : 'Failed to remove participant';
  } finally {
    removingParticipant.value = null;
  }
};

const goToPC = (pcId: string) => {
  // Pass sessionId as query parameter for change log tracking
  router.push({
    path: `/pcs/${pcId}`,
    query: { sessionId: session.value?.id },
  });
};

const fetchDiceRolls = async () => {
  if (!session.value) return;
  diceRollsLoading.value = true;
  diceRollsError.value = null;
  try {
    diceRolls.value = await api.getDiceRolls(session.value.id);
  } catch (err) {
    diceRollsError.value = err instanceof Error ? err.message : 'Failed to fetch dice rolls';
  } finally {
    diceRollsLoading.value = false;
  }
};

const handleRollDice = async () => {
  if (!session.value || !diceNotation.value.trim()) return;

  rollingDice.value = true;
  try {
    // Parse multiple dice notations (comma or newline separated)
    const notations = diceNotation.value
      .split(/[,\n]/)
      .map((n) => n.trim())
      .filter((n) => n.length > 0);

    if (notations.length === 0) {
      diceRollsError.value = '請輸入至少一個骰子表達式';
      rollingDice.value = false;
      return;
    }

    // Roll all dice
    const label = diceLabel.value.trim() || null;
    const rollPromises = notations.map((notation) =>
      api.rollDice(session.value!.id, {
        notation,
        ...(label && { label: notations.length > 1 ? `${label} (${notation})` : label }),
      })
    );

    const results = await Promise.all(rollPromises);
    
    // Add all results to the beginning of the list
    diceRolls.value.unshift(...results.reverse()); // Reverse to maintain order
    
    // Clear inputs
    diceNotation.value = '';
    diceLabel.value = '';
  } catch (err) {
    diceRollsError.value = err instanceof Error ? err.message : 'Failed to roll dice';
  } finally {
    rollingDice.value = false;
  }
};

const quickRoll = (notation: string) => {
  diceNotation.value = notation;
  handleRollDice();
};

const quickRollMultiple = (notations: string[]) => {
  diceNotation.value = notations.join('\n');
  handleRollDice();
};

const goBack = () => {
  if (session.value?.worldId) {
    router.push(`/worlds/${session.value.worldId}`);
  } else {
    router.push('/worlds');
  }
};

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleString();
};

onMounted(() => {
  fetchSession();
});
</script>

<style scoped>
.session-detail {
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

.actions {
  display: flex;
  gap: 1rem;
}

.session-info {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  margin-bottom: 2rem;
}

.session-info h1 {
  font-size: 2.5rem;
  color: #2c3e50;
  margin-bottom: 1rem;
}

.description {
  font-size: 1.125rem;
  color: #666;
  line-height: 1.6;
  margin-bottom: 2rem;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid #eee;
}

.meta-item {
  color: #666;
}

.meta-item strong {
  color: #2c3e50;
  margin-right: 0.5rem;
}

.logs-section {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.logs-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.logs-header h2 {
  color: #2c3e50;
  font-size: 1.5rem;
}

.logs-timeline {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.log-item {
  padding: 1.5rem;
  border-left: 4px solid #ddd;
  border-radius: 4px;
  background: #f9f9f9;
  transition: all 0.2s;
}

.log-item.pinned {
  border-left-color: #f39c12;
  background: #fffbf0;
}

.log-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 0.5rem;
  flex-wrap: wrap;
}

.log-type {
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  background: #e0e0e0;
  color: #666;
}

.log-type.type-narrative {
  background: #e3f2fd;
  color: #1976d2;
}

.log-type.type-combat {
  background: #ffebee;
  color: #c62828;
}

.log-type.type-exploration {
  background: #e8f5e9;
  color: #2e7d32;
}

.log-type.type-dialogue {
  background: #fff3e0;
  color: #ef6c00;
}

.log-type.type-ruling {
  background: #f3e5f5;
  color: #7b1fa2;
}

.log-type.type-loot {
  background: #fff9c4;
  color: #f57f17;
}

.log-type.type-clue {
  background: #e0f2f1;
  color: #00695c;
}

.log-date {
  font-size: 0.875rem;
  color: #999;
}

.pinned-badge {
  font-size: 0.875rem;
  color: #f39c12;
  font-weight: 600;
}

.log-content {
  color: #333;
  line-height: 1.6;
  white-space: pre-wrap;
}

.empty {
  text-align: center;
  padding: 2rem;
  color: #999;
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

.btn-danger {
  background-color: #e74c3c;
  color: white;
}

.btn-danger:hover:not(:disabled) {
  background-color: #c0392b;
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
}

.form-group input[type="checkbox"] {
  width: auto;
  margin-right: 0.5rem;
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

.form-hint {
  font-size: 0.875rem;
  color: #999;
  margin-top: 0.5rem;
}

.participants-section {
  margin-bottom: 2rem;
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
}

.section-header h2 {
  color: #2c3e50;
  font-size: 1.5rem;
}

.participants-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.participant-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border: 1px solid #eee;
  border-radius: 8px;
  background: #f9f9f9;
  transition: all 0.2s;
}

.participant-card:hover {
  border-color: #42b983;
  background: #f0f9f5;
}

.participant-info {
  flex: 1;
}

.participant-name {
  font-size: 1.125rem;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 0.5rem;
  cursor: pointer;
  transition: color 0.2s;
}

.participant-name:hover {
  color: #42b983;
}

.participant-details {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  font-size: 0.875rem;
  color: #666;
}

.participant-details span {
  padding: 0.25rem 0.5rem;
  background: #e0e0e0;
  border-radius: 4px;
}

.participant-details .hp-info {
  background: #ffebee;
  color: #c62828;
  font-weight: 600;
}

.btn-remove {
  padding: 0.5rem 1rem;
  border: 1px solid #e74c3c;
  border-radius: 4px;
  background: white;
  color: #e74c3c;
  cursor: pointer;
  font-size: 0.875rem;
  transition: all 0.2s;
}

.btn-remove:hover:not(:disabled) {
  background: #e74c3c;
  color: white;
}

.btn-remove:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dice-section {
  margin-bottom: 2rem;
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.dice-input-group {
  display: flex;
  gap: 1rem;
  margin-bottom: 0.5rem;
  align-items: flex-start;
}

.dice-input-textarea {
  flex: 1;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  font-family: 'Courier New', monospace;
  resize: vertical;
  min-height: 60px;
}

.dice-hint {
  font-size: 0.875rem;
  color: #666;
  margin-top: 0.5rem;
  margin-bottom: 0;
}

.dice-label-input {
  flex: 0 0 200px;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
}

.dice-shortcuts {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

.dice-shortcut-btn {
  padding: 0.5rem 1rem;
  border: 1px solid #42b983;
  border-radius: 4px;
  background: white;
  color: #42b983;
  cursor: pointer;
  font-size: 0.875rem;
  transition: all 0.2s;
}

.dice-shortcut-btn:hover {
  background: #42b983;
  color: white;
}

.dice-rolls-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.dice-roll-item {
  padding: 1rem;
  border: 1px solid #eee;
  border-radius: 8px;
  background: #f9f9f9;
}

.dice-roll-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}

.dice-notation {
  font-weight: 600;
  color: #2c3e50;
  font-family: 'Courier New', monospace;
}

.dice-label {
  font-size: 0.875rem;
  color: #666;
  font-style: italic;
}

.dice-total {
  margin-left: auto;
  font-size: 1.5rem;
  font-weight: 700;
  color: #42b983;
}

.dice-roll-details {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.875rem;
  color: #999;
}

.dice-individual {
  font-family: 'Courier New', monospace;
  color: #666;
}

.dice-time {
  color: #999;
}
</style>

