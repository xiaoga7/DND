import type {
  World,
  CreateWorldSchema,
  UpdateWorldSchema,
  Session,
  CreateSessionSchema,
  UpdateSessionSchema,
  SessionLog,
  CreateSessionLogSchema,
  UpdateSessionLogSchema,
  PC,
  CreatePCSchema,
  UpdatePCSchema,
  SessionParticipant,
  AddParticipantSchema,
  DiceRoll,
  RollDiceSchema,
  Map,
  CreateMapSchema,
  UpdateMapSchema,
  MapLayer,
  CreateMapLayerSchema,
  UpdateMapLayerSchema,
  MapMarker,
  CreateMapMarkerSchema,
  UpdateMapMarkerSchema,
  Faction,
  CreateFactionSchema,
  UpdateFactionSchema,
  FactionRelation,
  CreateFactionRelationSchema,
  UpdateFactionRelationSchema,
  NPC,
  CreateNPCSchema,
  UpdateNPCSchema,
  NPCFactionMembership,
  CreateNPCFactionMembershipSchema,
  UpdateNPCFactionMembershipSchema,
  Generation,
  CreateGenerationSchema,
  Monster,
  CreateMonsterSchema,
  UpdateMonsterSchema,
  Item,
  CreateItemSchema,
  UpdateItemSchema,
  LoreCategory,
  LoreEntry,
  CreateLoreCategorySchema,
  UpdateLoreCategorySchema,
  CreateLoreEntrySchema,
  UpdateLoreEntrySchema,
  Location,
  CreateLocationSchema,
  UpdateLocationSchema,
  LocationItem,
  CreateLocationItemSchema,
  UpdateLocationItemSchema,
} from '@dnd/shared';

import { clearAuth } from '../composables/useAuth';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

async function request<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const token = localStorage.getItem('dnd_token');
  const method = (options?.method || 'GET').toUpperCase();
  const needsJsonBody = ['POST', 'PUT', 'PATCH'].includes(method);
  // Fastify rejects empty body when Content-Type is application/json
  const body =
    options?.body !== undefined
      ? options.body
      : needsJsonBody
        ? '{}'
        : undefined;

  const headers: Record<string, string> = {
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    method,
    headers,
    body,
  });

  if (!response.ok) {
    if (response.status === 401) {
      clearAuth();
      window.location.href = '/login';
    }
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}

