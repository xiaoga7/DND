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
import LocationDetail from '../views/LocationDetail.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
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
          path: '/locations/:id',
          name: 'location-detail',
          component: LocationDetail,
        },
      ],
    });

export default router;
