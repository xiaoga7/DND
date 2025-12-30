import Fastify from 'fastify';
import cors from '@fastify/cors';
import path from 'path';
import {
  healthResponseSchema,
  createWorldSchema,
  updateWorldSchema,
  createSessionSchema,
  updateSessionSchema,
  createSessionLogSchema,
  createPCSchema,
  updatePCSchema,
  getProficiencyBonus,
  addParticipantSchema,
  rollDiceSchema,
  createMapSchema,
  updateMapSchema,
  createMapLayerSchema,
  updateMapLayerSchema,
  createMapMarkerSchema,
  updateMapMarkerSchema,
  createFactionSchema,
  updateFactionSchema,
  createFactionRelationSchema,
  updateFactionRelationSchema,
  createNPCSchema,
  updateNPCSchema,
  createNPCFactionMembershipSchema,
  updateNPCFactionMembershipSchema,
  createGenerationSchema,
  createMonsterSchema,
  updateMonsterSchema,
  createItemSchema,
  updateItemSchema,
  createLocationSchema,
  updateLocationSchema,
  createLocationItemSchema,
  updateLocationItemSchema,
  LocationType,
} from '@dnd/shared';
import { prisma } from './lib/prisma.js';
import { rollDiceFromNotation } from './lib/dice.js';
import { generationQueue, generationWorker } from './lib/queue.js';
import { ensureUploadsDir, saveUploadedImage } from './lib/file-storage.js';
import * as XLSX from 'xlsx';

const fastify = Fastify({
  logger: true,
});

// Register multipart for file uploads
// @ts-expect-error - multipart types
fastify.register(import('@fastify/multipart'), {
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Serve static files from uploads directory
fastify.register(import('@fastify/static'), {
  root: path.join(process.cwd(), 'apps', 'api', 'uploads'),
  prefix: '/uploads/',
});

// Register CORS
fastify.register(cors, {
  origin: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
});

// Health check endpoint
fastify.get('/health', async (request, reply) => {
  const response = healthResponseSchema.parse({ ok: true });
  return reply.code(200).send(response);
});

// Get all worlds
fastify.get('/worlds', async (request, reply) => {
  try {
    const worlds = await prisma.world.findMany({
      include: {
        sessions: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    return reply.code(200).send(worlds);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch worlds' });
  }
});

// Get world by id
fastify.get<{ Params: { id: string } }>('/worlds/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const world = await prisma.world.findUnique({
      where: { id },
      include: {
        sessions: true,
      },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    return reply.code(200).send(world);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch world' });
  }
});

// Create world
fastify.post('/worlds', async (request, reply) => {
  try {
    const body = createWorldSchema.parse(request.body);
    const world = await prisma.world.create({
      data: {
        name: body.name,
        description: body.description || null,
      },
      include: {
        sessions: true,
      },
    });
    return reply.code(201).send(world);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create world' });
  }
});

// Update world
fastify.patch<{ Params: { id: string }; Body: unknown }>('/worlds/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateWorldSchema.parse(request.body);

    // Check if world exists
    const existingWorld = await prisma.world.findUnique({
      where: { id },
    });

    if (!existingWorld) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const world = await prisma.world.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description || null }),
      },
      include: {
        sessions: true,
      },
    });

    return reply.code(200).send(world);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update world' });
  }
});

// Delete world
fastify.delete<{ Params: { id: string } }>('/worlds/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if world exists
    const existingWorld = await prisma.world.findUnique({
      where: { id },
    });

    if (!existingWorld) {
      return reply.code(404).send({ error: 'World not found' });
    }

    await prisma.world.delete({
      where: { id },
    });

    return reply.code(200).send({ message: 'World deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete world' });
  }
});

// ========== Sessions API ==========

// Get sessions by world id
fastify.get<{ Params: { id: string } }>('/worlds/:id/sessions', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const sessions = await prisma.session.findMany({
      where: { worldId: id },
      include: {
        sessionLogs: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return reply.code(200).send(sessions);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch sessions' });
  }
});

// Create session
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/sessions', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createSessionSchema.parse(request.body);

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const session = await prisma.session.create({
      data: {
        worldId: id,
        title: body.title,
        description: body.description || null,
        sessionDate: body.sessionDate ? new Date(body.sessionDate) : null,
      },
      include: {
        sessionLogs: true,
      },
    });

    return reply.code(201).send(session);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create session' });
  }
});

// Get session by id
fastify.get<{ Params: { id: string } }>('/sessions/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const session = await prisma.session.findUnique({
      where: { id },
      include: {
        sessionLogs: {
          orderBy: [{ pinned: 'desc' }, { createdAt: 'asc' }],
        },
        participants: {
          include: {
            pc: true,
          },
        },
        world: true,
      },
    });

    if (!session) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    return reply.code(200).send(session);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch session' });
  }
});

// Update session
fastify.patch<{ Params: { id: string }; Body: unknown }>('/sessions/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateSessionSchema.parse(request.body);

    // Check if session exists
    const existingSession = await prisma.session.findUnique({
      where: { id },
    });

    if (!existingSession) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    const session = await prisma.session.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.description !== undefined && { description: body.description || null }),
        ...(body.sessionDate !== undefined && {
          sessionDate: body.sessionDate ? new Date(body.sessionDate) : null,
        }),
      },
      include: {
        sessionLogs: {
          orderBy: [{ pinned: 'desc' }, { createdAt: 'asc' }],
        },
      },
    });

    return reply.code(200).send(session);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update session' });
  }
});

// Delete session
fastify.delete<{ Params: { id: string } }>('/sessions/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if session exists
    const existingSession = await prisma.session.findUnique({
      where: { id },
    });

    if (!existingSession) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    await prisma.session.delete({
      where: { id },
    });

    return reply.code(200).send({ message: 'Session deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete session' });
  }
});

// ========== Session Logs API ==========

// Get session logs
fastify.get<{ Params: { id: string } }>('/sessions/:id/logs', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if session exists
    const session = await prisma.session.findUnique({
      where: { id },
    });

    if (!session) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    const logs = await prisma.sessionLog.findMany({
      where: { sessionId: id },
      orderBy: [{ pinned: 'desc' }, { createdAt: 'asc' }],
    });

    return reply.code(200).send(logs);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch logs' });
  }
});

// Create session log
fastify.post<{ Params: { id: string }; Body: unknown }>('/sessions/:id/logs', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createSessionLogSchema.parse(request.body);

    // Check if session exists
    const session = await prisma.session.findUnique({
      where: { id },
    });

    if (!session) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    const log = await prisma.sessionLog.create({
      data: {
        sessionId: id,
        content: body.content,
        type: body.type,
        pinned: body.pinned || false,
      },
    });

    return reply.code(201).send(log);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create log' });
  }
});

// ========== Session Participants API ==========

