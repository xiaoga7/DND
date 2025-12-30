import { z } from 'zod';

export const healthResponseSchema = z.object({
  ok: z.boolean(),
});

export type HealthResponseSchema = z.infer<typeof healthResponseSchema>;

// World schemas
export const createWorldSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
});

export const updateWorldSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional(),
});

export type CreateWorldSchema = z.infer<typeof createWorldSchema>;
export type UpdateWorldSchema = z.infer<typeof updateWorldSchema>;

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
});

export type CreateSessionSchema = z.infer<typeof createSessionSchema>;
export type UpdateSessionSchema = z.infer<typeof updateSessionSchema>;
export type CreateSessionLogSchema = z.infer<typeof createSessionLogSchema>;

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
  inventory: z.array(z.string()).default([]),
  notes: z.string().optional(),
});

export const updatePCSchema = z.object({
  name: z.string().min(1).optional(),
  race: z.string().optional().nullable(),
  class: z.string().optional().nullable(),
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
  inventory: z.array(z.string()).optional(),
  notes: z.string().optional().nullable(),
  sessionId: z.string().optional(), // For change log tracking
});

export type CreatePCSchema = z.infer<typeof createPCSchema>;
export type UpdatePCSchema = z.infer<typeof updatePCSchema>;

// Session Participant schemas
export const addParticipantSchema = z.object({
  pcId: z.string().min(1, 'PC ID is required'),
});

export type AddParticipantSchema = z.infer<typeof addParticipantSchema>;

// Dice roll schemas
export const rollDiceSchema = z.object({
  notation: z.string().min(1, 'Notation is required'), // e.g., "1d20+5", "2d6", "1d20+3 adv"
  label: z.string().optional(),
});

export type RollDiceSchema = z.infer<typeof rollDiceSchema>;

// Map schemas
export const createMapSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  imageUrl: z.string().url().optional().nullable(),
  parentMapId: z.string().optional().nullable(),
});

export const updateMapSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  parentMapId: z.string().optional().nullable(),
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
});

export const updateMapMarkerSchema = z.object({
  dataJson: mapMarkerDataJsonSchema.optional(),
  linkedEntityType: z.enum(['pc', 'npc', 'faction', 'session']).optional().nullable(),
  linkedEntityId: z.string().optional().nullable(),
});

export type CreateMapSchema = z.infer<typeof createMapSchema>;
export type UpdateMapSchema = z.infer<typeof updateMapSchema>;
export type CreateMapLayerSchema = z.infer<typeof createMapLayerSchema>;
export type UpdateMapLayerSchema = z.infer<typeof updateMapLayerSchema>;
export type CreateMapMarkerSchema = z.infer<typeof createMapMarkerSchema>;
export type UpdateMapMarkerSchema = z.infer<typeof updateMapMarkerSchema>;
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

export type CreateFactionSchema = z.infer<typeof createFactionSchema>;
export type UpdateFactionSchema = z.infer<typeof updateFactionSchema>;
export type CreateFactionRelationSchema = z.infer<typeof createFactionRelationSchema>;
export type UpdateFactionRelationSchema = z.infer<typeof updateFactionRelationSchema>;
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

export type CreateNPCSchema = z.infer<typeof createNPCSchema>;
export type UpdateNPCSchema = z.infer<typeof updateNPCSchema>;
export type CreateNPCFactionMembershipSchema = z.infer<typeof createNPCFactionMembershipSchema>;
export type UpdateNPCFactionMembershipSchema = z.infer<typeof updateNPCFactionMembershipSchema>;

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

export type CreateMonsterSchema = z.infer<typeof createMonsterSchema>;
export type UpdateMonsterSchema = z.infer<typeof updateMonsterSchema>;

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
});

export type CreateItemSchema = z.infer<typeof createItemSchema>;
export type UpdateItemSchema = z.infer<typeof updateItemSchema>;

// Location schemas
export const locationTypeSchema = z.enum(['general_building', 'functional_building', 'shop', 'tavern', 'inn', 'temple', 'guild', 'residence', 'dungeon', 'landmark', 'other']);

export const createLocationSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  type: locationTypeSchema.default('other'),
  npcId: z.string().uuid().optional().nullable(),
  x: z.number().min(0).max(100).default(0),
  y: z.number().min(0).max(100).default(0),
});

export const updateLocationSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  description: z.string().optional().nullable(),
  type: locationTypeSchema.optional(),
  npcId: z.string().uuid().optional().nullable(),
  x: z.number().min(0).max(100).optional(),
  y: z.number().min(0).max(100).optional(),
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

export type CreateLocationSchema = z.infer<typeof createLocationSchema>;
export type UpdateLocationSchema = z.infer<typeof updateLocationSchema>;
export type CreateLocationItemSchema = z.infer<typeof createLocationItemSchema>;
export type UpdateLocationItemSchema = z.infer<typeof updateLocationItemSchema>;
export type LocationTypeSchema = z.infer<typeof locationTypeSchema>;

// Generation schemas
export const generationKindSchema = z.enum(['map', 'scene', 'portrait']);

export const createGenerationSchema = z.object({
  kind: generationKindSchema,
  sessionId: z.string().optional().nullable(),
  requestJson: z.record(z.unknown()), // e.g., { prompt: "...", mapId?: "...", entityId?: "..." }
});

export type CreateGenerationSchema = z.infer<typeof createGenerationSchema>;
export type GenerationKindSchema = z.infer<typeof generationKindSchema>;

