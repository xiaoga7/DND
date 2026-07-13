import { z } from 'zod';

export const healthResponseSchema = z.object({
  ok: z.boolean(),
});

export type HealthResponseSchema = z.infer<typeof healthResponseSchema>;

// User & Auth schemas
export const userRoleSchema = z.enum(['PLAYER', 'DM']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: userRoleSchema.default('PLAYER'),
});

export type LoginSchema = z.infer<typeof loginSchema>;
export type RegisterSchema = z.infer<typeof registerSchema>;

// World schemas
export const createWorldSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
});

export const updateWorldSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional(),
});

export type CreateWorldSchema = z.input<typeof createWorldSchema>;
export type UpdateWorldSchema = z.input<typeof updateWorldSchema>;

// Session schemas
export const logTypeSchema = z.enum(['narrative', 'combat', 'exploration', 'dialogue', 'ruling', 'loot', 'clue']);

export const createSessionSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  sessionDate: z.string().datetime().optional(),
});

export const updateSessionSchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  description: z.string().optional(),
  sessionDate: z.string().datetime().optional().nullable(),
});

export const createSessionLogSchema = z.object({
  content: z.string().min(1, 'Content is required'),
  type: logTypeSchema.default('narrative'),
  pinned: z.boolean().default(false),
  isRevealed: z.boolean().default(true),
});

export const updateSessionLogSchema = z.object({
  content: z.string().min(1).optional(),
  type: logTypeSchema.optional(),
  pinned: z.boolean().optional(),
  isRevealed: z.boolean().optional(),
});

export type CreateSessionSchema = z.input<typeof createSessionSchema>;
export type UpdateSessionSchema = z.input<typeof updateSessionSchema>;
export type CreateSessionLogSchema = z.input<typeof createSessionLogSchema>;
export type UpdateSessionLogSchema = z.input<typeof updateSessionLogSchema>;

// PC schemas
export const abilitiesSchema = z.object({
  str: z.number().min(1).max(30).default(10),
  dex: z.number().min(1).max(30).default(10),
  con: z.number().min(1).max(30).default(10),
  int: z.number().min(1).max(30).default(10),
  wis: z.number().min(1).max(30).default(10),
  cha: z.number().min(1).max(30).default(10),
});

export const createPCSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  race: z.string().optional(),
  class: z.string().optional(),
  background: z.string().optional(),
  backgroundFeature: z.string().optional(),
  level: z.number().min(1).max(20).default(1),
  profBonus: z.number().min(2).max(6).optional(),
  str: z.number().min(1).max(30).default(10),
  dex: z.number().min(1).max(30).default(10),
  con: z.number().min(1).max(30).default(10),
  int: z.number().min(1).max(30).default(10),
  wis: z.number().min(1).max(30).default(10),
  cha: z.number().min(1).max(30).default(10),
  hpCurrent: z.number().min(0).default(1),
  hpMax: z.number().min(1).default(1),
  ac: z.number().min(0).default(10),
  speed: z.number().min(0).default(30),
  skillsProficient: z.array(z.string()).default([]),
  savesProficient: z.array(z.string()).default([]),
  raceTraits: z.array(z.string()).default([]),
  classTraits: z.array(z.string()).default([]),
  backgroundTraits: z.array(z.string()).default([]),
  personalityTraits: z.array(z.string()).default([]),
  ideals: z.string().optional(),
  bonds: z.string().optional(),
  flaws: z.string().optional(),
  appearanceTraits: z.array(z.string()).default([]),
  inventory: z.array(z.string()).default([]),
  notes: z.string().optional(),
  userId: z.string().uuid().optional().nullable(),
});

