export interface HealthResponse {
  ok: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface World {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  sessions?: Session[];
}

export interface Session {
  id: string;
  worldId: string;
  title: string;
  description: string | null;
  sessionDate: string | null;
  createdAt: string;
  updatedAt: string;
  sessionLogs?: SessionLog[];
  participants?: SessionParticipant[];
}

export interface SessionParticipant {
  id: string;
  sessionId: string;
  pcId: string;
  createdAt: string;
  pc?: PC;
}

export interface CharacterChangeLog {
  id: string;
  sessionId: string;
  characterType: 'pc' | 'npc';
  characterId: string;
  patchJson: Record<string, { from: unknown; to: unknown }>;
  createdAt: string;
}

export type LogType = 'narrative' | 'combat' | 'exploration' | 'dialogue' | 'ruling' | 'loot' | 'clue';

export interface SessionLog {
  id: string;
  sessionId: string;
  content: string;
  type: LogType;
  pinned: boolean;
  isRevealed: boolean;
  createdAt: string;
}

export interface Abilities {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface PC {
  id: string;
  worldId: string;
  name: string;
  race: string | null;
  class: string | null;
  background: string | null;
  backgroundFeature: string | null;
  level: number;
  profBonus: number | null;
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
  hpCurrent: number;
  hpMax: number;
  ac: number;
  speed: number;
  skillsProficient: string[];
  savesProficient: string[];
  raceTraits: string[];
  classTraits: string[];
  backgroundTraits: string[];
  personalityTraits: string[];
  ideals: string | null;
  bonds: string | null;
  flaws: string | null;
  appearanceTraits: string[];
  inventory: string[];
  notes: string | null;
  userId: string | null;
  user?: { id: string; username: string; role: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface DiceRoll {
  id: string;
  sessionId: string;
  notation: string;
  label: string | null;
  individualRolls: number[];
  total: number;
  createdAt: string;
}

export interface Map {
  id: string;
  worldId: string;
  parentMapId: string | null;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isRevealed: boolean;
  createdAt: string;
  updatedAt: string;
  childMaps?: Map[];
  layers?: MapLayer[];
  markers?: MapMarker[];
  locations?: Location[];
}

export interface MapLayer {
  id: string;
  mapId: string;
  name: string;
  sortOrder: number;
  opacity: number;
  createdAt: string;
  updatedAt: string;
}

export interface MapMarker {
  id: string;
  mapId: string;
  dataJson: {
    x: number;
    y: number;
    color?: string;
    icon?: string;
    note?: string;
  };
  linkedEntityType: 'pc' | 'npc' | 'faction' | 'session' | null;
  linkedEntityId: string | null;
  isRevealed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Faction {
  id: string;
  worldId: string;
  parentFactionId: string | null;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  childFactions?: Faction[];
  relationsFrom?: FactionRelation[];
  relationsTo?: FactionRelation[];
}

export type RelationType = 'ally' | 'enemy' | 'neutral' | 'vassal' | 'patron' | 'rival' | 'trade';

export interface FactionRelation {
  id: string;
  fromFactionId: string;
  toFactionId: string;
  relationType: RelationType;
  strength: number; // -100 to 100
  note: string | null;
  createdAt: string;
  updatedAt: string;
  fromFaction?: Faction;
  toFaction?: Faction;
}

export interface NPC {
  id: string;
  worldId: string;
  name: string;
  alias: string | null;
  description: string | null;
  appearance: string | null;
  personality: string | null;
  motive: string | null;
  secret: string | null;
  avatarUrl: string | null;
  isRevealed: boolean;
  createdAt: string;
  updatedAt: string;
  factionMemberships?: NPCFactionMembership[];
}

export interface NPCFactionMembership {
  id: string;
  npcId: string;
  factionId: string;
  roleTitle: string | null;
  loyalty: number; // 0-100
  note: string | null;
  createdAt: string;
  updatedAt: string;
  npc?: NPC;
  faction?: Faction;
}

export type GenerationKind = 'map' | 'scene' | 'portrait';
export type GenerationStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface Generation {
  id: string;
  worldId: string;
  sessionId: string | null;
  kind: GenerationKind;
  status: GenerationStatus;
  requestJson: Record<string, unknown>;
  resultJson: Record<string, unknown> | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SceneShot {
  id: string;
  sessionId: string;
  imageUrl: string;
  prompt: string | null;
  createdAt: string;
}

export interface Monster {
  id: string;
  worldId: string;
  name: string;
  description: string | null;
  type: string | null;
  size: string | null;
  alignment: string | null;
  armorClass: number | null;
  hitPoints: number | null;
  speed: string | null;
  str: number | null;
  dex: number | null;
  con: number | null;
  int: number | null;
  wis: number | null;
  cha: number | null;
  skills: Record<string, unknown> | null;
  senses: string | null;
  languages: string | null;
  challengeRating: string | null;
  traits: Record<string, unknown> | null;
  actions: Record<string, unknown> | null;
  legendaryActions: Record<string, unknown> | null;
  imageUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LoreEntry {
  id: string;
  categoryId: string;
  title: string;
  body: string;
  isRevealed: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface LoreCategory {
  id: string;
  worldId: string;
  name: string;
  description: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  entries?: LoreEntry[];
}

export interface Item {
  id: string;
  worldId: string;
  name: string;
  description: string | null;
  type: string | null;
  rarity: string | null;
  weight: number | null;
  value: number | null;
  properties: Record<string, unknown> | null;
  attunement: boolean;
  cursed: boolean;
  imageUrl: string | null;
  notes: string | null;
  isRevealed: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LocationType = 'general_building' | 'functional_building' | 'shop' | 'tavern' | 'inn' | 'temple' | 'guild' | 'residence' | 'dungeon' | 'landmark' | 'other';

export interface Location {
  id: string;
  mapId: string;
  name: string;
  description: string | null;
  type: LocationType;
  npcId: string | null;
  x: number;
  y: number;
  isRevealed: boolean;
  createdAt: string;
  updatedAt: string;
  npc?: NPC | null;
  items?: LocationItem[];
}

export interface LocationItem {
  id: string;
  locationId: string;
  itemId: string;
  quantity: number;
  price: number | null;
  createdAt: string;
  updatedAt: string;
  item?: Item;
}

export type EncounterStatus = 'preparing' | 'active' | 'ended';
export type CombatantKind = 'pc' | 'monster';

export interface EncounterCombatant {
  id: string;
  encounterId: string;
  kind: CombatantKind;
  pcId: string | null;
  monsterId: string | null;
  name: string;
  hpCurrent: number;
  hpMax: number;
  ac: number;
  initiative: number;
  tokenX: number | null;
  tokenY: number | null;
  tokenColor: string | null;
  isHidden: boolean;
  conditions: string[];
  createdAt: string;
  updatedAt: string;
  pc?: PC | null;
  monster?: Monster | null;
}

export interface Encounter {
  id: string;
  sessionId: string;
  mapId: string | null;
  name: string;
  status: EncounterStatus;
  round: number;
  turnIndex: number;
  createdAt: string;
  updatedAt: string;
  map?: Map | null;
  combatants?: EncounterCombatant[];
}