// Add participant to session
fastify.post<{ Params: { id: string }; Body: unknown }>('/sessions/:id/participants', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = addParticipantSchema.parse(request.body);

    // Check if session exists
    const session = await prisma.session.findUnique({
      where: { id },
    });

    if (!session) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    // Check if PC exists
    const pc = await prisma.pC.findUnique({
      where: { id: body.pcId },
    });

    if (!pc) {
      return reply.code(404).send({ error: 'PC not found' });
    }

    // Check if already a participant
    const existing = await prisma.sessionParticipant.findUnique({
      where: {
        sessionId_pcId: {
          sessionId: id,
          pcId: body.pcId,
        },
      },
    });

    if (existing) {
      return reply.code(400).send({ error: 'PC is already a participant' });
    }

    const participant = await prisma.sessionParticipant.create({
      data: {
        sessionId: id,
        pcId: body.pcId,
      },
      include: {
        pc: true,
      },
    });

    return reply.code(201).send(participant);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to add participant' });
  }
});

// Remove participant from session
fastify.delete<{ Params: { id: string; pcId: string } }>('/sessions/:id/participants/:pcId', async (request, reply) => {
  try {
    const { id, pcId } = request.params;

    // Check if session exists
    const session = await prisma.session.findUnique({
      where: { id },
    });

    if (!session) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    // Check if participant exists
    const participant = await prisma.sessionParticipant.findUnique({
      where: {
        sessionId_pcId: {
          sessionId: id,
          pcId: pcId,
        },
      },
    });

    if (!participant) {
      return reply.code(404).send({ error: 'Participant not found' });
    }

    await prisma.sessionParticipant.delete({
      where: {
        sessionId_pcId: {
          sessionId: id,
          pcId: pcId,
        },
      },
    });

    return reply.code(200).send({ message: 'Participant removed successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to remove participant' });
  }
});

// ========== PCs API ==========

// Get PCs by world id
fastify.get<{ Params: { id: string } }>('/worlds/:id/pcs', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const pcs = await prisma.pC.findMany({
      where: { worldId: id },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return reply.code(200).send(pcs);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch PCs' });
  }
});

// Create PC
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/pcs', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createPCSchema.parse(request.body);

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    // Calculate proficiency bonus if not provided
    const profBonus = body.profBonus ?? getProficiencyBonus(body.level);

    const pc = await prisma.pC.create({
      data: {
        worldId: id,
        name: body.name,
        race: body.race || null,
        class: body.class || null,
        level: body.level,
        profBonus,
        str: body.str,
        dex: body.dex,
        con: body.con,
        int: body.int,
        wis: body.wis,
        cha: body.cha,
        hpCurrent: body.hpCurrent,
        hpMax: body.hpMax,
        ac: body.ac,
        speed: body.speed,
        skillsProficient: body.skillsProficient,
        savesProficient: body.savesProficient,
        inventory: body.inventory,
        notes: body.notes || null,
      },
    });

    return reply.code(201).send(pc);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create PC' });
  }
});

// Get PC by id
fastify.get<{ Params: { id: string } }>('/pcs/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const pc = await prisma.pC.findUnique({
      where: { id },
      include: {
        world: true,
      },
    });

    if (!pc) {
      return reply.code(404).send({ error: 'PC not found' });
    }

    return reply.code(200).send(pc);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch PC' });
  }
});

// Update PC (with optional sessionId for change log)
fastify.patch<{ Params: { id: string }; Body: unknown }>('/pcs/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updatePCSchema.parse(request.body);
    const sessionId = body.sessionId;

    // Check if PC exists
    const existingPC = await prisma.pC.findUnique({
      where: { id },
    });

    if (!existingPC) {
      return reply.code(404).send({ error: 'PC not found' });
    }

    // If sessionId is provided, validate session exists
    if (sessionId) {
      const session = await prisma.session.findUnique({
        where: { id: sessionId },
      });

      if (!session) {
        return reply.code(404).send({ error: 'Session not found' });
      }
    }

    // Calculate proficiency bonus if level changed
    let profBonus = body.profBonus;
    if (body.level !== undefined && profBonus === undefined) {
      profBonus = getProficiencyBonus(body.level);
    }

    // Build patch JSON for change log
    const patchJson: Record<string, { from: unknown; to: unknown }> = {};
    const updateData: Record<string, unknown> = {};

    // Track changes
    if (body.name !== undefined && body.name !== existingPC.name) {
      patchJson.name = { from: existingPC.name, to: body.name };
      updateData.name = body.name;
    }
    if (body.hpCurrent !== undefined && body.hpCurrent !== existingPC.hpCurrent) {
      patchJson.hpCurrent = { from: existingPC.hpCurrent, to: body.hpCurrent };
      updateData.hpCurrent = body.hpCurrent;
    }
    if (body.hpMax !== undefined && body.hpMax !== existingPC.hpMax) {
      patchJson.hpMax = { from: existingPC.hpMax, to: body.hpMax };
      updateData.hpMax = body.hpMax;
    }
    if (body.ac !== undefined && body.ac !== existingPC.ac) {
      patchJson.ac = { from: existingPC.ac, to: body.ac };
      updateData.ac = body.ac;
    }
    if (body.str !== undefined && body.str !== existingPC.str) {
      patchJson.str = { from: existingPC.str, to: body.str };
      updateData.str = body.str;
    }
    if (body.dex !== undefined && body.dex !== existingPC.dex) {
      patchJson.dex = { from: existingPC.dex, to: body.dex };
      updateData.dex = body.dex;
    }
    if (body.con !== undefined && body.con !== existingPC.con) {
      patchJson.con = { from: existingPC.con, to: body.con };
      updateData.con = body.con;
    }
    if (body.int !== undefined && body.int !== existingPC.int) {
      patchJson.int = { from: existingPC.int, to: body.int };
      updateData.int = body.int;
    }
    if (body.wis !== undefined && body.wis !== existingPC.wis) {
      patchJson.wis = { from: existingPC.wis, to: body.wis };
      updateData.wis = body.wis;
    }
    if (body.cha !== undefined && body.cha !== existingPC.cha) {
      patchJson.cha = { from: existingPC.cha, to: body.cha };
      updateData.cha = body.cha;
    }
    if (body.level !== undefined && body.level !== existingPC.level) {
      patchJson.level = { from: existingPC.level, to: body.level };
      updateData.level = body.level;
    }
    if (body.race !== undefined && body.race !== existingPC.race) {
      patchJson.race = { from: existingPC.race, to: body.race };
      updateData.race = body.race;
    }
    if (body.class !== undefined && body.class !== existingPC.class) {
      patchJson.class = { from: existingPC.class, to: body.class };
      updateData.class = body.class;
    }
    if (body.speed !== undefined && body.speed !== existingPC.speed) {
      patchJson.speed = { from: existingPC.speed, to: body.speed };
      updateData.speed = body.speed;
    }
    if (body.notes !== undefined && body.notes !== existingPC.notes) {
      patchJson.notes = { from: existingPC.notes, to: body.notes };
      updateData.notes = body.notes;
    }
    if (body.skillsProficient !== undefined) {
      patchJson.skillsProficient = { from: existingPC.skillsProficient, to: body.skillsProficient };
      updateData.skillsProficient = body.skillsProficient;
    }
    if (body.savesProficient !== undefined) {
      patchJson.savesProficient = { from: existingPC.savesProficient, to: body.savesProficient };
      updateData.savesProficient = body.savesProficient;
    }
    if (body.inventory !== undefined) {
      patchJson.inventory = { from: existingPC.inventory, to: body.inventory };
      updateData.inventory = body.inventory;
    }
    if (profBonus !== undefined && profBonus !== existingPC.profBonus) {
      updateData.profBonus = profBonus;
    }

    // Remove sessionId from updateData (it's only for change log tracking)
    delete (body as any).sessionId;

    // Update PC
    const pc = await prisma.pC.update({
      where: { id },
      data: updateData,
    });

    // Create change log if sessionId is provided and there are changes
    if (sessionId && Object.keys(patchJson).length > 0) {
      await prisma.characterChangeLog.create({
        data: {
          sessionId,
          characterType: 'pc',
          characterId: id,
          patchJson: patchJson as any,
        },
      });
    }

    return reply.code(200).send(pc);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update PC' });
  }
});

