import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import path from 'path';
import { fileURLToPath } from 'url';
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
  analyzeStorySchema,
  userRoleSchema,
  loginSchema,
  registerSchema,
  updateSessionLogSchema,
  createLoreCategorySchema,
  updateLoreCategorySchema,
  createLoreEntrySchema,
  updateLoreEntrySchema,
} from '@dnd/shared';
import jwt from '@fastify/jwt';
import bcrypt from 'bcrypt';
import { prisma } from './lib/prisma.js';
import { Prisma } from '@prisma/client';
import { rollDiceFromNotation } from './lib/dice.js';
import { generationQueue, generationWorker } from './lib/queue.js';
import { ensureUploadsDir, saveUploadedImage } from './lib/file-storage.js';
import { analyzeStory } from './lib/gemini.js';
import { registerCombatRoutes } from './combat-routes.js';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: any;
    requireDM: any;
  }
}

const fastify = Fastify({
  logger: true,
});

// Register JWT
fastify.register(jwt, {
  secret: process.env.JWT_SECRET || 'supersecret',
});

// Authentication decoration
fastify.decorate('authenticate', async (request: any, reply: any) => {
  try {
    await request.jwtVerify();
  } catch (err) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
});

fastify.decorate('requireDM', async (request: any, reply: any) => {
  if (request.user?.role !== 'DM') {
    return reply.code(403).send({ error: 'Forbidden: DM role required' });
  }
});

// Register multipart for file uploads
fastify.register(import('@fastify/multipart'), {
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Serve static files from uploads directory
// Use __dirname to get the correct path regardless of where the process is started from
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
fastify.register(import('@fastify/static'), {
  root: path.join(__dirname, '../uploads'),
  prefix: '/uploads/',
});

// WebSocket support
fastify.register(import('@fastify/websocket'));

// Map to store session connections: sessionId -> Set of WebSocket connections
const sessionConnections = new Map<string, Set<any>>();

function broadcastToSession(sessionId: string, type: string, payload: any) {
  const connections = sessionConnections.get(sessionId);
  if (connections) {
    const message = JSON.stringify({ type, payload });
    connections.forEach((socket) => {
      if (socket.readyState === 1) { // 1 = OPEN
        socket.send(message);
      }
    });
  }
}

async function broadcastToWorldSessions(worldId: string, type: string, payload: any) {
  // Find all active sessions for this world
  const activeSessionIds = Array.from(sessionConnections.keys());
  const sessions = await prisma.session.findMany({
    where: {
      id: { in: activeSessionIds },
      worldId,
    },
    select: { id: true },
  });

  sessions.forEach((s) => {
    broadcastToSession(s.id, type, payload);
  });
}

// Global hooks for generation updates
generationWorker.on('active', async (job) => {
  const { sessionId, generationId } = job.data as { sessionId: string, generationId: string };
  if (sessionId) {
    broadcastToSession(sessionId, 'generation_running', { generationId });
  }
});

generationWorker.on('completed', async (job) => {
  const { kind, sessionId, generationId } = job.data as { kind: string, sessionId: string, generationId: string };
  if (sessionId) {
    const gen = await prisma.generation.findUnique({ where: { id: generationId } });
    broadcastToSession(sessionId, 'generation_success', { generationId, kind, result: gen });
    if (kind === 'scene') {
      broadcastToSession(sessionId, 'scene_generated', gen);
    }
  }
});

generationWorker.on('failed', async (job, err) => {
  const data = job?.data as { sessionId: string, generationId: string } | undefined;
  if (data?.sessionId) {
    broadcastToSession(data.sessionId, 'generation_failed', { generationId: data.generationId, error: err.message });
  }
});

// WebSocket route
fastify.get('/ws/sessions/:id', { websocket: true }, (connection, req) => {
  const { id } = req.params as { id: string };

  if (!sessionConnections.has(id)) {
    sessionConnections.set(id, new Set());
  }

  const connections = sessionConnections.get(id)!;
  connections.add(connection.socket);

  fastify.log.info(`WebSocket connected to session ${id}. Total connections: ${connections.size}`);

  connection.socket.on('close', () => {
    connections.delete(connection.socket);
    if (connections.size === 0) {
      sessionConnections.delete(id);
    }
    fastify.log.info(`WebSocket disconnected from session ${id}. Remaining: ${connections.size}`);
  });
});

// Register CORS
fastify.register(cors, {
  origin: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});

// Health check endpoint
fastify.get('/health', async (request, reply) => {
  const response = healthResponseSchema.parse({ ok: true });
  return reply.code(200).send(response);
});

// ========== Auth API ==========

// Register
fastify.post('/auth/register', async (request, reply) => {
  try {
    const body = registerSchema.parse(request.body);
    const hashedPassword = await bcrypt.hash(body.password, 10);

    const user = await prisma.user.create({
      data: {
        username: body.username,
        passwordHash: hashedPassword,
        role: body.role as any,
      },
    });

    const token = fastify.jwt.sign({
      id: user.id,
      username: user.username,
      role: user.role,
    });

    return reply.code(201).send({
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return reply.code(400).send({ error: 'Username already exists' });
    }
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to register user' });
  }
});

// Login
fastify.post('/auth/login', async (request, reply) => {
  try {
    const body = loginSchema.parse(request.body);

    const user = await prisma.user.findUnique({
      where: { username: body.username },
    });

    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      return reply.code(401).send({ error: 'Invalid username or password' });
    }

    const token = fastify.jwt.sign({
      id: user.id,
      username: user.username,
      role: user.role,
    });

    return reply.code(200).send({
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to login' });
  }
});

// List users (DM only — for PC binding)
fastify.get('/users', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        role: true,
        createdAt: true,
      },
      orderBy: { username: 'asc' },
    });
    return reply.code(200).send(users);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch users' });
  }
});