export const updatePCSchema = z.object({
  name: z.string().min(1).optional(),
  race: z.string().optional().nullable(),
  class: z.string().optional().nullable(),
  background: z.string().optional().nullable(),
  backgroundFeature: z.string().optional().nullable(),
  level: z.number().min(1).max(20).optional(),
  profBonus: z.number().min(2).max(6).optional().nullable(),
  str: z.number().min(1).max(30).optional(),
  dex: z.number().min(1).max(30).optional(),
  con: z.number().min(1).max(30).optional(),
  int: z.number().min(1).max(30).optional(),
  wis: z.number().min(1).max(30).optional(),
  cha: z.number().min(1).max(30).optional(),
  hpCurrent: z.number().min(0).optional(),
  hpMax: z.number().min(1).optional(),
  ac: z.number().min(0).optional(),
  speed: z.number().min(0).optional(),
  skillsProficient: z.array(z.string()).optional(),
  savesProficient: z.array(z.string()).optional(),
  raceTraits: z.array(z.string()).optional(),
  classTraits: z.array(z.string()).optional(),
  backgroundTraits: z.array(z.string()).optional(),
  personalityTraits: z.array(z.string()).optional(),
  ideals: z.string().optional().nullable(),
  bonds: z.string().optional().nullable(),
  flaws: z.string().optional().nullable(),
  appearanceTraits: z.array(z.string()).optional(),
  inventory: z.array(z.string()).optional(),
  notes: z.string().optional().nullable(),
  userId: z.string().uuid().optional().nullable(),
  sessionId: z.string().optional(), // For change log tracking
});

export type CreatePCSchema = z.input<typeof createPCSchema>;
export type UpdatePCSchema = z.input<typeof updatePCSchema>;

// Session Participant schemas
export const addParticipantSchema = z.object({
  pcId: z.string().min(1, 'PC ID is required'),
});

export type AddParticipantSchema = z.input<typeof addParticipantSchema>;

// Dice roll schemas
export const rollDiceSchema = z.object({
  notation: z.string().min(1, 'Notation is required'), // e.g., "1d20+5", "2d6", "1d20+3 adv"
  label: z.string().optional(),
});

export type RollDiceSchema = z.input<typeof rollDiceSchema>;

// Map schemas
export const createMapSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  imageUrl: z.string().url().optional().nullable(),
  parentMapId: z.string().optional().nullable(),
  isRevealed: z.boolean().default(false),
});

export const updateMapSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  parentMapId: z.string().optional().nullable(),
  isRevealed: z.boolean().optional(),
});

export const createMapLayerSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  sortOrder: z.number().int().default(0),
  opacity: z.number().min(0).max(1).default(1.0),
});

export const updateMapLayerSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  sortOrder: z.number().int().optional(),
  opacity: z.number().min(0).max(1).optional(),
});

export const mapMarkerDataJsonSchema = z.object({
  x: z.number(),
  y: z.number(),
  color: z.string().optional(),
  icon: z.string().optional(),
  note: z.string().optional(),
});

export const createMapMarkerSchema = z.object({
  dataJson: mapMarkerDataJsonSchema,
  linkedEntityType: z.enum(['pc', 'npc', 'faction', 'session']).optional().nullable(),
  linkedEntityId: z.string().optional().nullable(),
  isRevealed: z.boolean().default(false),
});

export const updateMapMarkerSchema = z.object({
  dataJson: mapMarkerDataJsonSchema.optional(),
  linkedEntityType: z.enum(['pc', 'npc', 'faction', 'session']).optional().nullable(),
  linkedEntityId: z.string().optional().nullable(),
  isRevealed: z.boolean().optional(),
});

export type CreateMapSchema = z.input<typeof createMapSchema>;
export type UpdateMapSchema = z.input<typeof updateMapSchema>;
export type CreateMapLayerSchema = z.input<typeof createMapLayerSchema>;
export type UpdateMapLayerSchema = z.input<typeof updateMapLayerSchema>;
export type CreateMapMarkerSchema = z.input<typeof createMapMarkerSchema>;
export type UpdateMapMarkerSchema = z.input<typeof updateMapMarkerSchema>;
export type MapMarkerDataJson = z.infer<typeof mapMarkerDataJsonSchema>;