// ========== Dice Rolls API ==========

// Roll dice
fastify.post<{ Params: { id: string }; Body: unknown }>('/sessions/:id/dice', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = rollDiceSchema.parse(request.body);

    // Check if session exists
    const session = await prisma.session.findUnique({
      where: { id },
    });

    if (!session) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    // Roll dice
    const result = rollDiceFromNotation(body.notation);

    // Save to database
    const diceRoll = await prisma.diceRoll.create({
      data: {
        sessionId: id,
        notation: body.notation,
        label: body.label || null,
        individualRolls: result.individualRolls,
        total: result.total,
      },
    });

    return reply.code(201).send(diceRoll);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    if (error instanceof Error && error.message.includes('Invalid dice notation')) {
      return reply.code(400).send({ error: error.message });
    }
    return reply.code(500).send({ error: 'Failed to roll dice' });
  }
});

// Get dice rolls for a session
fastify.get<{ Params: { id: string } }>('/sessions/:id/dice', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if session exists
    const session = await prisma.session.findUnique({
      where: { id },
    });

    if (!session) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    const diceRolls = await prisma.diceRoll.findMany({
      where: { sessionId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return reply.code(200).send(diceRolls);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch dice rolls' });
  }
});

// ========== Maps API ==========

// Get all maps for a world
fastify.get<{ Params: { id: string } }>('/worlds/:id/maps', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const maps = await prisma.map.findMany({
      where: { worldId: id },
      include: {
        childMaps: true,
        layers: {
          orderBy: { sortOrder: 'asc' },
        },
        markers: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    return reply.code(200).send(maps);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch maps' });
  }
});

// Create map
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/maps', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createMapSchema.parse(request.body);

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    // Check if parent map exists and belongs to same world
    if (body.parentMapId) {
      const parentMap = await prisma.map.findUnique({
        where: { id: body.parentMapId },
      });

      if (!parentMap) {
        return reply.code(404).send({ error: 'Parent map not found' });
      }

      if (parentMap.worldId !== id) {
        return reply.code(400).send({ error: 'Parent map must belong to the same world' });
      }
    }

    const map = await prisma.map.create({
      data: {
        worldId: id,
        name: body.name,
        description: body.description || null,
        imageUrl: body.imageUrl || null,
        parentMapId: body.parentMapId || null,
      },
      include: {
        layers: true,
        markers: true,
        childMaps: true,
        parentMap: true,
      },
    });

    return reply.code(201).send(map);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create map' });
  }
});

// Get map by id
fastify.get<{ Params: { id: string } }>('/maps/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const map = await prisma.map.findUnique({
      where: { id },
      include: {
        childMaps: true,
        layers: {
          orderBy: { sortOrder: 'asc' },
        },
        markers: true,
        parentMap: true,
      },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    return reply.code(200).send(map);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch map' });
  }
});

// Update map
fastify.patch<{ Params: { id: string }; Body: unknown }>('/maps/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateMapSchema.parse(request.body);

    // Check if map exists
    const existingMap = await prisma.map.findUnique({
      where: { id },
    });

    if (!existingMap) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    // Check if parent map exists and belongs to same world (if provided)
    if (body.parentMapId !== undefined) {
      if (body.parentMapId) {
        const parentMap = await prisma.map.findUnique({
          where: { id: body.parentMapId },
        });

        if (!parentMap) {
          return reply.code(404).send({ error: 'Parent map not found' });
        }

        if (parentMap.worldId !== existingMap.worldId) {
          return reply.code(400).send({ error: 'Parent map must belong to the same world' });
        }

        // Prevent circular reference
        if (body.parentMapId === id) {
          return reply.code(400).send({ error: 'Map cannot be its own parent' });
        }
      }
    }

    const map = await prisma.map.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description || null }),
        ...(body.imageUrl !== undefined && { imageUrl: body.imageUrl || null }),
        ...(body.parentMapId !== undefined && { parentMapId: body.parentMapId || null }),
      },
      include: {
        layers: {
          orderBy: { sortOrder: 'asc' },
        },
        markers: true,
      },
    });

    return reply.code(200).send(map);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update map' });
  }
});

// Delete map
fastify.delete<{ Params: { id: string } }>('/maps/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if map exists
    const existingMap = await prisma.map.findUnique({
      where: { id },
    });

    if (!existingMap) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    await prisma.map.delete({
      where: { id },
    });

    return reply.code(200).send({ message: 'Map deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete map' });
  }
});

// ========== Map Layers API ==========

// Create map layer
fastify.post<{ Params: { id: string }; Body: unknown }>('/maps/:id/layers', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createMapLayerSchema.parse(request.body);

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    const layer = await prisma.mapLayer.create({
      data: {
        mapId: id,
        name: body.name,
        sortOrder: body.sortOrder,
        opacity: body.opacity,
      },
    });

    return reply.code(201).send(layer);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create layer' });
  }
});

// Update map layer
fastify.patch<{ Params: { id: string; layerId: string }; Body: unknown }>('/maps/:id/layers/:layerId', async (request, reply) => {
  try {
    const { id, layerId } = request.params;
    const body = updateMapLayerSchema.parse(request.body);

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    // Check if layer exists and belongs to map
    const existingLayer = await prisma.mapLayer.findUnique({
      where: { id: layerId },
    });

    if (!existingLayer) {
      return reply.code(404).send({ error: 'Layer not found' });
    }

    if (existingLayer.mapId !== id) {
      return reply.code(400).send({ error: 'Layer does not belong to this map' });
    }

    const layer = await prisma.mapLayer.update({
      where: { id: layerId },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.sortOrder !== undefined && { sortOrder: body.sortOrder }),
        ...(body.opacity !== undefined && { opacity: body.opacity }),
      },
    });

    return reply.code(200).send(layer);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update layer' });
  }
});