// Get all worlds
fastify.get('/worlds', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const userRole = request.user.role;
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
fastify.get<{ Params: { id: string } }>('/worlds/:id', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;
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
fastify.post('/worlds', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.patch<{ Params: { id: string }; Body: unknown }>('/worlds/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.delete<{ Params: { id: string } }>('/worlds/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/sessions', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;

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
          ...(userRole === 'PLAYER' ? { where: { isRevealed: true } } : {}),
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/sessions', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/sessions/:id', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;
    const session = await prisma.session.findUnique({
      where: { id },
      include: {
        sessionLogs: {
          ...(userRole === 'PLAYER' ? { where: { isRevealed: true } } : {}),
          orderBy: [{ pinned: 'desc' }, { createdAt: 'asc' }],
        },
        participants: {
          include: {
            pc: {
              include: {
                user: {
                  select: { id: true, username: true, role: true },
                },
              },
            },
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
fastify.patch<{ Params: { id: string }; Body: unknown }>('/sessions/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.delete<{ Params: { id: string } }>('/sessions/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/sessions/:id/logs', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;

    // Check if session exists
    const session = await prisma.session.findUnique({
      where: { id },
    });

    if (!session) {
      return reply.code(404).send({ error: 'Session not found' });
    }

    const logs = await prisma.sessionLog.findMany({
      where: {
        sessionId: id,
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
      },
      orderBy: [{ pinned: 'desc' }, { createdAt: 'asc' }],
    });

    return reply.code(200).send(logs);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch logs' });
  }
});

// Create session log
fastify.post<{ Params: { id: string }; Body: unknown }>('/sessions/:id/logs', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
        isRevealed: body.isRevealed ?? true,
      },
    });

    broadcastToSession(id, 'session_log_added', log);

    return reply.code(201).send(log);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to create log' });
  }
});

// Update session log
fastify.patch<{ Params: { id: string; logId: string }; Body: unknown }>('/sessions/:id/logs/:logId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
  try {
    const { id, logId } = request.params;
    const body = updateSessionLogSchema.parse(request.body);

    const existingLog = await prisma.sessionLog.findUnique({
      where: { id: logId },
    });

    if (!existingLog || existingLog.sessionId !== id) {
      return reply.code(404).send({ error: 'Session log not found' });
    }

    const log = await prisma.sessionLog.update({
      where: { id: logId },
      data: {
        ...(body.content !== undefined && { content: body.content }),
        ...(body.type !== undefined && { type: body.type }),
        ...(body.pinned !== undefined && { pinned: body.pinned }),
        ...(body.isRevealed !== undefined && { isRevealed: body.isRevealed }),
      },
    });

    broadcastToSession(id, 'session_log_updated', log);

    return reply.code(200).send(log);
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    return reply.code(500).send({ error: 'Failed to update log' });
  }
});

// ========== Session Participants API ==========

// Add participant to session
fastify.post<{ Params: { id: string }; Body: unknown }>('/sessions/:id/participants', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.delete<{ Params: { id: string; pcId: string } }>('/sessions/:id/participants/:pcId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/pcs', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
      include: {
        user: {
          select: { id: true, username: true, role: true },
        },
      },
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/pcs', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
        userId: body.userId || null,
        name: body.name,
        race: body.race || null,
        class: body.class || null,
        background: body.background || null,
        backgroundFeature: body.backgroundFeature || null,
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
        raceTraits: body.raceTraits,
        classTraits: body.classTraits,
        backgroundTraits: body.backgroundTraits,
        personalityTraits: body.personalityTraits,
        ideals: body.ideals || null,
        bonds: body.bonds || null,
        flaws: body.flaws || null,
        appearanceTraits: body.appearanceTraits,
        inventory: body.inventory,
        notes: body.notes || null,
      },
      include: {
        user: {
          select: { id: true, username: true, role: true },
        },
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
fastify.get<{ Params: { id: string } }>('/pcs/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  try {
    const { id } = request.params;
    const pc = await prisma.pC.findUnique({
      where: { id },
      include: {
        world: true,
        user: {
          select: { id: true, username: true, role: true },
        },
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

// Update PC (DM full access; PC owner may update hpCurrent/ac during live play)
fastify.patch<{ Params: { id: string }; Body: unknown }>('/pcs/:id', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const body = updatePCSchema.parse(request.body);
    const sessionId = body.sessionId;
    const isDM = request.user.role === 'DM';

    // Check if PC exists
    const existingPC = await prisma.pC.findUnique({
      where: { id },
    });

    if (!existingPC) {
      return reply.code(404).send({ error: 'PC not found' });
    }

    const isOwner = existingPC.userId === request.user.id;
    if (!isDM && !isOwner) {
      return reply.code(403).send({ error: 'Forbidden' });
    }

    // Players who own the PC may only adjust combat vitals
    if (!isDM && isOwner) {
      const allowedKeys = new Set(['hpCurrent', 'ac', 'sessionId']);
      const extra = Object.keys(body).filter((k) => body[k as keyof typeof body] !== undefined && !allowedKeys.has(k));
      if (extra.length > 0) {
        return reply.code(403).send({ error: 'Players may only update HP/AC on their own PC' });
      }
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
    if (body.background !== undefined && body.background !== existingPC.background) {
      patchJson.background = { from: existingPC.background, to: body.background };
      updateData.background = body.background;
    }
    if (body.backgroundFeature !== undefined && body.backgroundFeature !== existingPC.backgroundFeature) {
      patchJson.backgroundFeature = { from: existingPC.backgroundFeature, to: body.backgroundFeature };
      updateData.backgroundFeature = body.backgroundFeature;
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
    if (body.raceTraits !== undefined) {
      patchJson.raceTraits = { from: existingPC.raceTraits, to: body.raceTraits };
      updateData.raceTraits = body.raceTraits;
    }
    if (body.classTraits !== undefined) {
      patchJson.classTraits = { from: existingPC.classTraits, to: body.classTraits };
      updateData.classTraits = body.classTraits;
    }
    if (body.backgroundTraits !== undefined) {
      patchJson.backgroundTraits = { from: existingPC.backgroundTraits, to: body.backgroundTraits };
      updateData.backgroundTraits = body.backgroundTraits;
    }
    if (body.personalityTraits !== undefined) {
      patchJson.personalityTraits = { from: existingPC.personalityTraits, to: body.personalityTraits };
      updateData.personalityTraits = body.personalityTraits;
    }
    if (body.ideals !== undefined && body.ideals !== existingPC.ideals) {
      patchJson.ideals = { from: existingPC.ideals, to: body.ideals };
      updateData.ideals = body.ideals;
    }
    if (body.bonds !== undefined && body.bonds !== existingPC.bonds) {
      patchJson.bonds = { from: existingPC.bonds, to: body.bonds };
      updateData.bonds = body.bonds;
    }
    if (body.flaws !== undefined && body.flaws !== existingPC.flaws) {
      patchJson.flaws = { from: existingPC.flaws, to: body.flaws };
      updateData.flaws = body.flaws;
    }
    if (body.appearanceTraits !== undefined) {
      patchJson.appearanceTraits = { from: existingPC.appearanceTraits, to: body.appearanceTraits };
      updateData.appearanceTraits = body.appearanceTraits;
    }
    if (body.inventory !== undefined) {
      patchJson.inventory = { from: existingPC.inventory, to: body.inventory };
      updateData.inventory = body.inventory;
    }
    if (body.userId !== undefined && body.userId !== existingPC.userId) {
      patchJson.userId = { from: existingPC.userId, to: body.userId };
      updateData.userId = body.userId;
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
      include: {
        user: {
          select: { id: true, username: true, role: true },
        },
      },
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

      broadcastToSession(sessionId, 'pc_updated', pc);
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/sessions/:id/dice', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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

    broadcastToSession(id, 'dice_rolled', diceRoll);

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
fastify.get<{ Params: { id: string } }>('/sessions/:id/dice', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/maps', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const maps = await prisma.map.findMany({
      where: {
        worldId: id,
        parentMapId: null, // Only root maps
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
      } as any,
      include: {
        childMaps: {
          where: {
            ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
          } as any,
        },
        layers: {
          orderBy: { sortOrder: 'asc' },
        },
        markers: {
          where: {
            ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
          } as any,
        },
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/maps', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
        isRevealed: body.isRevealed ?? false,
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
fastify.get<{ Params: { id: string } }>('/maps/:id', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;
    const map = await prisma.map.findFirst({
      where: {
        id,
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
      },
      include: {
        childMaps: {
          where: {
            ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
          },
        },
        layers: {
          orderBy: { sortOrder: 'asc' },
        },
        markers: {
          where: {
            ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
          },
        },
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
fastify.patch<{ Params: { id: string }; Body: unknown }>('/maps/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
        ...(body.isRevealed !== undefined && { isRevealed: body.isRevealed }),
      },
      include: {
        layers: {
          orderBy: { sortOrder: 'asc' },
        },
        markers: true,
      },
    });

    if (body.isRevealed !== undefined && (map as any).isRevealed) {
      broadcastToWorldSessions((map as any).worldId, 'entity_revealed', { type: 'map', entity: map });
    }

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
fastify.delete<{ Params: { id: string } }>('/maps/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/maps/:id/layers', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.patch<{ Params: { id: string; layerId: string }; Body: unknown }>('/maps/:id/layers/:layerId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.delete<{ Params: { id: string; layerId: string } }>('/maps/:id/layers/:layerId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/maps/:id/markers', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
        isRevealed: body.isRevealed ?? false,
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
fastify.patch<{ Params: { id: string; markerId: string }; Body: unknown }>('/maps/:id/markers/:markerId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
        ...(body.isRevealed !== undefined && { isRevealed: body.isRevealed }),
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
fastify.delete<{ Params: { id: string; markerId: string } }>('/maps/:id/markers/:markerId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/factions', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/factions', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/factions/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
fastify.patch<{ Params: { id: string }; Body: unknown }>('/factions/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.delete<{ Params: { id: string } }>('/factions/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/faction-relations', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/factions/:id/relations', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.patch<{ Params: { id: string; relationId: string }; Body: unknown }>('/factions/:id/relations/:relationId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.delete<{ Params: { id: string; relationId: string } }>('/factions/:id/relations/:relationId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/npcs', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const npcs = await prisma.nPC.findMany({
      where: {
        worldId: id,
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
      },
      include: {
        factionMemberships: {
          include: {
            faction: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Hide secret for Players
    if (userRole === 'PLAYER') {
      npcs.forEach((npc) => {
        (npc as any).secret = null;
      });
    }

    return reply.code(200).send(npcs);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch NPCs' });
  }
});

// Create NPC
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/npcs', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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

    if (body.factionId) {
      const faction = await prisma.faction.findUnique({
        where: { id: body.factionId },
      });
      if (!faction || faction.worldId !== id) {
        return reply.code(400).send({ error: 'Faction not found or does not belong to this world' });
      }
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
        isRevealed: body.isRevealed ?? false,
        ...(body.factionId
          ? {
              factionMemberships: {
                create: {
                  factionId: body.factionId,
                  roleTitle: body.factionRoleTitle?.trim() || null,
                  loyalty: body.factionLoyalty ?? 50,
                  note: body.factionNote?.trim() || null,
                },
              },
            }
          : {}),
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
fastify.get<{ Params: { id: string } }>('/npcs/:id', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;
    const npc = await prisma.nPC.findFirst({
      where: {
        id,
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
      },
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

    // Hide secret for Players
    if (userRole === 'PLAYER') {
      (npc as any).secret = null;
    }

    return reply.code(200).send(npc);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch NPC' });
  }
});

// Update NPC
fastify.patch<{ Params: { id: string }; Body: unknown }>('/npcs/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
        ...(body.isRevealed !== undefined && { isRevealed: body.isRevealed }),
      },
      include: {
        factionMemberships: {
          include: {
            faction: true,
          },
        },
      },
    });

    if (body.isRevealed !== undefined && (npc as any).isRevealed) {
      broadcastToWorldSessions((npc as any).worldId, 'entity_revealed', { type: 'npc', entity: npc });
    }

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
fastify.delete<{ Params: { id: string } }>('/npcs/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/npcs/:id/faction-memberships', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.patch<{ Params: { id: string; membershipId: string }; Body: unknown }>('/npcs/:id/faction-memberships/:membershipId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.delete<{ Params: { id: string; membershipId: string } }>('/npcs/:id/faction-memberships/:membershipId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/generations', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/generations/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/generations', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/monsters', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/monsters', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/monsters/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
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
fastify.patch<{ Params: { id: string }; Body: unknown }>('/monsters/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateMonsterSchema.parse(request.body);

    // Convert null JSON fields to Prisma.JsonNull
    const updateData: any = { ...body };
    if (updateData.skills === null) {
      updateData.skills = Prisma.JsonNull;
    } else if (updateData.skills === undefined) {
      delete updateData.skills;
    }
    if (updateData.traits === null) {
      updateData.traits = Prisma.JsonNull;
    } else if (updateData.traits === undefined) {
      delete updateData.traits;
    }
    if (updateData.actions === null) {
      updateData.actions = Prisma.JsonNull;
    } else if (updateData.actions === undefined) {
      delete updateData.actions;
    }
    if (updateData.legendaryActions === null) {
      updateData.legendaryActions = Prisma.JsonNull;
    } else if (updateData.legendaryActions === undefined) {
      delete updateData.legendaryActions;
    }

    const monster = await prisma.monster.update({
      where: { id },
      data: updateData,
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
fastify.delete<{ Params: { id: string } }>('/monsters/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/worlds/:id/items', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;

    const world = await prisma.world.findUnique({
      where: { id },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    const items = await prisma.item.findMany({
      where: {
        worldId: id,
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    return reply.code(200).send(items);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch items' });
  }
});

// Create item
fastify.post<{ Params: { id: string }; Body: unknown }>('/worlds/:id/items', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.get<{ Params: { id: string } }>('/items/:id', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;

    const item = await prisma.item.findFirst({
      where: {
        id,
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
      },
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
fastify.patch<{ Params: { id: string }; Body: unknown }>('/items/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
  try {
    const { id } = request.params;
    const body = updateItemSchema.parse(request.body);

    // Convert null JSON fields to Prisma.JsonNull
    const updateData: any = { ...body };
    if (updateData.properties === null) {
      updateData.properties = Prisma.JsonNull;
    } else if (updateData.properties === undefined) {
      delete updateData.properties;
    }

    const item = await prisma.item.update({
      where: { id },
      data: updateData,
    });

    if (body.isRevealed !== undefined && (item as any).isRevealed) {
      broadcastToWorldSessions((item as any).worldId, 'entity_revealed', { type: 'item', entity: item });
    }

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
fastify.delete<{ Params: { id: string } }>('/items/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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

// ========== Lore (百科) API ==========

fastify.get<{ Params: { id: string } }>(
  '/worlds/:id/lore-categories',
  { preHandler: [fastify.authenticate] },
  async (request: any, reply) => {
    try {
      const { id } = request.params;
      const userRole = request.user.role;

      const world = await prisma.world.findUnique({ where: { id } });
      if (!world) {
        return reply.code(404).send({ error: 'World not found' });
      }

      const categories = await prisma.loreCategory.findMany({
        where: { worldId: id },
        include: {
          entries: {
            // 勿傳 where: undefined，部分 Prisma 版本會拋錯導致 500
            ...(userRole === 'PLAYER' ? { where: { isRevealed: true } } : {}),
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });

      if (userRole === 'PLAYER') {
        return reply.code(200).send(categories.filter((c) => c.entries.length > 0));
      }

      return reply.code(200).send(categories);
    } catch (error) {
      fastify.log.error(error);
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2021') {
          return reply.code(503).send({
            error:
              '百科資料表尚未建立。請在 apps/api 執行：pnpm exec prisma migrate deploy（或 prisma migrate dev）後重啟 API。',
          });
        }
      }
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('lore_categories') || msg.includes('lore_entries')) {
        return reply.code(503).send({
          error:
            '百科資料表可能尚未遷移。請執行 prisma migrate deploy 後重啟 API。',
        });
      }
      return reply.code(500).send({ error: 'Failed to fetch lore categories' });
    }
  },
);

fastify.post<{ Params: { id: string }; Body: unknown }>(
  '/worlds/:id/lore-categories',
  { preHandler: [fastify.authenticate, fastify.requireDM] },
  async (request, reply) => {
    try {
      const { id } = request.params;
      const body = createLoreCategorySchema.parse(request.body);

      const world = await prisma.world.findUnique({ where: { id } });
      if (!world) {
        return reply.code(404).send({ error: 'World not found' });
      }

      const category = await prisma.loreCategory.create({
        data: {
          worldId: id,
          name: body.name,
          description: body.description?.trim() || null,
          sortOrder: body.sortOrder ?? 0,
        },
        include: { entries: true },
      });

      return reply.code(201).send(category);
    } catch (error) {
      fastify.log.error(error);
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({ error: 'Invalid request data', details: error });
      }
      return reply.code(500).send({ error: 'Failed to create lore category' });
    }
  },
);

fastify.patch<{ Params: { id: string }; Body: unknown }>(
  '/lore-categories/:id',
  { preHandler: [fastify.authenticate, fastify.requireDM] },
  async (request, reply) => {
    try {
      const { id } = request.params;
      const body = updateLoreCategorySchema.parse(request.body);

      const existing = await prisma.loreCategory.findUnique({ where: { id } });
      if (!existing) {
        return reply.code(404).send({ error: 'Lore category not found' });
      }

      const category = await prisma.loreCategory.update({
        where: { id },
        data: {
          ...(body.name !== undefined && { name: body.name }),
          ...(body.description !== undefined && { description: body.description }),
          ...(body.sortOrder !== undefined && { sortOrder: body.sortOrder }),
        },
        include: { entries: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
      });

      return reply.code(200).send(category);
    } catch (error) {
      fastify.log.error(error);
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({ error: 'Invalid request data', details: error });
      }
      if (error instanceof Error && error.message.includes('Record to update not found')) {
        return reply.code(404).send({ error: 'Lore category not found' });
      }
      return reply.code(500).send({ error: 'Failed to update lore category' });
    }
  },
);

fastify.delete<{ Params: { id: string } }>(
  '/lore-categories/:id',
  { preHandler: [fastify.authenticate, fastify.requireDM] },
  async (request, reply) => {
    try {
      const { id } = request.params;
      await prisma.loreCategory.delete({ where: { id } });
      return reply.code(200).send({ message: 'Lore category deleted successfully' });
    } catch (error) {
      fastify.log.error(error);
      if (error instanceof Error && error.message.includes('Record to delete does not exist')) {
        return reply.code(404).send({ error: 'Lore category not found' });
      }
      return reply.code(500).send({ error: 'Failed to delete lore category' });
    }
  },
);

fastify.post<{ Params: { id: string }; Body: unknown }>(
  '/lore-categories/:id/entries',
  { preHandler: [fastify.authenticate, fastify.requireDM] },
  async (request, reply) => {
    try {
      const { id: categoryId } = request.params;
      const body = createLoreEntrySchema.parse(request.body);

      const category = await prisma.loreCategory.findUnique({ where: { id: categoryId } });
      if (!category) {
        return reply.code(404).send({ error: 'Lore category not found' });
      }

      const entry = await prisma.loreEntry.create({
        data: {
          categoryId,
          title: body.title,
          body: body.body?.trim() ?? '',
          isRevealed: body.isRevealed ?? false,
          sortOrder: body.sortOrder ?? 0,
        },
      });

      return reply.code(201).send(entry);
    } catch (error) {
      fastify.log.error(error);
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({ error: 'Invalid request data', details: error });
      }
      return reply.code(500).send({ error: 'Failed to create lore entry' });
    }
  },
);

fastify.patch<{ Params: { id: string }; Body: unknown }>(
  '/lore-entries/:id',
  { preHandler: [fastify.authenticate, fastify.requireDM] },
  async (request, reply) => {
    try {
      const { id } = request.params;
      const body = updateLoreEntrySchema.parse(request.body);

      const existing = await prisma.loreEntry.findUnique({ where: { id } });
      if (!existing) {
        return reply.code(404).send({ error: 'Lore entry not found' });
      }

      const entry = await prisma.loreEntry.update({
        where: { id },
        data: {
          ...(body.title !== undefined && { title: body.title }),
          ...(body.body !== undefined && { body: body.body ?? '' }),
          ...(body.isRevealed !== undefined && { isRevealed: body.isRevealed }),
          ...(body.sortOrder !== undefined && { sortOrder: body.sortOrder }),
        },
      });

      return reply.code(200).send(entry);
    } catch (error) {
      fastify.log.error(error);
      if (error instanceof Error && error.name === 'ZodError') {
        return reply.code(400).send({ error: 'Invalid request data', details: error });
      }
      if (error instanceof Error && error.message.includes('Record to update not found')) {
        return reply.code(404).send({ error: 'Lore entry not found' });
      }
      return reply.code(500).send({ error: 'Failed to update lore entry' });
    }
  },
);

fastify.delete<{ Params: { id: string } }>(
  '/lore-entries/:id',
  { preHandler: [fastify.authenticate, fastify.requireDM] },
  async (request, reply) => {
    try {
      const { id } = request.params;
      await prisma.loreEntry.delete({ where: { id } });
      return reply.code(200).send({ message: 'Lore entry deleted successfully' });
    } catch (error) {
      fastify.log.error(error);
      if (error instanceof Error && error.message.includes('Record to delete does not exist')) {
        return reply.code(404).send({ error: 'Lore entry not found' });
      }
      return reply.code(500).send({ error: 'Failed to delete lore entry' });
    }
  },
);

// ========== Locations API ==========

// Get all locations for a map
fastify.get<{ Params: { id: string } }>('/maps/:id/locations', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;

    // Check if map exists
    const map = await prisma.map.findUnique({
      where: { id },
    });

    if (!map) {
      return reply.code(404).send({ error: 'Map not found' });
    }

    const locations = await prisma.location.findMany({
      where: {
        mapId: id,
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
      },
      include: {
        npc: true,
        items: {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/maps/:id/locations', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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

    const location = await prisma.location.create({
      data: {
        mapId: id,
        name: body.name,
        description: body.description || null,
        type: body.type,
        npcId: body.npcId || null,
        x: body.x || 0,
        y: body.y || 0,
        isRevealed: body.isRevealed ?? false,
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
fastify.get<{ Params: { id: string } }>('/locations/:id', { preHandler: [fastify.authenticate] }, async (request: any, reply) => {
  try {
    const { id } = request.params;
    const userRole = request.user.role;

    const location = await prisma.location.findFirst({
      where: {
        id,
        ...(userRole === 'PLAYER' ? { isRevealed: true } : {}),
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
fastify.patch<{ Params: { id: string }; Body: unknown }>('/locations/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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

    const location = await prisma.location.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description || null }),
        ...(body.type !== undefined && { type: body.type }),
        ...(body.npcId !== undefined && { npcId: body.npcId || null }),
        ...(body.x !== undefined && { x: body.x }),
        ...(body.y !== undefined && { y: body.y }),
        ...(body.isRevealed !== undefined && { isRevealed: body.isRevealed }),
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

    if (body.isRevealed !== undefined && (location as any).isRevealed) {
      // Find worldId via Map
      const map = await prisma.map.findUnique({ where: { id: (location as any).mapId }, select: { worldId: true } });
      if (map) {
        broadcastToWorldSessions(map.worldId, 'entity_revealed', { type: 'location', entity: location });
      }
    }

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
fastify.delete<{ Params: { id: string } }>('/locations/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.post<{ Params: { id: string }; Body: unknown }>('/locations/:id/items', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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

    const locationItem = await prisma.locationItem.create({
      data: {
        locationId: id,
        itemId: body.itemId,
        quantity: body.quantity || 1,
        price: body.price !== undefined ? body.price : null,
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
fastify.patch<{ Params: { id: string; itemId: string }; Body: unknown }>('/locations/:id/items/:itemId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.delete<{ Params: { id: string; itemId: string } }>('/locations/:id/items/:itemId', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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
fastify.post<{ Params: { category: string } }>('/upload/:category', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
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

// ========== AI Story Analysis API ==========

// Analyze story and create entities
fastify.post<{ Params: { id: string }; Body: unknown }>(
  '/worlds/:id/analyze-story',
  { preHandler: [fastify.authenticate, fastify.requireDM] },
  async (request, reply) => {
  try {
    const { id: worldId } = request.params;
    const body = analyzeStorySchema.parse(request.body);

    // Check if world exists
    const world = await prisma.world.findUnique({
      where: { id: worldId },
    });

    if (!world) {
      return reply.code(404).send({ error: 'World not found' });
    }

    // 1. Fetch existing names for RAG context
    const [existingNpcs, existingLocations, existingMaps, existingFactions, existingItems, existingMonsters] = await Promise.all([
      prisma.nPC.findMany({ where: { worldId }, select: { name: true } }),
      prisma.location.findMany({ where: { map: { worldId } }, select: { name: true } }),
      prisma.map.findMany({ where: { worldId }, select: { name: true } }),
      prisma.faction.findMany({ where: { worldId }, select: { name: true } }),
      prisma.item.findMany({ where: { worldId }, select: { name: true } }),
      prisma.monster.findMany({ where: { worldId }, select: { name: true } }),
    ]);

    const existingNames = [
      ...existingNpcs.map(n => n.name),
      ...existingLocations.map(l => l.name),
      ...existingMaps.map(m => m.name),
      ...existingFactions.map(f => f.name),
      ...existingItems.map(i => i.name),
      ...existingMonsters.map(m => m.name),
    ];

    // 2. Analyze story with Gemini (passing context)
    const analysis = await analyzeStory(body.storyContent, existingNames);

    // 3. Save as Staging Entities instead of creating directly
    const stagingTasks: any[] = [];

    analysis.maps.forEach(data => stagingTasks.push((prisma as any).stagingEntity.create({ data: { worldId, kind: 'map', data: data as any } })));
    analysis.factions.forEach(data => stagingTasks.push((prisma as any).stagingEntity.create({ data: { worldId, kind: 'faction', data: data as any } })));
    analysis.npcs.forEach(data => stagingTasks.push((prisma as any).stagingEntity.create({ data: { worldId, kind: 'npc', data: data as any } })));
    analysis.monsters.forEach(data => stagingTasks.push((prisma as any).stagingEntity.create({ data: { worldId, kind: 'monster', data: data as any } })));
    analysis.items.forEach(data => stagingTasks.push((prisma as any).stagingEntity.create({ data: { worldId, kind: 'item', data: data as any } })));
    analysis.locations.forEach(data => stagingTasks.push((prisma as any).stagingEntity.create({ data: { worldId, kind: 'location', data: data as any } })));
    // Note: factionRelations might need a special kind or handle differently
    analysis.factionRelations.forEach(data => stagingTasks.push((prisma as any).stagingEntity.create({ data: { worldId, kind: 'faction_relation', data: data as any } })));

    await Promise.all(stagingTasks);

    // 4. Broadcast update (simplified broadcast to session if world session tracking is active)
    broadcastToWorldSessions(worldId, 'staging_updated', { worldId });

    return reply.code(200).send({
      message: 'Story analyzed and sent to Staging Area for review',
      summary: {
        maps: analysis.maps.length,
        factions: analysis.factions.length,
        npcs: analysis.npcs.length,
        monsters: analysis.monsters.length,
        items: analysis.items.length,
        locations: analysis.locations.length,
        factionRelations: analysis.factionRelations.length,
      },
    });
  } catch (error) {
    fastify.log.error(error);
    if (error instanceof Error && error.name === 'ZodError') {
      return reply.code(400).send({ error: 'Invalid request data', details: error });
    }
    if (error instanceof Error && error.message.includes('Gemini API key not configured')) {
      return reply.code(503).send({ error: 'AI service not available. Please configure GEMINI_API_KEY.' });
    }
    if (error instanceof Error && error.message.startsWith('Failed to analyze story:')) {
      return reply.code(502).send({
        error: 'AI analysis failed to return valid JSON',
        details: error.message,
      });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      // Common local-dev issue: migrations not applied, so staging_entities table doesn't exist.
      if (error.code === 'P2021' || error.message.includes('staging_entities')) {
        return reply.code(500).send({
          error: 'Staging storage not available. Please run Prisma migrations.',
          hint: 'Run: pnpm -C apps/api run db:migrate',
        });
      }
    }
    return reply.code(500).send({ error: 'Failed to analyze story' });
  }
});

// Get pending entities for a world
fastify.get<{ Params: { id: string } }>('/worlds/:id/staging', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
  try {
    const { id: worldId } = request.params;
    const pending = await (prisma as any).stagingEntity.findMany({
      where: { worldId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
    });
    return reply.code(200).send(pending);
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to fetch staging entities' });
  }
});

// Approve a staging entity
fastify.post<{ Params: { id: string } }>('/staging/:id/approve', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
  try {
    const { id } = request.params;
    const staging = await (prisma as any).stagingEntity.findUnique({ where: { id } });

    if (!staging) return reply.code(404).send({ error: 'Staging entity not found' });

    const data = staging.data as any;
    let created: any = null;

    switch (staging.kind) {
      case 'npc':
        created = await prisma.nPC.create({
          data: {
            worldId: staging.worldId,
            name: data.name,
            alias: data.alias || null,
            description: data.description || null,
            appearance: data.appearance || null,
            personality: data.personality || null,
            motive: data.motive || null,
            secret: data.secret || null,
          }
        });
        break;
      case 'item':
        created = await prisma.item.create({
          data: {
            worldId: staging.worldId,
            name: data.name,
            description: data.description || null,
            type: data.type || null,
            rarity: data.rarity || null,
            value: data.value || null,
          }
        });
        break;
      case 'monster':
        created = await prisma.monster.create({
          data: {
            worldId: staging.worldId,
            name: data.name,
            description: data.description || null,
            type: data.type || null,
            challengeRating: data.challengeRating || null,
          }
        });
        break;
      case 'map':
        created = await prisma.map.create({
          data: {
            worldId: staging.worldId,
            name: data.name,
            description: data.description || null,
            imageUrl: data.imageUrl || null,
          }
        });
        break;
      case 'faction':
        created = await prisma.faction.create({
          data: {
            worldId: staging.worldId,
            name: data.name,
            description: data.description || null,
          }
        });
        break;
      case 'location':
        // Locations need a mapId. If mapName is provided, try to find it.
        let mapId = data.mapId;
        if (!mapId && data.mapName) {
          const map = await prisma.map.findFirst({ where: { worldId: staging.worldId, name: data.mapName } });
          mapId = map?.id;
        }
        if (mapId) {
          created = await prisma.location.create({
            data: {
              mapId,
              name: data.name,
              description: data.description || null,
              type: data.type as any,
              x: 50,
              y: 50,
            }
          });
        }
        break;
      case 'faction_relation':
        const fromF = await prisma.faction.findFirst({ where: { worldId: staging.worldId, name: data.fromFaction } });
        const toF = await prisma.faction.findFirst({ where: { worldId: staging.worldId, name: data.toFaction } });
        if (fromF && toF) {
          created = await prisma.factionRelation.create({
            data: {
              fromFactionId: fromF.id,
              toFactionId: toF.id,
              relationType: data.relationType as any,
              strength: data.strength,
              note: data.note || null,
            }
          });
        }
        break;
    }

    await (prisma as any).stagingEntity.update({
      where: { id },
      data: { status: 'approved' }
    });

    broadcastToWorldSessions(staging.worldId, 'staging_updated', { worldId: staging.worldId });

    return reply.code(200).send({ message: 'Entity approved and created', created });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to approve staging entity' });
  }
});

// Reject/Delete a staging entity
fastify.delete<{ Params: { id: string } }>('/staging/:id', { preHandler: [fastify.authenticate, fastify.requireDM] }, async (request, reply) => {
  try {
    const { id } = request.params;
    const staging = await (prisma as any).stagingEntity.findUnique({ where: { id } });
    if (!staging) return reply.code(404).send({ error: 'Staging entity not found' });

    await (prisma as any).stagingEntity.delete({ where: { id } });
    broadcastToWorldSessions(staging.worldId, 'staging_updated', { worldId: staging.worldId });

    return reply.code(200).send({ message: 'Staging entity rejected and deleted' });
  } catch (error) {
    fastify.log.error(error);
    return reply.code(500).send({ error: 'Failed to reject staging entity' });
  }
});

const start = async () => {
  try {
    // Ensure uploads directory exists
    await ensureUploadsDir();

    await registerCombatRoutes(fastify, broadcastToSession);

    const port = Number(process.env.PORT) || 3001;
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

