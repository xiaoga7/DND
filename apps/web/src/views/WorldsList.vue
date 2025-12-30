<template>
  <div class="worlds-list">
    <div class="header">
      <h1>Worlds</h1>
      <button
        class="btn btn-primary"
        @click="showCreateModal = true"
      >
        Create World
      </button>
    </div>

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
      v-else-if="worlds.length === 0"
      class="empty"
    >
      <p>No worlds yet. Create your first world!</p>
    </div>
    <div
      v-else
      class="worlds-grid"
    >
      <div
        v-for="world in worlds"
        :key="world.id"
        class="world-card"
        @click="goToDetail(world.id)"
      >
        <h3>{{ world.name }}</h3>
        <p
          v-if="world.description"
          class="description"
        >
          {{ world.description }}
        </p>
        <div class="meta">
          <span>{{ formatDate(world.createdAt) }}</span>
          <span v-if="world.sessions">{{ world.sessions.length }} sessions</span>
        </div>
      </div>
    </div>

    <!-- Create Modal -->
    <div
      v-if="showCreateModal"
      class="modal-overlay"
      @click="showCreateModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h2>Create New World</h2>
        <form @submit.prevent="handleCreate">
          <div class="form-group">
            <label for="name">Name *</label>
            <input
              id="name"
              v-model="createForm.name"
              type="text"
              required
              placeholder="Enter world name"
            >
          </div>
          <div class="form-group">
            <label for="description">Description</label>
            <textarea
              id="description"
              v-model="createForm.description"
              placeholder="Enter world description"
              rows="4"
            />
          </div>
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="showCreateModal = false"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="creating"
            >
              {{ creating ? 'Creating...' : 'Create' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../services/api';
import type { World, CreateWorldSchema } from '@dnd/shared';

const router = useRouter();
const worlds = ref<World[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const showCreateModal = ref(false);
const creating = ref(false);

const createForm = ref<CreateWorldSchema>({
  name: '',
  description: '',
});

const fetchWorlds = async () => {
  loading.value = true;
  error.value = null;
  try {
    worlds.value = await api.getWorlds();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to fetch worlds';
  } finally {
    loading.value = false;
  }
};

const handleCreate = async () => {
  if (!createForm.value.name.trim()) return;

  creating.value = true;
  try {
    await api.createWorld(createForm.value);
    showCreateModal.value = false;
    createForm.value = { name: '', description: '' };
    await fetchWorlds();
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to create world';
  } finally {
    creating.value = false;
  }
};

const goToDetail = (id: string) => {
  router.push(`/worlds/${id}`);
};

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString();
};

onMounted(() => {
  fetchWorlds();
});
</script>

<style scoped>
.worlds-list {
  max-width: 1000px;
  margin: 0 auto;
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

.worlds-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
}

.world-card {
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.world-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.world-card h3 {
  margin-bottom: 0.5rem;
  color: #2c3e50;
}

.description {
  color: #666;
  margin-bottom: 1rem;
  line-height: 1.5;
}

.meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.875rem;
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

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background-color: #6c757d;
  color: white;
}

.btn-secondary:hover {
  background-color: #5a6268;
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
  max-width: 500px;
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
</style>


