<template>
  <div class="player-world">
    <div class="player-header">
      <button @click="goBack" class="btn btn-back">← 返回面板</button>
      <h1 v-if="world">{{ world.name }}</h1>
    </div>

    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="player-content">
      <!-- World Description -->
      <div v-if="world?.description" class="section world-desc-section">
        <p>{{ world.description }}</p>
      </div>

      <!-- Lore (revealed entries only) -->
      <div v-if="loreCategories.length > 0" class="section">
        <h2>📖 世界百科</h2>
        <div v-for="cat in loreCategories" :key="cat.id" class="lore-cat-block">
          <h3 class="lore-cat-title">{{ cat.name }}</h3>
          <p v-if="cat.description" class="lore-cat-desc">{{ cat.description }}</p>
          <div
            v-for="entry in cat.entries"
            :key="entry.id"
            class="lore-entry-block"
          >
            <h4 class="lore-entry-title">{{ entry.title }}</h4>
            <div v-if="entry.body" class="lore-entry-body">{{ entry.body }}</div>
          </div>
        </div>
      </div>

      <!-- Revealed Maps -->
      <div class="section">
        <h2>🗺️ 已揭露的地圖</h2>
        <div v-if="maps.length === 0" class="empty">尚無已揭露的地圖</div>
        <div v-else class="card-grid">
          <div v-for="map in maps" :key="map.id" class="entity-card map-card">
            <div v-if="map.imageUrl" class="card-image">
              <img :src="map.imageUrl" :alt="map.name" />
            </div>
            <div class="card-body">
              <h3>{{ map.name }}</h3>
              <p v-if="map.description">{{ truncate(map.description, 100) }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Revealed NPCs -->
      <div class="section">
        <h2>👤 已揭露的 NPC</h2>
        <div v-if="npcs.length === 0" class="empty">尚無已揭露的 NPC</div>
        <div v-else class="card-grid">
          <div v-for="npc in npcs" :key="npc.id" class="entity-card npc-card">
            <div v-if="npc.avatarUrl" class="npc-avatar">
              <img :src="npc.avatarUrl" :alt="npc.name" />
            </div>
            <div class="card-body">
              <h3>{{ npc.name }}</h3>
              <p v-if="npc.alias" class="alias">{{ npc.alias }}</p>
              <p v-if="npc.description">{{ truncate(npc.description, 120) }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Revealed Items -->
      <div class="section">
        <h2>🎒 已揭露的物品</h2>
        <div v-if="items.length === 0" class="empty">尚無已揭露的物品</div>
        <div v-else class="card-grid">
          <div v-for="item in items" :key="item.id" class="entity-card item-card">
            <div v-if="item.imageUrl" class="card-image small">
              <img :src="item.imageUrl" :alt="item.name" />
            </div>
            <div class="card-body">
              <h3>{{ item.name }}</h3>
              <div class="item-meta">
                <span v-if="item.type" class="badge type-badge">{{ item.type }}</span>
                <span v-if="item.rarity" class="badge rarity-badge">{{ item.rarity }}</span>
              </div>
              <p v-if="item.description">{{ truncate(item.description, 100) }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Sessions & Logs -->
      <div class="section">
        <h2>📜 冒險日誌</h2>
        <div v-if="sessions.length === 0" class="empty">尚無場次記錄</div>
        <div v-else class="sessions-list">
          <div v-for="session in sessions" :key="session.id" class="session-block">
            <h3>{{ session.title }}</h3>
            <p v-if="session.description" class="session-desc">{{ session.description }}</p>
            <div v-if="session.sessionLogs && revealedLogs(session).length > 0" class="logs-list">
              <div v-for="log in revealedLogs(session)" :key="log.id" class="log-entry" :class="'log-' + log.type">
                <span class="log-type-badge">{{ logTypeLabel(log.type) }}</span>
                <span class="log-content">{{ log.content }}</span>
              </div>
            </div>
            <div v-else class="empty small-empty">此場次暫無公開日誌</div>
            <button class="btn-live-link" @click="goToLive(session.id)">🎲 進入 Live</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import type { World, Map, NPC, Item, Session, LoreCategory } from '@dnd/shared';

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;

const loading = ref(true);
const error = ref<string | null>(null);
const world = ref<World | null>(null);
const maps = ref<Map[]>([]);
const npcs = ref<NPC[]>([]);
const items = ref<Item[]>([]);
const sessions = ref<Session[]>([]);
const loreCategories = ref<LoreCategory[]>([]);

const fetchAll = async () => {
  loading.value = true;
  try {
    const [w, m, n, i, s, l] = await Promise.all([
      api.getWorld(worldId),
      api.getWorldMaps(worldId),
      api.getWorldNPCs(worldId),
      api.getWorldItems(worldId),
      api.getWorldSessions(worldId),
      api.getWorldLoreCategories(worldId),
    ]);
    world.value = w;
    maps.value = m;
    npcs.value = n;
    items.value = i;
    sessions.value = s;
    loreCategories.value = l;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '載入失敗';
  } finally {
    loading.value = false;
  }
};

const goBack = () => router.push('/player/dashboard');

const goToLive = (sessionId: string) => {
  router.push(`/sessions/${sessionId}/live`);
};

const truncate = (text: string, max: number) =>
  text.length <= max ? text : text.substring(0, max) + '...';

const revealedLogs = (session: Session) =>
  (session.sessionLogs ?? []).filter((log) => log.isRevealed !== false);

const logTypeLabel = (type: string) => {
  const labels: Record<string, string> = {
    narrative: '敘事', combat: '戰鬥', exploration: '探索',
    dialogue: '對話', ruling: '裁決', loot: '戰利品', clue: '線索',
  };
  return labels[type] || type;
};

onMounted(fetchAll);
</script>

<style scoped>
.player-world {
  max-width: 1100px;
  margin: 0 auto;
  padding: 2rem;
}

.player-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 2rem;
}

.player-header h1 {
  font-size: 2rem;
  color: #2c3e50;
}

.btn-back {
  background: #6c757d;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: background 0.2s;
}

.btn-back:hover { background: #5a6268; }

.loading, .error {
  text-align: center;
  padding: 3rem;
  color: #666;
}
.error { color: #e74c3c; }

.section {
  margin-bottom: 2.5rem;
}

.section h2 {
  font-size: 1.3rem;
  color: #2c3e50;
  margin-bottom: 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 2px solid #42b983;
  display: inline-block;
}

.lore-cat-block {
  margin-bottom: 1.75rem;
  padding: 1rem 1.25rem;
  background: #fafafa;
  border-radius: 8px;
  border: 1px solid #eee;
}

.lore-cat-title {
  margin: 0 0 0.5rem 0;
  font-size: 1.1rem;
  color: #2c3e50;
}

.lore-cat-desc {
  margin: 0 0 1rem 0;
  font-size: 0.9rem;
  color: #666;
}

.lore-entry-block {
  margin-bottom: 1.25rem;
  padding-top: 0.75rem;
  border-top: 1px solid #e8e8e8;
}

.lore-entry-block:first-of-type {
  border-top: none;
  padding-top: 0;
}

.lore-entry-title {
  margin: 0 0 0.5rem 0;
  font-size: 1rem;
  color: #34495e;
}

.lore-entry-body {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
  color: #444;
  font-size: 0.95rem;
}

.world-desc-section p {
  color: #555;
  line-height: 1.7;
  font-size: 1rem;
  background: #fafafa;
  padding: 1.25rem;
  border-radius: 8px;
  border-left: 3px solid #42b983;
}

.empty {
  text-align: center;
  padding: 1.5rem;
  color: #aaa;
  background: #fafafa;
  border-radius: 8px;
  font-size: 0.95rem;
}
.small-empty { padding: 0.75rem; font-size: 0.85rem; }

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1.25rem;
}

.entity-card {
  background: white;
  border: 1px solid #eee;
  border-radius: 10px;
  overflow: hidden;
  transition: all 0.2s;
}

.entity-card:hover {
  border-color: #42b983;
  box-shadow: 0 3px 10px rgba(66, 185, 131, 0.1);
}

.card-image img {
  width: 100%;
  height: 160px;
  object-fit: cover;
}

.card-image.small img {
  height: 100px;
}

.card-body {
  padding: 1rem;
}

.card-body h3 {
  font-size: 1.1rem;
  color: #2c3e50;
  margin-bottom: 0.35rem;
}

.card-body p {
  font-size: 0.9rem;
  color: #666;
  line-height: 1.5;
}

.alias {
  font-style: italic;
  color: #888 !important;
  font-size: 0.85rem !important;
  margin-bottom: 0.25rem;
}

.npc-card {
  display: flex;
  gap: 0;
}

.npc-avatar {
  width: 80px;
  flex-shrink: 0;
}

.npc-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-meta {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.badge {
  font-size: 0.7rem;
  padding: 0.15rem 0.5rem;
  border-radius: 10px;
  font-weight: 500;
}

.type-badge {
  background: #e3f2fd;
  color: #1976d2;
}

.rarity-badge {
  background: #fff3e0;
  color: #e65100;
}

/* Sessions */
.sessions-list {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.session-block {
  background: white;
  border: 1px solid #eee;
  border-radius: 10px;
  padding: 1.25rem;
}

.btn-live-link {
  margin-top: 0.75rem;
  background: #8e44ad;
  color: white;
  border: none;
  padding: 0.45rem 0.9rem;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 600;
}

.btn-live-link:hover {
  background: #7d3c98;
}

.session-block h3 {
  font-size: 1.1rem;
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.session-desc {
  color: #666;
  font-size: 0.9rem;
  margin-bottom: 0.75rem;
}

.logs-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.log-entry {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 6px;
  background: #fafafa;
  font-size: 0.9rem;
}

.log-type-badge {
  background: #42b983;
  color: white;
  font-size: 0.7rem;
  padding: 0.15rem 0.5rem;
  border-radius: 8px;
  flex-shrink: 0;
  margin-top: 0.1rem;
}

.log-combat .log-type-badge { background: #e74c3c; }
.log-exploration .log-type-badge { background: #3498db; }
.log-dialogue .log-type-badge { background: #9b59b6; }
.log-loot .log-type-badge { background: #f39c12; }
.log-clue .log-type-badge { background: #1abc9c; }
.log-ruling .log-type-badge { background: #95a5a6; }

.log-content {
  color: #444;
  line-height: 1.5;
}
</style>