// Faction schemas
export const relationTypeSchema = z.enum(['ally', 'enemy', 'neutral', 'vassal', 'patron', 'rival', 'trade']);

export const createFactionSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  parentFactionId: z.string().optional().nullable(),
});

export const updateFactionSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional().nullable(),
  parentFactionId: z.string().optional().nullable(),
});

export const createFactionRelationSchema = z.object({
  toFactionId: z.string().min(1, 'To faction ID is required'),
  relationType: relationTypeSchema,
  strength: z.number().min(-100).max(100).default(0),
  note: z.string().optional(),
});

export const updateFactionRelationSchema = z.object({
  relationType: relationTypeSchema.optional(),
  strength: z.number().min(-100).max(100).optional(),
  note: z.string().optional().nullable(),
});

export type CreateFactionSchema = z.input<typeof createFactionSchema>;
export type UpdateFactionSchema = z.input<typeof updateFactionSchema>;
export type CreateFactionRelationSchema = z.input<typeof createFactionRelationSchema>;
export type UpdateFactionRelationSchema = z.input<typeof updateFactionRelationSchema>;
export type RelationTypeSchema = z.infer<typeof relationTypeSchema>;

// NPC schemas
export const createNPCSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  alias: z.string().optional(),
  description: z.string().optional(),
  appearance: z.string().optional(),
  personality: z.string().optional(),
  motive: z.string().optional(),
  secret: z.string().optional(),
  avatarUrl: z.string().url().optional().nullable(),
  isRevealed: z.boolean().default(false),
  /** 建立時一併加入派系（可選） */
  factionId: z.string().uuid().optional().nullable(),
  factionRoleTitle: z.string().optional(),
  factionLoyalty: z.number().min(0).max(100).optional(),
  factionNote: z.string().optional(),
});

export const updateNPCSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  alias: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  appearance: z.string().optional().nullable(),
  personality: z.string().optional().nullable(),
  motive: z.string().optional().nullable(),
  secret: z.string().optional().nullable(),
  avatarUrl: z.string().url().optional().nullable(),
  isRevealed: z.boolean().optional(),
});

export const createNPCFactionMembershipSchema = z.object({
  factionId: z.string().min(1, 'Faction ID is required'),
  roleTitle: z.string().optional(),
  loyalty: z.number().min(0).max(100).default(50),
  note: z.string().optional(),
});

export const updateNPCFactionMembershipSchema = z.object({
  roleTitle: z.string().optional().nullable(),
  loyalty: z.number().min(0).max(100).optional(),
  note: z.string().optional().nullable(),
});

export type CreateNPCSchema = z.input<typeof createNPCSchema>;
export type UpdateNPCSchema = z.input<typeof updateNPCSchema>;
export type CreateNPCFactionMembershipSchema = z.input<typeof createNPCFactionMembershipSchema>;
export type UpdateNPCFactionMembershipSchema = z.input<typeof updateNPCFactionMembershipSchema>;

// Monster schemas
export const createMonsterSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  type: z.string().optional(),
  size: z.string().optional(),
  alignment: z.string().optional(),
  armorClass: z.number().min(0).optional(),
  hitPoints: z.number().min(1).optional(),
  speed: z.string().optional(),
  str: z.number().min(1).max(30).optional(),
  dex: z.number().min(1).max(30).optional(),
  con: z.number().min(1).max(30).optional(),
  int: z.number().min(1).max(30).optional(),
  wis: z.number().min(1).max(30).optional(),
  cha: z.number().min(1).max(30).optional(),
  skills: z.record(z.any()).optional(),
  senses: z.string().optional(),
  languages: z.string().optional(),
  challengeRating: z.string().optional(),
  traits: z.record(z.any()).optional(),
  actions: z.record(z.any()).optional(),
  legendaryActions: z.record(z.any()).optional(),
  imageUrl: z.string().url().optional().nullable(),
  notes: z.string().optional(),
});