// Delete map layer
fastify.delete<{ Params: { id: string; layerId: string } }>('/maps/:id/layers/:layerId', async (request, reply) => {
  try {
    const { id, layerId } = request.params;

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    // Check if layer exists and belongs to map
    const existingLayer = await prisma.mapLayer.findUnique({
      where: { id: layerId },
    });

    if (!existingLayer) {
      return reply.code(404).send({ error: 'Layer not found' });
    }

    if (existingLayer.mapId !== id) {
      return reply.code(400).send({ error: 'Layer does not belong to this map' });
    }

    await prisma.mapLayer.delete({
      where: { id: layerId },
    });

    return reply.code(200).send({ message: 'Layer deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete layer' });
  }
});

// ========== Map Markers API ==========

// Create map marker
fastify.post<{ Params: { id: string }; Body: unknown }>('/maps/:id/markers', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createMapMarkerSchema.parse(request.body);

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    const marker = await prisma.mapMarker.create({
      data: {
        mapId: id,
        dataJson: body.dataJson as any,
        linkedEntityType: body.linkedEntityType || null,
        linkedEntityId: body.linkedEntityId || null,
      },
    });

    return reply.code(201).send(marker);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create marker' });
  }
});

// Update map marker
fastify.patch<{ Params: { id: string; markerId: string }; Body: unknown }>('/maps/:id/markers/:markerId', async (request, reply) => {
  try {
    const { id, markerId } = request.params;
    const body = updateMapMarkerSchema.parse(request.body);

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    // Check if marker exists and belongs to map
    const existingMarker = await prisma.mapMarker.findUnique({
      where: { id: markerId },
    });

    if (!existingMarker) {
      return reply.code(404).send({ error: 'Marker not found' });
    }

    if (existingMarker.mapId !== id) {
      return reply.code(400).send({ error: 'Marker does not belong to this map' });
    }

    const marker = await prisma.mapMarker.update({
      where: { id: markerId },
      data: {
        ...(body.dataJson !== undefined && { dataJson: body.dataJson as any }),
        ...(body.linkedEntityType !== undefined && { linkedEntityType: body.linkedEntityType || null }),
        ...(body.linkedEntityId !== undefined && { linkedEntityId: body.linkedEntityId || null }),
      },
    });

    return reply.code(200).send(marker);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update marker' });
  }
});

// Delete map marker
fastify.delete<{ Params: { id: string; markerId: string } }>('/maps/:id/markers/:markerId', async (request, reply) => {
  try {
    const { id, markerId } = request.params;

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    // Check if marker exists and belongs to map
    const existingMarker = await prisma.mapMarker.findUnique({
      where: { id: markerId },
    });

    if (!existingMarker) {
      return reply.code(404).send({ error: 'Marker not found' });
    }

    if (existingMarker.mapId !== id) {
      return reply.code(400).send({ error: 'Marker does not belong to this map' });
    }

    await prisma.mapMarker.delete({
      where: { id: markerId },
    });

    return reply.code(200).send({ message: 'Marker deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete marker' });
  }
});

// ========== Factions API ==========

// Get all factions for a world
fastify.get<{ Params: { id: string } }>('/worlds/:id/factions', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const factions = await prisma.faction.findMany({
      where: { worldId: id },
      include: {
        childFactions: true,
        relationsFrom: {
          include: {
            toFaction: true,
          },
        },
        relationsTo: {
          include: {
            fromFaction: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return reply.code(200).send(factions);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch factions' });
  }
});

// Create faction
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/factions', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createFactionSchema.parse(request.body);

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    // Check if parent faction exists and belongs to same world
    if (body.parentFactionId) {
      const parentFaction = await prisma.faction.findUnique({
        where: { id: body.parentFactionId },
      });

      if (!parentFaction) {
        return reply.code(404).send({ error: 'Parent faction not found' });
      }

      if (parentFaction.worldId !== id) {
        return reply.code(400).send({ error: 'Parent faction must belong to the same world' });
      }
    }

    const faction = await prisma.faction.create({
      data: {
        worldId: id,
        name: body.name,
        description: body.description || null,
        parentFactionId: body.parentFactionId || null,
      },
      include: {
        relationsFrom: {
          include: {
            toFaction: true,
          },
        },
        relationsTo: {
          include: {
            fromFaction: true,
          },
        },
      },
    });

    return reply.code(201).send(faction);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create faction' });
  }
});

// Get faction by id
fastify.get<{ Params: { id: string } }>('/factions/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const faction = await prisma.faction.findUnique({
      where: { id },
      include: {
        childFactions: true,
        parentFaction: true,
        relationsFrom: {
          include: {
            toFaction: true,
          },
        },
        relationsTo: {
          include: {
            fromFaction: true,
          },
        },
      },
    });

    if (!faction) {
      return reply.code(404).send({ error: 'Faction not found' });
    }

    return reply.code(200).send(faction);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch faction' });
  }
});

// Update faction
fastify.patch<{ Params: { id: string }; Body: unknown }>('/factions/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateFactionSchema.parse(request.body);

    // Check if faction exists
    const existingFaction = await prisma.faction.findUnique({
      where: { id },
    });

    if (!existingFaction) {
      return reply.code(404).send({ error: 'Faction not found' });
    }

    // Check if parent faction exists and belongs to same world (if provided)
    if (body.parentFactionId !== undefined) {
      if (body.parentFactionId) {
        const parentFaction = await prisma.faction.findUnique({
          where: { id: body.parentFactionId },
        });

        if (!parentFaction) {
          return reply.code(404).send({ error: 'Parent faction not found' });
        }

        if (parentFaction.worldId !== existingFaction.worldId) {
          return reply.code(400).send({ error: 'Parent faction must belong to the same world' });
        }

        // Prevent circular reference
        if (body.parentFactionId === id) {
          return reply.code(400).send({ error: 'Faction cannot be its own parent' });
        }
      }
    }

    const faction = await prisma.faction.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description || null }),
        ...(body.parentFactionId !== undefined && { parentFactionId: body.parentFactionId || null }),
      },
      include: {
        relationsFrom: {
          include: {
            toFaction: true,
          },
        },
        relationsTo: {
          include: {
            fromFaction: true,
          },
        },
      },
    });

    return reply.code(200).send(faction);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update faction' });
  }
});

// Delete faction
fastify.delete<{ Params: { id: string } }>('/factions/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if faction exists
    const existingFaction = await prisma.faction.findUnique({
      where: { id },
    });

    if (!existingFaction) {
      return reply.code(404).send({ error: 'Faction not found' });
    }

    await prisma.faction.delete({
      where: { id },
    });

    return reply.code(200).send({ message: 'Faction deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete faction' });
  }
});