export const api = {
  // Auth
  login: (data: any): Promise<{ token: string; user: any }> => {
    return request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  register: (data: any): Promise<{ token: string; user: any }> => {
    return request<{ token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getUsers: (): Promise<Array<{ id: string; username: string; role: string; createdAt: string }>> => {
    return request('/users');
  },

  // Worlds
  getWorlds: (): Promise<World[]> => {
    return request<World[]>('/worlds');
  },

  getWorld: (id: string): Promise<World> => {
    return request<World>(`/worlds/${id}`);
  },

  createWorld: (data: CreateWorldSchema): Promise<World> => {
    return request<World>('/worlds', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateWorld: (id: string, data: UpdateWorldSchema): Promise<World> => {
    return request<World>(`/worlds/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteWorld: (id: string): Promise<void> => {
    return request<void>(`/worlds/${id}`, {
      method: 'DELETE',
    });
  },

  // Sessions
  getWorldSessions: (worldId: string): Promise<Session[]> => {
    return request<Session[]>(`/worlds/${worldId}/sessions`);
  },

  createSession: (worldId: string, data: CreateSessionSchema): Promise<Session> => {
    return request<Session>(`/worlds/${worldId}/sessions`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getSession: (id: string): Promise<Session> => {
    return request<Session>(`/sessions/${id}`);
  },

  updateSession: (id: string, data: UpdateSessionSchema): Promise<Session> => {
    return request<Session>(`/sessions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteSession: (id: string): Promise<void> => {
    return request<void>(`/sessions/${id}`, {
      method: 'DELETE',
    });
  },

  // Session Logs
  getSessionLogs: (sessionId: string): Promise<SessionLog[]> => {
    return request<SessionLog[]>(`/sessions/${sessionId}/logs`);
  },

  createSessionLog: (sessionId: string, data: CreateSessionLogSchema): Promise<SessionLog> => {
    return request<SessionLog>(`/sessions/${sessionId}/logs`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateSessionLog: (sessionId: string, logId: string, data: UpdateSessionLogSchema): Promise<SessionLog> => {
    return request<SessionLog>(`/sessions/${sessionId}/logs/${logId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // Combat / Encounters
  getActiveEncounter: (sessionId: string): Promise<import('@dnd/shared').Encounter | null> => {
    return request(`/sessions/${sessionId}/encounters/active`);
  },

  getEncounters: (sessionId: string): Promise<import('@dnd/shared').Encounter[]> => {
    return request(`/sessions/${sessionId}/encounters`);
  },

  createEncounter: (
    sessionId: string,
    data: import('@dnd/shared').CreateEncounterSchema
  ): Promise<import('@dnd/shared').Encounter> => {
    return request(`/sessions/${sessionId}/encounters`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateEncounter: (
    id: string,
    data: import('@dnd/shared').UpdateEncounterSchema
  ): Promise<import('@dnd/shared').Encounter> => {
    return request(`/encounters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  startEncounter: (id: string): Promise<import('@dnd/shared').Encounter> => {
    return request(`/encounters/${id}/start`, { method: 'POST' });
  },

  nextTurn: (id: string): Promise<import('@dnd/shared').Encounter> => {
    return request(`/encounters/${id}/next-turn`, { method: 'POST' });
  },

  rollInitiative: (id: string): Promise<import('@dnd/shared').Encounter> => {
    return request(`/encounters/${id}/roll-initiative`, { method: 'POST' });
  },

  endEncounter: (id: string): Promise<import('@dnd/shared').Encounter> => {
    return request(`/encounters/${id}/end`, { method: 'POST' });
  },

  addCombatant: (
    encounterId: string,
    data: import('@dnd/shared').CreateCombatantSchema
  ): Promise<import('@dnd/shared').Encounter> => {
    return request(`/encounters/${encounterId}/combatants`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateCombatant: (
    id: string,
    data: import('@dnd/shared').UpdateCombatantSchema
  ): Promise<import('@dnd/shared').Encounter> => {
    return request(`/encounter-combatants/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteCombatant: (id: string): Promise<import('@dnd/shared').Encounter> => {
    return request(`/encounter-combatants/${id}`, { method: 'DELETE' });
  },

  // PCs
  getWorldPCs: (worldId: string): Promise<PC[]> => {
    return request<PC[]>(`/worlds/${worldId}/pcs`);
  },

  createPC: (worldId: string, data: CreatePCSchema): Promise<PC> => {
    return request<PC>(`/worlds/${worldId}/pcs`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getPC: (id: string): Promise<PC> => {
    return request<PC>(`/pcs/${id}`);
  },

  updatePC: (id: string, data: UpdatePCSchema): Promise<PC> => {
    return request<PC>(`/pcs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // Session Participants
  addParticipant: (sessionId: string, data: AddParticipantSchema): Promise<SessionParticipant> => {
    return request<SessionParticipant>(`/sessions/${sessionId}/participants`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  removeParticipant: (sessionId: string, pcId: string): Promise<void> => {
    return request<void>(`/sessions/${sessionId}/participants/${pcId}`, {
      method: 'DELETE',
    });
  },

  // Dice Rolls
  rollDice: (sessionId: string, data: RollDiceSchema): Promise<DiceRoll> => {
    return request<DiceRoll>(`/sessions/${sessionId}/dice`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getDiceRolls: (sessionId: string): Promise<DiceRoll[]> => {
    return request<DiceRoll[]>(`/sessions/${sessionId}/dice`);
  },

  // Maps
  getWorldMaps: (worldId: string): Promise<Map[]> => {
    return request<Map[]>(`/worlds/${worldId}/maps`);
  },

  createMap: (worldId: string, data: CreateMapSchema): Promise<Map> => {
    return request<Map>(`/worlds/${worldId}/maps`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getMap: (id: string): Promise<Map> => {
    return request<Map>(`/maps/${id}`);
  },

  updateMap: (id: string, data: UpdateMapSchema): Promise<Map> => {
    return request<Map>(`/maps/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteMap: (id: string): Promise<void> => {
    return request<void>(`/maps/${id}`, {
      method: 'DELETE',
    });
  },

  // Map Layers
  createMapLayer: (mapId: string, data: CreateMapLayerSchema): Promise<MapLayer> => {
    return request<MapLayer>(`/maps/${mapId}/layers`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateMapLayer: (mapId: string, layerId: string, data: UpdateMapLayerSchema): Promise<MapLayer> => {
    return request<MapLayer>(`/maps/${mapId}/layers/${layerId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteMapLayer: (mapId: string, layerId: string): Promise<void> => {
    return request<void>(`/maps/${mapId}/layers/${layerId}`, {
      method: 'DELETE',
    });
  },

  // Map Markers
  createMapMarker: (mapId: string, data: CreateMapMarkerSchema): Promise<MapMarker> => {
    return request<MapMarker>(`/maps/${mapId}/markers`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateMapMarker: (mapId: string, markerId: string, data: UpdateMapMarkerSchema): Promise<MapMarker> => {
    return request<MapMarker>(`/maps/${mapId}/markers/${markerId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteMapMarker: (mapId: string, markerId: string): Promise<void> => {
    return request<void>(`/maps/${mapId}/markers/${markerId}`, {
      method: 'DELETE',
    });
  },

  // Factions
  getWorldFactions: (worldId: string): Promise<Faction[]> => {
    return request<Faction[]>(`/worlds/${worldId}/factions`);
  },

  createFaction: (worldId: string, data: CreateFactionSchema): Promise<Faction> => {
    return request<Faction>(`/worlds/${worldId}/factions`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getFaction: (id: string): Promise<Faction> => {
    return request<Faction>(`/factions/${id}`);
  },

  updateFaction: (id: string, data: UpdateFactionSchema): Promise<Faction> => {
    return request<Faction>(`/factions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteFaction: (id: string): Promise<void> => {
    return request<void>(`/factions/${id}`, {
      method: 'DELETE',
    });
  },

  // Faction Relations
  getWorldFactionRelations: (worldId: string): Promise<FactionRelation[]> => {
    return request<FactionRelation[]>(`/worlds/${worldId}/faction-relations`);
  },

  createFactionRelation: (factionId: string, data: CreateFactionRelationSchema): Promise<FactionRelation> => {
    return request<FactionRelation>(`/factions/${factionId}/relations`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateFactionRelation: (factionId: string, relationId: string, data: UpdateFactionRelationSchema): Promise<FactionRelation> => {
    return request<FactionRelation>(`/factions/${factionId}/relations/${relationId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteFactionRelation: (factionId: string, relationId: string): Promise<void> => {
    return request<void>(`/factions/${factionId}/relations/${relationId}`, {
      method: 'DELETE',
    });
  },

  // NPCs
  getWorldNPCs: (worldId: string): Promise<NPC[]> => {
    return request<NPC[]>(`/worlds/${worldId}/npcs`);
  },

  createNPC: (worldId: string, data: CreateNPCSchema): Promise<NPC> => {
    return request<NPC>(`/worlds/${worldId}/npcs`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getNPC: (id: string): Promise<NPC> => {
    return request<NPC>(`/npcs/${id}`);
  },

  updateNPC: (id: string, data: UpdateNPCSchema): Promise<NPC> => {
    return request<NPC>(`/npcs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteNPC: (id: string): Promise<void> => {
    return request<void>(`/npcs/${id}`, {
      method: 'DELETE',
    });
  },

  // NPC Faction Memberships
  createNPCFactionMembership: (npcId: string, data: CreateNPCFactionMembershipSchema): Promise<NPCFactionMembership> => {
    return request<NPCFactionMembership>(`/npcs/${npcId}/faction-memberships`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateNPCFactionMembership: (npcId: string, membershipId: string, data: UpdateNPCFactionMembershipSchema): Promise<NPCFactionMembership> => {
    return request<NPCFactionMembership>(`/npcs/${npcId}/faction-memberships/${membershipId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteNPCFactionMembership: (npcId: string, membershipId: string): Promise<void> => {
    return request<void>(`/npcs/${npcId}/faction-memberships/${membershipId}`, {
      method: 'DELETE',
    });
  },

  // Generations
  createGeneration: (worldId: string, data: CreateGenerationSchema): Promise<Generation> => {
    return request<Generation>(`/worlds/${worldId}/generations`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getGeneration: (id: string): Promise<Generation> => {
    return request<Generation>(`/generations/${id}`);
  },

  getWorldGenerations: (worldId: string): Promise<Generation[]> => {
    return request<Generation[]>(`/worlds/${worldId}/generations`);
  },

  // Monsters
  getWorldMonsters: (worldId: string): Promise<Monster[]> => {
    return request<Monster[]>(`/worlds/${worldId}/monsters`);
  },

  createMonster: (worldId: string, data: CreateMonsterSchema): Promise<Monster> => {
    return request<Monster>(`/worlds/${worldId}/monsters`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getMonster: (id: string): Promise<Monster> => {
    return request<Monster>(`/monsters/${id}`);
  },

  updateMonster: (id: string, data: UpdateMonsterSchema): Promise<Monster> => {
    return request<Monster>(`/monsters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteMonster: (id: string): Promise<void> => {
    return request<void>(`/monsters/${id}`, {
      method: 'DELETE',
    });
  },

  // Items
  getWorldItems: (worldId: string): Promise<Item[]> => {
    return request<Item[]>(`/worlds/${worldId}/items`);
  },

  createItem: (worldId: string, data: CreateItemSchema): Promise<Item> => {
    return request<Item>(`/worlds/${worldId}/items`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getItem: (id: string): Promise<Item> => {
    return request<Item>(`/items/${id}`);
  },

  updateItem: (id: string, data: UpdateItemSchema): Promise<Item> => {
    return request<Item>(`/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteItem: (id: string): Promise<void> => {
    return request<void>(`/items/${id}`, {
      method: 'DELETE',
    });
  },

  // Lore (百科)
  getWorldLoreCategories: (worldId: string): Promise<LoreCategory[]> => {
    return request<LoreCategory[]>(`/worlds/${worldId}/lore-categories`);
  },

  createLoreCategory: (worldId: string, data: CreateLoreCategorySchema): Promise<LoreCategory> => {
    return request<LoreCategory>(`/worlds/${worldId}/lore-categories`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateLoreCategory: (categoryId: string, data: UpdateLoreCategorySchema): Promise<LoreCategory> => {
    return request<LoreCategory>(`/lore-categories/${categoryId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteLoreCategory: (categoryId: string): Promise<void> => {
    return request<void>(`/lore-categories/${categoryId}`, {
      method: 'DELETE',
    });
  },

  createLoreEntry: (categoryId: string, data: CreateLoreEntrySchema): Promise<LoreEntry> => {
    return request<LoreEntry>(`/lore-categories/${categoryId}/entries`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateLoreEntry: (entryId: string, data: UpdateLoreEntrySchema): Promise<LoreEntry> => {
    return request<LoreEntry>(`/lore-entries/${entryId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteLoreEntry: (entryId: string): Promise<void> => {
    return request<void>(`/lore-entries/${entryId}`, {
      method: 'DELETE',
    });
  },

  // Image Upload
  uploadImage: async (category: 'npc' | 'monster' | 'item', file: File): Promise<{ imageUrl: string }> => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE_URL}/upload/${category}`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to upload image');
    }

    return response.json();
  },

  // Locations
  getMapLocations: (mapId: string): Promise<Location[]> => {
    return request<Location[]>(`/maps/${mapId}/locations`);
  },

  createLocation: (mapId: string, data: CreateLocationSchema): Promise<Location> => {
    return request<Location>(`/maps/${mapId}/locations`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getLocation: (id: string): Promise<Location> => {
    return request<Location>(`/locations/${id}`);
  },

  updateLocation: (id: string, data: UpdateLocationSchema): Promise<Location> => {
    return request<Location>(`/locations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteLocation: (id: string): Promise<void> => {
    return request<void>(`/locations/${id}`, {
      method: 'DELETE',
    });
  },

  // Location Items
  addLocationItem: (locationId: string, data: CreateLocationItemSchema): Promise<LocationItem> => {
    return request<LocationItem>(`/locations/${locationId}/items`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateLocationItem: (locationId: string, itemId: string, data: UpdateLocationItemSchema): Promise<LocationItem> => {
    return request<LocationItem>(`/locations/${locationId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteLocationItem: (locationId: string, itemId: string): Promise<void> => {
    return request<void>(`/locations/${locationId}/items/${itemId}`, {
      method: 'DELETE',
    });
  },

  // AI Story Analysis — entities go to staging for DM review
  analyzeStory: (worldId: string, storyContent: string): Promise<{
    message: string;
    summary: {
      maps: number;
      factions: number;
      npcs: number;
      monsters: number;
      items: number;
      locations: number;
      factionRelations: number;
    };
  }> => {
    return request(`/worlds/${worldId}/analyze-story`, {
      method: 'POST',
      body: JSON.stringify({ storyContent }),
    });
  },

  // Staging
  getStagingEntities: (worldId: string): Promise<any[]> => {
    return request<any[]>(`/worlds/${worldId}/staging`);
  },

  approveStagingEntity: (id: string): Promise<any> => {
    return request<any>(`/staging/${id}/approve`, {
      method: 'POST',
    });
  },

  rejectStagingEntity: (id: string): Promise<void> => {
    return request<void>(`/staging/${id}`, {
      method: 'DELETE',
    });
  },
};


