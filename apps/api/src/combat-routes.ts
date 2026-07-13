import type { FastifyInstance } from 'fastify';
import {
  createEncounterSchema,
  updateEncounterSchema,
  createCombatantSchema,
  updateCombatantSchema,
} from '@dnd/shared';
import { prisma } from './lib/prisma.js';

const combatantInclude = {
  pc: true,
  monster: true,
} as const;

const encounterInclude = {
  map: true,
  combatants: {
    include: combatantInclude,
    orderBy: [{ initiative: 'desc' as const }, { createdAt: 'asc' as const }],
  },
};

function filterEncounterForPlayer<T extends { combatants?: Array<{ isHidden: boolean }> }>(
  encounter: T,
  isPlayer: boolean
): T {
  if (!isPlayer || !encounter.combatants) return encounter;
  return {
    ...encounter,
    combatants: encounter.combatants.filter((c) => !c.isHidden),
  };
}

const TOKEN_COLORS = ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#e67e22', '#34495e'];

function placeTokens(
  combatants: Array<{ kind: string; id?: string }>,
  existingCount = 0
): Array<{ tokenX: number; tokenY: number; tokenColor: string }> {
  return combatants.map((_, i) => {
    const idx = existingCount + i;
    const col = idx % 5;
    const row = Math.floor(idx / 5);
    return {
      tokenX: 20 + col * 15,
      tokenY: combatants[i].kind === 'pc' ? 75 + row * 8 : 25 + row * 8,
      tokenColor: TOKEN_COLORS[idx % TOKEN_COLORS.length],
    };
  });
}