// ========== Faction Relations API ==========

// Get all relations for a world
fastify.get<{ Params: { id: string } }>('/worlds/:id/faction-relations', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    // Get all factions for this world
    const factions = await prisma.faction.findMany({
      where: { worldId: id },
      select: { id: true },
    });

    const factionIds = factions.map((f) => f.id);

    const relations = await prisma.factionRelation.findMany({
      where: {
        fromFactionId: { in: factionIds },
      },
      include: {
        fromFaction: true,
        toFaction: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return reply.code(200).send(relations);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch faction relations' });
  }
});

// Create faction relation
fastify.post<{ Params: { id: string }; Body: unknown }>('/factions/:id/relations', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createFactionRelationSchema.parse(request.body);

    // Check if from faction exists
    const fromFaction = await prisma.faction.findUnique({
      where: { id },
    });

    if (!fromFaction) {
      return reply.code(404).send({ error: 'From faction not found' });
    }

    // Check if to faction exists and belongs to same world
    const toFaction = await prisma.faction.findUnique({
      where: { id: body.toFactionId },
    });

    if (!toFaction) {
      return reply.code(404).send({ error: 'To faction not found' });
    }

    if (toFaction.worldId !== fromFaction.worldId) {
      return reply.code(400).send({ error: 'Both factions must belong to the same world' });
    }

    if (id === body.toFactionId) {
      return reply.code(400).send({ error: 'Faction cannot have relation with itself' });
    }

    // Check if relation already exists
    const existing = await prisma.factionRelation.findUnique({
      where: {
        fromFactionId_toFactionId: {
          fromFactionId: id,
          toFactionId: body.toFactionId,
        },
      },
    });

    if (existing) {
      return reply.code(400).send({ error: 'Relation already exists' });
    }

    const relation = await prisma.factionRelation.create({
      data: {
        fromFactionId: id,
        toFactionId: body.toFactionId,
        relationType: body.relationType,
        strength: body.strength,
        note: body.note || null,
      },
      include: {
        fromFaction: true,
        toFaction: true,
      },
    });

    return reply.code(201).send(relation);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create faction relation' });
  }
});

// Update faction relation
fastify.patch<{ Params: { id: string; relationId: string }; Body: unknown }>('/factions/:id/relations/:relationId', async (request, reply) => {
  try {
    const { id, relationId } = request.params;
    const body = updateFactionRelationSchema.parse(request.body);

    // Check if faction exists
    const faction = await prisma.faction.findUnique({
      where: { id },
    });

    if (!faction) {
      return reply.code(404).send({ error: 'Faction not found' });
    }

    // Check if relation exists and belongs to faction
    const existingRelation = await prisma.factionRelation.findUnique({
      where: { id: relationId },
    });

    if (!existingRelation) {
      return reply.code(404).send({ error: 'Relation not found' });
    }

    if (existingRelation.fromFactionId !== id) {
      return reply.code(400).send({ error: 'Relation does not belong to this faction' });
    }

    const relation = await prisma.factionRelation.update({
      where: { id: relationId },
      data: {
        ...(body.relationType !== undefined && { relationType: body.relationType }),
        ...(body.strength !== undefined && { strength: body.strength }),
        ...(body.note !== undefined && { note: body.note || null }),
      },
      include: {
        fromFaction: true,
        toFaction: true,
      },
    });

    return reply.code(200).send(relation);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update faction relation' });
  }
});

// Delete faction relation
fastify.delete<{ Params: { id: string; relationId: string } }>('/factions/:id/relations/:relationId', async (request, reply) => {
  try {
    const { id, relationId } = request.params;

    // Check if faction exists
    const faction = await prisma.faction.findUnique({
      where: { id },
    });

    if (!faction) {
      return reply.code(404).send({ error: 'Faction not found' });
    }

    // Check if relation exists and belongs to faction
    const existingRelation = await prisma.factionRelation.findUnique({
      where: { id: relationId },
    });

    if (!existingRelation) {
      return reply.code(404).send({ error: 'Relation not found' });
    }

    if (existingRelation.fromFactionId !== id) {
      return reply.code(400).send({ error: 'Relation does not belong to this faction' });
    }

    await prisma.factionRelation.delete({
      where: { id: relationId },
    });

    return reply.code(200).send({ message: 'Relation deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete faction relation' });
  }
});

// ========== NPCs API ==========

// Get all NPCs for a world
fastify.get<{ Params: { id: string } }>('/worlds/:id/npcs', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const npcs = await prisma.nPC.findMany({
      where: { worldId: id },
      include: {
        factionMemberships: {
          include: {
            faction: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return reply.code(200).send(npcs);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch NPCs' });
  }
});

// Create NPC
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/npcs', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createNPCSchema.parse(request.body);

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const npc = await prisma.nPC.create({
      data: {
        worldId: id,
        name: body.name,
        alias: body.alias || null,
        description: body.description || null,
        appearance: body.appearance || null,
        personality: body.personality || null,
        motive: body.motive || null,
        secret: body.secret || null,
        avatarUrl: body.avatarUrl || null,
      },
      include: {
        factionMemberships: {
          include: {
            faction: true,
          },
        },
      },
    });

    return reply.code(201).send(npc);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create NPC' });
  }
});

// Get NPC by id
fastify.get<{ Params: { id: string } }>('/npcs/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const npc = await prisma.nPC.findUnique({
      where: { id },
      include: {
        factionMemberships: {
          include: {
            faction: true,
          },
        },
      },
    });

    if (!npc) {
      return reply.code(404).send({ error: 'NPC not found' });
    }

    return reply.code(200).send(npc);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch NPC' });
  }
});

// Update NPC
fastify.patch<{ Params: { id: string }; Body: unknown }>('/npcs/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateNPCSchema.parse(request.body);

    // Check if NPC exists
    const existingNPC = await prisma.nPC.findUnique({
      where: { id },
    });

    if (!existingNPC) {
      return reply.code(404).send({ error: 'NPC not found' });
    }

    const npc = await prisma.nPC.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.alias !== undefined && { alias: body.alias || null }),
        ...(body.description !== undefined && { description: body.description || null }),
        ...(body.appearance !== undefined && { appearance: body.appearance || null }),
        ...(body.personality !== undefined && { personality: body.personality || null }),
        ...(body.motive !== undefined && { motive: body.motive || null }),
        ...(body.secret !== undefined && { secret: body.secret || null }),
        ...(body.avatarUrl !== undefined && { avatarUrl: body.avatarUrl || null }),
      },
      include: {
        factionMemberships: {
          include: {
            faction: true,
          },
        },
      },
    });

    return reply.code(200).send(npc);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update NPC' });
  }
});

