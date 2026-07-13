<template>
  <div class="player-dashboard">
    <div class="dashboard-header">
      <h1>🎲 冒險者面板</h1>
      <p class="subtitle">歡迎回來，{{ currentUser?.username || '冒險者' }}</p>
    </div>

    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="dashboard-grid">
      <!-- Worlds List -->
      <div class="dashboard-section">
        <h2>🌍 可用世界</h2>
        <div v-if="worlds.length === 0" class="empty-state">
          <p>目前沒有可用的世界</p>
        </div>
        <div v-else class="world-cards">
          <div
            v-for="world in worlds"
            :key="world.id"
            class="world-card"
            @click="goToWorld(world.id)"
          >
            <h3>{{ world.name }}</h3>
            <p v-if="world.description" class="world-desc">{{ truncate(world.description, 120) }}</p>
            <div class="world-meta">
              <span>📅 {{ formatDate(world.createdAt) }}</span>
              <span>📜 {{ world.sessions?.length || 0 }} 場次</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../services/api';
import { useAuth } from '../composables/useAuth';
import type { World } from '@dnd/shared';

const router = useRouter();
const { currentUser } = useAuth();

const loading = ref(true);
const error = ref<string | null>(null);
const worlds = ref<World[]>([]);

const fetchData = async () => {
  loading.value = true;
  try {
    worlds.value = await api.getWorlds();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入失敗';
  } finally {
    loading.value = false;
  }
};

const goToWorld = (id: string) => {
  router.push(`/player/worlds/${id}`);
};

const truncate = (text: string, max: number) =>
  text.length <= max ? text : text.substring(0, max) + '...';

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('zh-TW');

onMounted(fetchData);
</script>

<style scoped>
.player-dashboard {
  max-width: 1100px;
  margin: 0 auto;
  padding: 2rem;
}

.dashboard-header {
  margin-bottom: 2.5rem;
}

.dashboard-header h1 {
  font-size: 2rem;
  color: #2c3e50;
  margin-bottom: 0.25rem;
}

.subtitle {
  color: #888;
  font-size: 1rem;
}

.loading, .error {
  text-align: center;
  padding: 3rem;
  color: #666;
}

.error { color: #e74c3c; }

.dashboard-section {
  margin-bottom: 2rem;
}

.dashboard-section h2 {
  font-size: 1.35rem;
  color: #2c3e50;
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 2px solid #42b983;
  display: inline-block;
}

.empty-state {
  text-align: center;
  padding: 2rem;
  color: #aaa;
  background: #fafafa;
  border-radius: 8px;
}

.world-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.25rem;
}

.world-card {
  background: white;
  border: 1px solid #eee;
  border-radius: 10px;
  padding: 1.5rem;
  cursor: pointer;
  transition: all 0.2s;
}

.world-card:hover {
  border-color: #42b983;
  box-shadow: 0 4px 12px rgba(66, 185, 131, 0.12);
  transform: translateY(-2px);
}

.world-card h3 {
  font-size: 1.2rem;
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.world-desc {
  color: #666;
  font-size: 0.9rem;
  line-height: 1.5;
  margin-bottom: 0.75rem;
}

.world-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.8rem;
  color: #aaa;
}
</style>