export async function registerCombatRoutes(
  fastify: FastifyInstance,
  broadcastToSession: (sessionId: string, type: string, payload: unknown) => void
) {
  const emitEncounter = async (encounterId: string, sessionId: string) => {
    const encounter = await prisma.encounter.findUnique({
      where: { id: encounterId },
      include: encounterInclude,
    });
    if (encounter) {
      broadcastToSession(sessionId, 'encounter_updated', encounter);
    }
    return encounter;
  };

  // List encounters for session
  fastify.get<{ Params: { id: string } }>(
    '/sessions/:id/encounters',
    { preHandler: [fastify.authenticate] },
    async (request: any, reply) => {
      try {
        const { id } = request.params;
        const isPlayer = request.user.role === 'PLAYER';
        const encounters = await prisma.encounter.findMany({
          where: { sessionId: id },
          include: encounterInclude,
          orderBy: { createdAt: 'desc' },
        });
        return reply.code(200).send(encounters.map((e) => filterEncounterForPlayer(e, isPlayer)));
      } catch (error) {
        fastify.log.error(error);
        return reply.code(500).send({ error: 'Failed to fetch encounters' });
      }
    }
  );

  // Active / preparing encounter
  fastify.get<{ Params: { id: string } }>(
    '/sessions/:id/encounters/active',
    { preHandler: [fastify.authenticate] },
    async (request: any, reply) => {
      try {
        const { id } = request.params;
        const isPlayer = request.user.role === 'PLAYER';
        const encounter = await prisma.encounter.findFirst({
          where: {
            sessionId: id,
            status: { in: ['preparing', 'active'] },
          },
          include: encounterInclude,
          orderBy: { updatedAt: 'desc' },
        });
        if (!encounter) return reply.code(200).send(null);
        return reply.code(200).send(filterEncounterForPlayer(encounter, isPlayer));
      } catch (error) {
        fastify.log.error(error);
        return reply.code(500).send({ error: 'Failed to fetch active encounter' });
      }
    }
  );

  // Create encounter
  fastify.post<{ Params: { id: string }; Body: unknown }>(
    '/sessions/:id/encounters',
    { preHandler: [fastify.authenticate, fastify.requireDM] },
    async (request, reply) => {
      try {
        const { id: sessionId } = request.params;
        const body = createEncounterSchema.parse(request.body);

        const session = await prisma.session.findUnique({
          where: { id: sessionId },
          include: {
            participants: { include: { pc: true } },
          },
        });
        if (!session) return reply.code(404).send({ error: 'Session not found' });

        if (body.mapId) {
          const map = await prisma.map.findUnique({ where: { id: body.mapId } });
          if (!map || map.worldId !== session.worldId) {
            return reply.code(400).send({ error: 'Invalid map for this world' });
          }
        }

        // End other preparing/active encounters
        await prisma.encounter.updateMany({
          where: { sessionId, status: { in: ['preparing', 'active'] } },
          data: { status: 'ended' },
        });

        const combatantData: Array<{
          kind: 'pc' | 'monster';
          pcId?: string;
          monsterId?: string;
          name: string;
          hpCurrent: number;
          hpMax: number;
          ac: number;
          initiative: number;
          tokenX: number;
          tokenY: number;
          tokenColor: string;
          isHidden: boolean;
        }> = [];

        if (body.includeParticipants) {
          for (const p of session.participants) {
            if (!p.pc) continue;
            combatantData.push({
              kind: 'pc',
              pcId: p.pc.id,
              name: p.pc.name,
              hpCurrent: p.pc.hpCurrent,
              hpMax: p.pc.hpMax,
              ac: p.pc.ac,
              initiative: 0,
              tokenX: 0,
              tokenY: 0,
              tokenColor: '#3498db',
              isHidden: false,
            });
          }
        }

        for (const entry of body.monsters || []) {
          const monster = await prisma.monster.findUnique({ where: { id: entry.monsterId } });
          if (!monster || monster.worldId !== session.worldId) continue;
          const count = entry.count ?? 1;
          for (let i = 0; i < count; i++) {
            const hp = monster.hitPoints ?? 1;
            combatantData.push({
              kind: 'monster',
              monsterId: monster.id,
              name: count > 1 ? `${monster.name} #${i + 1}` : monster.name,
              hpCurrent: hp,
              hpMax: hp,
              ac: monster.armorClass ?? 10,
              initiative: 0,
              tokenX: 0,
              tokenY: 0,
              tokenColor: '#e74c3c',
              isHidden: false,
            });
          }
        }

        const positions = placeTokens(combatantData);
        combatantData.forEach((c, i) => {
          c.tokenX = positions[i].tokenX;
          c.tokenY = positions[i].tokenY;
          c.tokenColor = positions[i].tokenColor;
        });

        const encounter = await prisma.encounter.create({
          data: {
            sessionId,
            mapId: body.mapId || null,
            name: body.name || '戰鬥',
            combatants: {
              create: combatantData.map((c) => ({
                kind: c.kind,
                pcId: c.pcId || null,
                monsterId: c.monsterId || null,
                name: c.name,
                hpCurrent: c.hpCurrent,
                hpMax: c.hpMax,
                ac: c.ac,
                initiative: c.initiative,
                tokenX: c.tokenX,
                tokenY: c.tokenY,
                tokenColor: c.tokenColor,
                isHidden: c.isHidden,
              })),
            },
          },
          include: encounterInclude,
        });

        broadcastToSession(sessionId, 'encounter_updated', encounter);
        return reply.code(201).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        if (error instanceof Error && error.name === 'ZodError') {
          return reply.code(400).send({ error: 'Invalid request data', details: error });
        }
        return reply.code(500).send({ error: 'Failed to create encounter' });
      }
    }
  );

  // Get encounter by id
  fastify.get<{ Params: { id: string } }>(
    '/encounters/:id',
    { preHandler: [fastify.authenticate] },
    async (request: any, reply) => {
      try {
        const encounter = await prisma.encounter.findUnique({
          where: { id: request.params.id },
          include: encounterInclude,
        });
        if (!encounter) return reply.code(404).send({ error: 'Encounter not found' });
        return reply
          .code(200)
          .send(filterEncounterForPlayer(encounter, request.user.role === 'PLAYER'));
      } catch (error) {
        fastify.log.error(error);
        return reply.code(500).send({ error: 'Failed to fetch encounter' });
      }
    }
  );

  // Update encounter
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    '/encounters/:id',
    { preHandler: [fastify.authenticate, fastify.requireDM] },
    async (request, reply) => {
      try {
        const body = updateEncounterSchema.parse(request.body);
        const existing = await prisma.encounter.findUnique({ where: { id: request.params.id } });
        if (!existing) return reply.code(404).send({ error: 'Encounter not found' });

        await prisma.encounter.update({
          where: { id: request.params.id },
          data: {
            ...(body.name !== undefined && { name: body.name }),
            ...(body.mapId !== undefined && { mapId: body.mapId }),
            ...(body.status !== undefined && { status: body.status }),
            ...(body.round !== undefined && { round: body.round }),
            ...(body.turnIndex !== undefined && { turnIndex: body.turnIndex }),
          },
        });

        const encounter = await emitEncounter(request.params.id, existing.sessionId);
        return reply.code(200).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        if (error instanceof Error && error.name === 'ZodError') {
          return reply.code(400).send({ error: 'Invalid request data', details: error });
        }
        return reply.code(500).send({ error: 'Failed to update encounter' });
      }
    }
  );

  // Start encounter (sort initiative, set active)
  fastify.post<{ Params: { id: string } }>(
    '/encounters/:id/start',
    { preHandler: [fastify.authenticate, fastify.requireDM] },
    async (request, reply) => {
      try {
        const existing = await prisma.encounter.findUnique({
          where: { id: request.params.id },
          include: { combatants: true },
        });
        if (!existing) return reply.code(404).send({ error: 'Encounter not found' });

        await prisma.encounter.update({
          where: { id: request.params.id },
          data: { status: 'active', round: 1, turnIndex: 0 },
        });

        const encounter = await emitEncounter(request.params.id, existing.sessionId);
        return reply.code(200).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        return reply.code(500).send({ error: 'Failed to start encounter' });
      }
    }
  );

  // Next turn
  fastify.post<{ Params: { id: string } }>(
    '/encounters/:id/next-turn',
    { preHandler: [fastify.authenticate, fastify.requireDM] },
    async (request, reply) => {
      try {
        const existing = await prisma.encounter.findUnique({
          where: { id: request.params.id },
          include: {
            combatants: { orderBy: [{ initiative: 'desc' }, { createdAt: 'asc' }] },
          },
        });
        if (!existing) return reply.code(404).send({ error: 'Encounter not found' });

        const count = existing.combatants.length;
        if (count === 0) return reply.code(400).send({ error: 'No combatants' });

        let turnIndex = existing.turnIndex + 1;
        let round = existing.round;
        if (turnIndex >= count) {
          turnIndex = 0;
          round += 1;
        }

        await prisma.encounter.update({
          where: { id: request.params.id },
          data: { turnIndex, round, status: 'active' },
        });

        const encounter = await emitEncounter(request.params.id, existing.sessionId);
        return reply.code(200).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        return reply.code(500).send({ error: 'Failed to advance turn' });
      }
    }
  );

  // Roll initiative for all combatants (1d20 + DEX mod if available)
  fastify.post<{ Params: { id: string } }>(
    '/encounters/:id/roll-initiative',
    { preHandler: [fastify.authenticate, fastify.requireDM] },
    async (request, reply) => {
      try {
        const existing = await prisma.encounter.findUnique({
          where: { id: request.params.id },
          include: { combatants: { include: { pc: true, monster: true } } },
        });
        if (!existing) return reply.code(404).send({ error: 'Encounter not found' });

        for (const c of existing.combatants) {
          let dex = 10;
          if (c.kind === 'pc' && c.pc) dex = c.pc.dex;
          if (c.kind === 'monster' && c.monster?.dex) dex = c.monster.dex;
          const mod = Math.floor((dex - 10) / 2);
          const roll = Math.floor(Math.random() * 20) + 1 + mod;
          await prisma.encounterCombatant.update({
            where: { id: c.id },
            data: { initiative: roll },
          });
        }

        await prisma.encounter.update({
          where: { id: request.params.id },
          data: { turnIndex: 0 },
        });

        const encounter = await emitEncounter(request.params.id, existing.sessionId);
        return reply.code(200).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        return reply.code(500).send({ error: 'Failed to roll initiative' });
      }
    }
  );

  // End encounter
  fastify.post<{ Params: { id: string } }>(
    '/encounters/:id/end',
    { preHandler: [fastify.authenticate, fastify.requireDM] },
    async (request, reply) => {
      try {
        const existing = await prisma.encounter.findUnique({ where: { id: request.params.id } });
        if (!existing) return reply.code(404).send({ error: 'Encounter not found' });

        await prisma.encounter.update({
          where: { id: request.params.id },
          data: { status: 'ended' },
        });

        const encounter = await emitEncounter(request.params.id, existing.sessionId);
        return reply.code(200).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        return reply.code(500).send({ error: 'Failed to end encounter' });
      }
    }
  );

  // Add combatant
  fastify.post<{ Params: { id: string }; Body: unknown }>(
    '/encounters/:id/combatants',
    { preHandler: [fastify.authenticate, fastify.requireDM] },
    async (request, reply) => {
      try {
        const body = createCombatantSchema.parse(request.body);
        const existing = await prisma.encounter.findUnique({
          where: { id: request.params.id },
          include: { combatants: true },
        });
        if (!existing) return reply.code(404).send({ error: 'Encounter not found' });

        const pos = placeTokens([{ kind: body.kind }], existing.combatants.length)[0];

        await prisma.encounterCombatant.create({
          data: {
            encounterId: existing.id,
            kind: body.kind,
            pcId: body.pcId || null,
            monsterId: body.monsterId || null,
            name: body.name,
            hpCurrent: body.hpCurrent,
            hpMax: body.hpMax,
            ac: body.ac ?? 10,
            initiative: body.initiative ?? 0,
            tokenX: body.tokenX ?? pos.tokenX,
            tokenY: body.tokenY ?? pos.tokenY,
            tokenColor: body.tokenColor ?? pos.tokenColor,
            isHidden: body.isHidden ?? false,
            conditions: body.conditions ?? [],
          },
        });

        const encounter = await emitEncounter(existing.id, existing.sessionId);
        return reply.code(201).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        if (error instanceof Error && error.name === 'ZodError') {
          return reply.code(400).send({ error: 'Invalid request data', details: error });
        }
        return reply.code(500).send({ error: 'Failed to add combatant' });
      }
    }
  );

  // Update combatant (DM full; players may update own PC combatant HP)
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    '/encounter-combatants/:id',
    { preHandler: [fastify.authenticate] },
    async (request: any, reply) => {
      try {
        const body = updateCombatantSchema.parse(request.body);
        const existing = await prisma.encounterCombatant.findUnique({
          where: { id: request.params.id },
          include: {
            encounter: true,
            pc: true,
          },
        });
        if (!existing) return reply.code(404).send({ error: 'Combatant not found' });

        const isDM = request.user.role === 'DM';
        const isOwner = existing.pc?.userId === request.user.id;

        if (!isDM && !isOwner) {
          return reply.code(403).send({ error: 'Forbidden' });
        }

        if (!isDM && isOwner) {
          const allowed = new Set(['hpCurrent', 'ac', 'conditions']);
          const extra = Object.keys(body).filter(
            (k) => (body as any)[k] !== undefined && !allowed.has(k)
          );
          if (extra.length > 0) {
            return reply.code(403).send({ error: 'Players may only update HP/AC/conditions' });
          }
        }

        await prisma.encounterCombatant.update({
          where: { id: request.params.id },
          data: {
            ...(body.name !== undefined && { name: body.name }),
            ...(body.hpCurrent !== undefined && { hpCurrent: body.hpCurrent }),
            ...(body.hpMax !== undefined && { hpMax: body.hpMax }),
            ...(body.ac !== undefined && { ac: body.ac }),
            ...(body.initiative !== undefined && { initiative: body.initiative }),
            ...(body.tokenX !== undefined && { tokenX: body.tokenX }),
            ...(body.tokenY !== undefined && { tokenY: body.tokenY }),
            ...(body.tokenColor !== undefined && { tokenColor: body.tokenColor }),
            ...(body.isHidden !== undefined && { isHidden: body.isHidden }),
            ...(body.conditions !== undefined && { conditions: body.conditions }),
          },
        });

        // Sync PC sheet HP if linked
        if (existing.pcId && body.hpCurrent !== undefined) {
          await prisma.pC.update({
            where: { id: existing.pcId },
            data: { hpCurrent: body.hpCurrent },
          });
          const pc = await prisma.pC.findUnique({ where: { id: existing.pcId } });
          if (pc) broadcastToSession(existing.encounter.sessionId, 'pc_updated', pc);
        }

        const encounter = await emitEncounter(existing.encounterId, existing.encounter.sessionId);
        return reply.code(200).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        if (error instanceof Error && error.name === 'ZodError') {
          return reply.code(400).send({ error: 'Invalid request data', details: error });
        }
        return reply.code(500).send({ error: 'Failed to update combatant' });
      }
    }
  );

  // Delete combatant
  fastify.delete<{ Params: { id: string } }>(
    '/encounter-combatants/:id',
    { preHandler: [fastify.authenticate, fastify.requireDM] },
    async (request, reply) => {
      try {
        const existing = await prisma.encounterCombatant.findUnique({
          where: { id: request.params.id },
          include: { encounter: true },
        });
        if (!existing) return reply.code(404).send({ error: 'Combatant not found' });

        await prisma.encounterCombatant.delete({ where: { id: request.params.id } });
        const encounter = await emitEncounter(existing.encounterId, existing.encounter.sessionId);
        return reply.code(200).send(encounter);
      } catch (error) {
        fastify.log.error(error);
        return reply.code(500).send({ error: 'Failed to delete combatant' });
      }
    }
  );
}