// Delete NPC
fastify.delete<{ Params: { id: string } }>('/npcs/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if NPC exists
    const existingNPC = await prisma.nPC.findUnique({
      where: { id },
    });

    if (!existingNPC) {
      return reply.code(404).send({ error: 'NPC not found' });
    }

    await prisma.nPC.delete({
      where: { id },
    });

    return reply.code(200).send({ message: 'NPC deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete NPC' });
  }
});

// ========== NPC Faction Memberships API ==========

// Create NPC faction membership
fastify.post<{ Params: { id: string }; Body: unknown }>('/npcs/:id/faction-memberships', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createNPCFactionMembershipSchema.parse(request.body);

    // Check if NPC exists
    const npc = await prisma.nPC.findUnique({
      where: { id },
    });

    if (!npc) {
      return reply.code(404).send({ error: 'NPC not found' });
    }

    // Check if faction exists and belongs to same world
    const faction = await prisma.faction.findUnique({
      where: { id: body.factionId },
    });

    if (!faction) {
      return reply.code(404).send({ error: 'Faction not found' });
    }

    if (faction.worldId !== npc.worldId) {
      return reply.code(400).send({ error: 'NPC and faction must belong to the same world' });
    }

    // Check if membership already exists
    const existing = await prisma.nPCFactionMembership.findUnique({
      where: {
        npcId_factionId: {
          npcId: id,
          factionId: body.factionId,
        },
      },
    });

    if (existing) {
      return reply.code(400).send({ error: 'Membership already exists' });
    }

    const membership = await prisma.nPCFactionMembership.create({
      data: {
        npcId: id,
        factionId: body.factionId,
        roleTitle: body.roleTitle || null,
        loyalty: body.loyalty,
        note: body.note || null,
      },
      include: {
        faction: true,
      },
    });

    return reply.code(201).send(membership);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create faction membership' });
  }
});

// Update NPC faction membership
fastify.patch<{ Params: { id: string; membershipId: string }; Body: unknown }>('/npcs/:id/faction-memberships/:membershipId', async (request, reply) => {
  try {
    const { id, membershipId } = request.params;
    const body = updateNPCFactionMembershipSchema.parse(request.body);

    // Check if NPC exists
    const npc = await prisma.nPC.findUnique({
      where: { id },
    });

    if (!npc) {
      return reply.code(404).send({ error: 'NPC not found' });
    }

    // Check if membership exists and belongs to NPC
    const existingMembership = await prisma.nPCFactionMembership.findUnique({
      where: { id: membershipId },
    });

    if (!existingMembership) {
      return reply.code(404).send({ error: 'Membership not found' });
    }

    if (existingMembership.npcId !== id) {
      return reply.code(400).send({ error: 'Membership does not belong to this NPC' });
    }

    const membership = await prisma.nPCFactionMembership.update({
      where: { id: membershipId },
      data: {
        ...(body.roleTitle !== undefined && { roleTitle: body.roleTitle || null }),
        ...(body.loyalty !== undefined && { loyalty: body.loyalty }),
        ...(body.note !== undefined && { note: body.note || null }),
      },
      include: {
        faction: true,
      },
    });

    return reply.code(200).send(membership);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update faction membership' });
  }
});

// Delete NPC faction membership
fastify.delete<{ Params: { id: string; membershipId: string } }>('/npcs/:id/faction-memberships/:membershipId', async (request, reply) => {
  try {
    const { id, membershipId } = request.params;

    // Check if NPC exists
    const npc = await prisma.nPC.findUnique({
      where: { id },
    });

    if (!npc) {
      return reply.code(404).send({ error: 'NPC not found' });
    }

    // Check if membership exists and belongs to NPC
    const existingMembership = await prisma.nPCFactionMembership.findUnique({
      where: { id: membershipId },
    });

    if (!existingMembership) {
      return reply.code(404).send({ error: 'Membership not found' });
    }

    if (existingMembership.npcId !== id) {
      return reply.code(400).send({ error: 'Membership does not belong to this NPC' });
    }

    await prisma.nPCFactionMembership.delete({
      where: { id: membershipId },
    });

    return reply.code(200).send({ message: 'Membership deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to delete faction membership' });
  }
});

// ========== Generations API ==========

// Create generation job
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/generations', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createGenerationSchema.parse(request.body);

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    // Validate sessionId if provided
    if (body.sessionId) {
      const session = await prisma.session.findUnique({
        where: { id: body.sessionId },
      });

      if (!session) {
        return reply.code(404).send({ error: 'Session not found' });
      }

      if (session.worldId !== id) {
        return reply.code(400).send({ error: 'Session must belong to the same world' });
      }
    }

    // Validate requestJson based on kind
    if (body.kind === 'map' && !body.requestJson.mapId) {
      return reply.code(400).send({ error: 'mapId is required for map generation' });
    }

    if (body.kind === 'scene' && !body.sessionId) {
      return reply.code(400).send({ error: 'sessionId is required for scene generation' });
    }

    if (body.kind === 'portrait') {
      if (!body.requestJson.entityType || !body.requestJson.entityId) {
        return reply.code(400).send({ error: 'entityType and entityId are required for portrait generation' });
      }
    }

    // Create generation record
    const generation = await prisma.generation.create({
      data: {
        worldId: id,
        sessionId: body.sessionId || null,
        kind: body.kind,
        status: 'queued',
        requestJson: body.requestJson as any,
      },
    });

    // Add job to queue
    await generationQueue.add(
      `generation-${generation.id}`,
      {
        generationId: generation.id,
        kind: body.kind,
        requestJson: body.requestJson,
        worldId: id,
        sessionId: body.sessionId || null,
      },
      {
        jobId: generation.id,
      }
    );

    return reply.code(201).send(generation);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create generation' });
  }
});

// Get generation by id
fastify.get<{ Params: { id: string } }>('/generations/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const generation = await prisma.generation.findUnique({
      where: { id },
    });

    if (!generation) {
      return reply.code(404).send({ error: 'Generation not found' });
    }

    return reply.code(200).send(generation);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch generation' });
  }
});

// Get generations for a world
fastify.get<{ Params: { id: string } }>('/worlds/:id/generations', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const generations = await prisma.generation.findMany({
      where: { worldId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return reply.code(200).send(generations);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch generations' });
  }
});

// ========== Monsters API ==========

// Get all monsters for a world
fastify.get<{ Params: { id: string } }>('/worlds/:id/monsters', async (request, reply) => {
  try {
    const { id } = request.params;

    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const monsters = await prisma.monster.findMany({
      where: { worldId: id },
      orderBy: { createdAt: 'asc' },
    });

    return reply.code(200).send(monsters);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch monsters' });
  }
});

// Create monster
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/monsters', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createMonsterSchema.parse(request.body);

    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const monster = await prisma.monster.create({
      data: {
        worldId: id,
        ...body,
      },
    });

    return reply.code(201).send(monster);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create monster' });
  }
});