export const updateMonsterSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional().nullable(),
  type: z.string().optional().nullable(),
  size: z.string().optional().nullable(),
  alignment: z.string().optional().nullable(),
  armorClass: z.number().min(0).optional(),
  hitPoints: z.number().min(1).optional(),
  speed: z.string().optional().nullable(),
  str: z.number().min(1).max(30).optional(),
  dex: z.number().min(1).max(30).optional(),
  con: z.number().min(1).max(30).optional(),
  int: z.number().min(1).max(30).optional(),
  wis: z.number().min(1).max(30).optional(),
  cha: z.number().min(1).max(30).optional(),
  skills: z.record(z.any()).optional().nullable(),
  senses: z.string().optional().nullable(),
  languages: z.string().optional().nullable(),
  challengeRating: z.string().optional().nullable(),
  traits: z.record(z.any()).optional().nullable(),
  actions: z.record(z.any()).optional().nullable(),
  legendaryActions: z.record(z.any()).optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export type CreateMonsterSchema = z.input<typeof createMonsterSchema>;
export type UpdateMonsterSchema = z.input<typeof updateMonsterSchema>;

// Item schemas
export const createItemSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  type: z.string().optional(),
  rarity: z.string().optional(),
  weight: z.number().min(0).optional(),
  value: z.number().min(0).optional(),
  properties: z.record(z.any()).optional(),
  attunement: z.boolean().default(false),
  cursed: z.boolean().default(false),
  imageUrl: z.string().url().optional().nullable(),
  notes: z.string().optional(),
  isRevealed: z.boolean().default(false),
});

export const updateItemSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional().nullable(),
  type: z.string().optional().nullable(),
  rarity: z.string().optional().nullable(),
  weight: z.number().min(0).optional(),
  value: z.number().min(0).optional(),
  properties: z.record(z.any()).optional().nullable(),
  attunement: z.boolean().optional(),
  cursed: z.boolean().optional(),
  imageUrl: z.string().url().optional().nullable(),
  notes: z.string().optional().nullable(),
  isRevealed: z.boolean().optional(),
});

export type CreateItemSchema = z.input<typeof createItemSchema>;
export type UpdateItemSchema = z.input<typeof updateItemSchema>;

// Lore (百科) schemas
export const createLoreCategorySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  sortOrder: z.number().int().default(0),
});

export const updateLoreCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional().nullable(),
  sortOrder: z.number().int().optional(),
});

export const createLoreEntrySchema = z.object({
  title: z.string().min(1, 'Title is required'),
  body: z.string().optional(),
  isRevealed: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});

export const updateLoreEntrySchema = z.object({
  title: z.string().min(1, 'Title is required').optional(),
  body: z.string().optional().nullable(),
  isRevealed: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export type CreateLoreCategorySchema = z.input<typeof createLoreCategorySchema>;
export type UpdateLoreCategorySchema = z.input<typeof updateLoreCategorySchema>;
export type CreateLoreEntrySchema = z.input<typeof createLoreEntrySchema>;
export type UpdateLoreEntrySchema = z.input<typeof updateLoreEntrySchema>;

// Location schemas
export const locationTypeSchema = z.enum(['general_building', 'functional_building', 'shop', 'tavern', 'inn', 'temple', 'guild', 'residence', 'dungeon', 'landmark', 'other']);

export const createLocationSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  type: locationTypeSchema.default('other'),
  npcId: z.string().uuid().optional().nullable(),
  x: z.number().min(0).max(100).default(0),
  y: z.number().min(0).max(100).default(0),
  isRevealed: z.boolean().default(false),
});

export const updateLocationSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional().nullable(),
  type: locationTypeSchema.optional(),
  npcId: z.string().uuid().optional().nullable(),
  x: z.number().min(0).max(100).optional(),
  y: z.number().min(0).max(100).optional(),
  isRevealed: z.boolean().optional(),
});

