import { createRouter, createWebHistory } from 'vue-router';
import WorldsList from '../views/WorldsList.vue';
import WorldDetail from '../views/WorldDetail.vue';
import SessionDetail from '../views/SessionDetail.vue';
import SessionLive from '../views/SessionLive.vue';
import PCsList from '../views/PCsList.vue';
import PCDetail from '../views/PCDetail.vue';
import MapsList from '../views/MapsList.vue';
import MapDetail from '../views/MapDetail.vue';
import FactionsList from '../views/FactionsList.vue';
import NPCsList from '../views/NPCsList.vue';
import NPCDetail from '../views/NPCDetail.vue';
import MonstersList from '../views/MonstersList.vue';
import ItemsList from '../views/ItemsList.vue';
import LoreWikiView from '../views/LoreWikiView.vue';
import LocationDetail from '../views/LocationDetail.vue';
import LoginView from '../views/LoginView.vue';
import PlayerDashboard from '../views/PlayerDashboard.vue';
import PlayerWorldView from '../views/PlayerWorldView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView,
    },
    {
      path: '/',
      redirect: '/worlds',
    },
    {
      path: '/worlds',
      name: 'worlds',
      component: WorldsList,
    },
    {
      path: '/worlds/:id',
      name: 'world-detail',
      component: WorldDetail,
    },
    {
      path: '/worlds/:id/pcs',
      name: 'pcs-list',
      component: PCsList,
    },
    {
      path: '/sessions/:id',
      name: 'session-detail',
      component: SessionDetail,
    },
    {
      path: '/sessions/:id/live',
      name: 'session-live',
      component: SessionLive,
    },
    {
      path: '/pcs/:id',
      name: 'pc-detail',
      component: PCDetail,
    },
    {
      path: '/worlds/:id/maps',
      name: 'maps-list',
      component: MapsList,
    },
    {
      path: '/maps/:id',
      name: 'map-detail',
      component: MapDetail,
    },
    {
      path: '/worlds/:id/factions',
      name: 'factions-list',
      component: FactionsList,
    },
    {
      path: '/worlds/:id/npcs',
      name: 'npcs-list',
      component: NPCsList,
    },
    {
      path: '/npcs/:id',
      name: 'npc-detail',
      component: NPCDetail,
    },
    {
      path: '/worlds/:id/monsters',
      name: 'monsters-list',
      component: MonstersList,
    },
    {
      path: '/worlds/:id/items',
      name: 'items-list',
      component: ItemsList,
    },
    {
      path: '/worlds/:id/lore',
      name: 'lore-wiki',
      component: LoreWikiView,
    },
    {
      path: '/locations/:id',
      name: 'location-detail',
      component: LocationDetail,
    },
    // Player routes
    {
      path: '/player/dashboard',
      name: 'player-dashboard',
      component: PlayerDashboard,
    },
    {
      path: '/player/worlds/:id',
      name: 'player-world',
      component: PlayerWorldView,
    },
  ],
});

router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem('dnd_token');
  const isAuthPage = to.name === 'login';

  if (!token && !isAuthPage) {
    next({ name: 'login' });
    return;
  }

  let role: string | null = null;
  try {
    const userRaw = localStorage.getItem('dnd_user');
    role = userRaw ? JSON.parse(userRaw)?.role ?? null : null;
  } catch {
    role = null;
  }

  if (token && isAuthPage) {
    next({ name: role === 'PLAYER' ? 'player-dashboard' : 'worlds' });
    return;
  }

  // Role-based redirect: PLAYER should be redirected to player views
  if (token && !isAuthPage && role === 'PLAYER') {
    const playerPaths = ['/player/', '/worlds', '/login', '/sessions/'];
    const isAllowed = playerPaths.some((p) => to.path.startsWith(p)) || to.path === '/';
    if (!isAllowed) {
      next({ name: 'player-dashboard' });
      return;
    }
    if (to.path === '/' || to.path === '/worlds') {
      next({ name: 'player-dashboard' });
      return;
    }
  }

  next();
});

export default router;