// Get monster by ID
fastify.get<{ Params: { id: string } }>('/monsters/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    const monster = await prisma.monster.findUnique({
      where: { id },
    });

    if (!monster) {
      return reply.code(404).send({ error: 'Monster not found' });
    }

    return reply.code(200).send(monster);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch monster' });
  }
});

// Update monster
fastify.patch<{ Params: { id: string }; Body: unknown }>('/monsters/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateMonsterSchema.parse(request.body);

    const monster = await prisma.monster.update({
      where: { id },
      data: body,
    });

    return reply.code(200).send(monster);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    if (error instanceof Error && error.message.includes('Record to update not found')) {
      return reply.code(404).send({ error: 'Monster not found' });
    }
    return reply.code(500).send({ error: 'Failed to update monster' });
  }
});

// Delete monster
fastify.delete<{ Params: { id: string } }>('/monsters/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    await prisma.monster.delete({
      where: { id },
    });

    return reply.code(200).send({ message: 'Monster deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.message.includes('Record to delete does not exist')) {
      return reply.code(404).send({ error: 'Monster not found' });
    }
    return reply.code(500).send({ error: 'Failed to delete monster' });
  }
});

// ========== Items API ==========

// Get all items for a world
fastify.get<{ Params: { id: string } }>('/worlds/:id/items', async (request, reply) => {
  try {
    const { id } = request.params;

    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const items = await prisma.item.findMany({
      where: { worldId: id },
      orderBy: { createdAt: 'asc' },
    });

    return reply.code(200).send(items);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch items' });
  }
});

// Create item
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/items', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createItemSchema.parse(request.body);

    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const item = await prisma.item.create({
      data: {
        worldId: id,
        ...body,
      },
    });

    return reply.code(201).send(item);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create item' });
  }
});

// Get item by ID
fastify.get<{ Params: { id: string } }>('/items/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    const item = await prisma.item.findUnique({
      where: { id },
    });

    if (!item) {
      return reply.code(404).send({ error: 'Item not found' });
    }

    return reply.code(200).send(item);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch item' });
  }
});

// Update item
fastify.patch<{ Params: { id: string }; Body: unknown }>('/items/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateItemSchema.parse(request.body);

    const item = await prisma.item.update({
      where: { id },
      data: body,
    });

    return reply.code(200).send(item);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    if (error instanceof Error && error.message.includes('Record to update not found')) {
      return reply.code(404).send({ error: 'Item not found' });
    }
    return reply.code(500).send({ error: 'Failed to update item' });
  }
});

// Delete item
fastify.delete<{ Params: { id: string } }>('/items/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    await prisma.item.delete({
      where: { id },
    });

    return reply.code(200).send({ message: 'Item deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.message.includes('Record to delete does not exist')) {
      return reply.code(404).send({ error: 'Item not found' });
    }
    return reply.code(500).send({ error: 'Failed to delete item' });
  }
});

// ========== Locations API ==========

// Import locations from Excel
fastify.post<{ Params: { id: string } }>('/maps/:id/import-locations', async (request, reply) => {
  try {
    const { id } = request.params;

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    // @ts-ignore - multipart types
    const data = await request.file();

    if (!data) {
      return reply.code(400).send({ error: 'No file uploaded' });
    }

    const buffer = await data.toBuffer();
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    const results = [];

    for (const row of jsonData as any[]) {
      const name = row['Name'] || row['name'];
      if (!name) continue;

      const description = row['Description'] || row['description'];
      const type = row['Type'] || row['type'] || 'other';
      const x = Number(row['X'] || row['x'] || 0);
      const y = Number(row['Y'] || row['y'] || 0);
      const isVisible = row['Visible'] === true || row['Visible'] === 'TRUE' || row['visible'] === true;

      // Upsert location (Update if name exists in map, else create)
      const locationType = Object.values(LocationType).includes(type as any) ? (type as any) : 'other';

      const existing = await prisma.location.findFirst({
        where: { mapId: id, name },
      });

      let location;
      if (existing) {
        location = await prisma.location.update({
          where: { id: existing.id },
          data: {
            description,
            type: locationType,
            x,
            y,
            isVisible,
          },
        });
      } else {
        location = await prisma.location.create({
          data: {
            mapId: id,
            name,
            description,
            type: locationType,
            x,
            y,
            isVisible,
          },
        });
      }
      results.push(location);
    }

    return reply.code(200).send({ message: `Imported ${results.length} locations`, locations: results });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to import locations' });
  }
});

// Export locations to Excel
fastify.get<{ Params: { id: string } }>('/maps/:id/export-locations', async (request, reply) => {
  try {
    const { id } = request.params;

    const locations = await prisma.location.findMany({
      where: { mapId: id },
      orderBy: { name: 'asc' },
    });

    const data = locations.map(loc => ({
      Name: loc.name,
      Description: loc.description,
      Type: loc.type,
      X: loc.x,
      Y: loc.y,
      Visible: loc.isVisible
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Locations');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    reply.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    reply.header('Content-Disposition', `attachment; filename="locations-${id}.xlsx"`);
    return reply.send(buffer);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to export locations' });
  }
});

// Get all locations for a map
fastify.get<{ Params: { id: string }; Querystring: { dmMode?: string } }>('/maps/:id/locations', async (request, reply) => {
  try {
    const { id } = request.params;
    const { dmMode } = request.query;
    const isDm = dmMode === 'true';

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    const whereClause: any = { mapId: id };
    if (!isDm) {
      whereClause.isVisible = true;
    }

    const locations = await prisma.location.findMany({
      where: whereClause,
      include: {
        npc: true,
        items: {
          where: isDm ? {} : { isVisible: true },
          include: {
            item: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return reply.code(200).send(locations);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch locations' });
  }
});

// Create location
fastify.post<{ Params: { id: string }; Body: unknown }>('/maps/:id/locations', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createLocationSchema.parse(request.body);

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    // Validate NPC if provided
    if (body.npcId) {
      const npc = await prisma.nPC.findUnique({
        where: { id: body.npcId },
      });

      if (!npc) {
        return reply.code(404).send({ error: 'NPC not found' });
      }

      if (npc.worldId !== map.worldId) {
        return reply.code(400).send({ error: 'NPC must belong to the same world as the map' });
      }
    }

    // @ts-ignore - isVisible might not be in Zod schema yet
    const isVisible = (body as any).isVisible !== undefined ? (body as any).isVisible : false;

    const location = await prisma.location.create({
      data: {
        mapId: id,
        name: body.name,
        description: body.description || null,
        type: body.type,
        npcId: body.npcId || null,
        x: body.x || 0,
        y: body.y || 0,
        isVisible: isVisible,
      },
      include: {
        npc: true,
        items: {
          include: {
            item: true,
          },
        },
      },
    });

    return reply.code(201).send(location);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create location' });
  }
});

// Get location by id
fastify.get<{ Params: { id: string } }>('/locations/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const location = await prisma.location.findUnique({
      where: { id },
      include: {
        npc: true,
        items: {
          include: {
            item: true,
          },
        },
      },
    });

    if (!location) {
      return reply.code(404).send({ error: 'Location not found' });
    }

    return reply.code(200).send(location);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch location' });
  }
});

// Update location
fastify.patch<{ Params: { id: string }; Body: unknown }>('/locations/:id', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateLocationSchema.parse(request.body);

    // Check if location exists
    const existingLocation = await prisma.location.findUnique({
      where: { id },
      include: { map: true },
    });

    if (!existingLocation) {
      return reply.code(404).send({ error: 'Location not found' });
    }

    // Validate NPC if provided
    if (body.npcId !== undefined && body.npcId !== null) {
      const npc = await prisma.nPC.findUnique({
        where: { id: body.npcId },
      });

      if (!npc) {
        return reply.code(404).send({ error: 'NPC not found' });
      }

      if (npc.worldId !== existingLocation.map.worldId) {
        return reply.code(400).send({ error: 'NPC must belong to the same world as the map' });
      }
    }

    // @ts-ignore
    const isVisible = (body as any).isVisible;

    const location = await prisma.location.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description || null }),
        ...(body.type !== undefined && { type: body.type }),
        ...(body.npcId !== undefined && { npcId: body.npcId || null }),
        ...(body.x !== undefined && { x: body.x }),
        ...(body.y !== undefined && { y: body.y }),
        ...(isVisible !== undefined && { isVisible: isVisible }),
      },
      include: {
        npc: true,
        items: {
          include: {
            item: true,
          },
        },
      },
    });

    return reply.code(200).send(location);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    if (error instanceof Error && error.message.includes('Record to update not found')) {
      return reply.code(404).send({ error: 'Location not found' });
    }
    return reply.code(500).send({ error: 'Failed to update location' });
  }
});