export const createLocationItemSchema = z.object({
  itemId: z.string().uuid(),
  quantity: z.number().min(1).default(1),
  price: z.number().min(0).optional().nullable(),
});

export const updateLocationItemSchema = z.object({
  quantity: z.number().min(1).optional(),
  price: z.number().min(0).optional().nullable(),
});

export type CreateLocationSchema = z.input<typeof createLocationSchema>;
export type UpdateLocationSchema = z.input<typeof updateLocationSchema>;
export type CreateLocationItemSchema = z.input<typeof createLocationItemSchema>;
export type UpdateLocationItemSchema = z.input<typeof updateLocationItemSchema>;
export type LocationTypeSchema = z.infer<typeof locationTypeSchema>;

// Generation schemas
export const generationKindSchema = z.enum(['map', 'scene', 'portrait']);

export const createGenerationSchema = z.object({
  kind: generationKindSchema,
  sessionId: z.string().optional().nullable(),
  requestJson: z.record(z.unknown()), // e.g., { prompt: "...", mapId?: "...", entityId?: "..." }
});

export type CreateGenerationSchema = z.input<typeof createGenerationSchema>;
export type GenerationKindSchema = z.infer<typeof generationKindSchema>;

// Story analysis schemas
export const analyzeStorySchema = z.object({
  storyContent: z.string().min(1, 'Story content is required'),
});
export type AnalyzeStorySchema = z.input<typeof analyzeStorySchema>;

// Combat / Encounter schemas
export const encounterStatusSchema = z.enum(['preparing', 'active', 'ended']);
export const combatantKindSchema = z.enum(['pc', 'monster']);

export const createEncounterSchema = z.object({
  name: z.string().min(1).default('戰鬥'),
  mapId: z.string().uuid().optional().nullable(),
  includeParticipants: z.boolean().default(true),
  monsters: z
    .array(
      z.object({
        monsterId: z.string().uuid(),
        count: z.number().int().min(1).max(20).default(1),
      })
    )
    .default([]),
});

export const updateEncounterSchema = z.object({
  name: z.string().min(1).optional(),
  mapId: z.string().uuid().optional().nullable(),
  status: encounterStatusSchema.optional(),
  round: z.number().int().min(1).optional(),
  turnIndex: z.number().int().min(0).optional(),
});

export const createCombatantSchema = z.object({
  kind: combatantKindSchema,
  pcId: z.string().uuid().optional().nullable(),
  monsterId: z.string().uuid().optional().nullable(),
  name: z.string().min(1),
  hpCurrent: z.number().int().min(0),
  hpMax: z.number().int().min(1),
  ac: z.number().int().min(0).default(10),
  initiative: z.number().int().default(0),
  tokenX: z.number().min(0).max(100).optional().nullable(),
  tokenY: z.number().min(0).max(100).optional().nullable(),
  tokenColor: z.string().optional().nullable(),
  isHidden: z.boolean().default(false),
  conditions: z.array(z.string()).default([]),
});

export const updateCombatantSchema = z.object({
  name: z.string().min(1).optional(),
  hpCurrent: z.number().int().min(0).optional(),
  hpMax: z.number().int().min(1).optional(),
  ac: z.number().int().min(0).optional(),
  initiative: z.number().int().optional(),
  tokenX: z.number().min(0).max(100).optional().nullable(),
  tokenY: z.number().min(0).max(100).optional().nullable(),
  tokenColor: z.string().optional().nullable(),
  isHidden: z.boolean().optional(),
  conditions: z.array(z.string()).optional(),
});

export type CreateEncounterSchema = z.input<typeof createEncounterSchema>;
export type UpdateEncounterSchema = z.input<typeof updateEncounterSchema>;
export type CreateCombatantSchema = z.input<typeof createCombatantSchema>;
export type UpdateCombatantSchema = z.input<typeof updateCombatantSchema>;