// Delete location
fastify.delete<{ Params: { id: string } }>('/locations/:id', async (request, reply) => {
  try {
    const { id } = request.params;

    await prisma.location.delete({
      where: { id },
    });

    return reply.code(200).send({ message: 'Location deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.message.includes('Record to delete does not exist')) {
      return reply.code(404).send({ error: 'Location not found' });
    }
    return reply.code(500).send({ error: 'Failed to delete location' });
  }
});

// ========== Location Items API ==========

// Add item to location
fastify.post<{ Params: { id: string }; Body: unknown }>('/locations/:id/items', async (request, reply) => {
  try {
    const { id } = request.params;
    const body = createLocationItemSchema.parse(request.body);

    // Check if location exists
    const location = await prisma.location.findUnique({
      where: { id },
    });

    if (!location) {
      return reply.code(404).send({ error: 'Location not found' });
    }

    // All location types can have items now

    // Check if item exists
    const item = await prisma.item.findUnique({
      where: { id: body.itemId },
    });

    if (!item) {
      return reply.code(404).send({ error: 'Item not found' });
    }

    // Check if item already exists in location
    const existingLocationItem = await prisma.locationItem.findUnique({
      where: {
        locationId_itemId: {
          locationId: id,
          itemId: body.itemId,
        },
      },
    });

    if (existingLocationItem) {
      return reply.code(400).send({ error: 'Item already exists in this location' });
    }

    // @ts-ignore
    const isVisible = (body as any).isVisible !== undefined ? (body as any).isVisible : true;

    const locationItem = await prisma.locationItem.create({
      data: {
        locationId: id,
        itemId: body.itemId,
        quantity: body.quantity || 1,
        price: body.price !== undefined ? body.price : null,
        isVisible: isVisible,
      },
      include: {
        item: true,
      },
    });

    return reply.code(201).send(locationItem);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to add item to location' });
  }
});

// Update location item
fastify.patch<{ Params: { id: string; itemId: string }; Body: unknown }>('/locations/:id/items/:itemId', async (request, reply) => {
  try {
    const { id, itemId } = request.params;
    const body = updateLocationItemSchema.parse(request.body);

    // Check if location item exists
    const existingLocationItem = await prisma.locationItem.findUnique({
      where: {
        locationId_itemId: {
          locationId: id,
          itemId: itemId,
        },
      },
    });

    if (!existingLocationItem) {
      return reply.code(404).send({ error: 'Location item not found' });
    }

    // @ts-ignore
    const isVisible = (body as any).isVisible;

    const locationItem = await prisma.locationItem.update({
      where: {
        locationId_itemId: {
          locationId: id,
          itemId: itemId,
        },
      },
      data: {
        ...(body.quantity !== undefined && { quantity: body.quantity }),
        ...(body.price !== undefined && { price: body.price !== null ? body.price : null }),
        ...(isVisible !== undefined && { isVisible: isVisible }),
      },
      include: {
        item: true,
      },
    });

    return reply.code(200).send(locationItem);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update location item' });
  }
});

// Delete location item
fastify.delete<{ Params: { id: string; itemId: string } }>('/locations/:id/items/:itemId', async (request, reply) => {
  try {
    const { id, itemId } = request.params;

    await prisma.locationItem.delete({
      where: {
        locationId_itemId: {
          locationId: id,
          itemId: itemId,
        },
      },
    });

    return reply.code(200).send({ message: 'Location item deleted successfully' });
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.message.includes('Record to delete does not exist')) {
      return reply.code(404).send({ error: 'Location item not found' });
    }
    return reply.code(500).send({ error: 'Failed to delete location item' });
  }
});

// ========== Image Upload API ==========

// Upload image for NPC, Monster, or Item
fastify.post<{ Params: { category: string } }>('/upload/:category', async (request, reply) => {
  try {
    const { category } = request.params;

    if (!['npc', 'monster', 'item'].includes(category)) {
      return reply.code(400).send({ error: 'Invalid category. Must be npc, monster, or item' });
    }

    // @ts-ignore - multipart types
    const data = await request.file();

    if (!data) {
      return reply.code(400).send({ error: 'No file uploaded' });
    }

    // Validate file type
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedMimeTypes.includes(data.mimetype)) {
      return reply.code(400).send({ error: 'Invalid file type. Only images are allowed' });
    }

    // Read file buffer
    const buffer = await data.toBuffer();

    // Save file
    const relativePath = await saveUploadedImage(
      buffer,
      data.filename || 'upload.jpg',
      category as 'npc' | 'monster' | 'item'
    );

    const imageUrl = `/uploads/${relativePath}`;

    return reply.code(200).send({ imageUrl });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to upload image' });
  }
});

const start = async () => {
  try {
    // Ensure uploads directory exists
    await ensureUploadsDir();
    
    const port = Number(process.env.PORT) || 3000;
    const host = process.env.HOST || '0.0.0.0';
    await fastify.listen({ port, host });
    console.log(`🚀 Server listening on http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

// Graceful shutdown
const shutdown = async () => {
  await prisma.$disconnect();
  await fastify.close();
  // Close queue and worker connections
  await generationQueue.close();
  await generationWorker.close();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start();

