import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '../services/api';
import type {
    Session,
    SessionParticipant,
    DiceRoll,
    Generation,
    SceneShot,
    Encounter,
} from '@dnd/shared';

export const useSessionStore = defineStore('session', () => {
    const session = ref<Session | null>(null);
    const participants = ref<SessionParticipant[]>([]);
    const sceneShots = ref<SceneShot[]>([]);
    const sceneGenerations = ref<Generation[]>([]);
    const stagingEntities = ref<any[]>([]);
    const encounter = ref<Encounter | null>(null);
    const lastDiceRoll = ref<DiceRoll | null>(null);
    const generationStatuses = ref<Record<string, { status: string; error?: string }>>({});
    const loading = ref(false);
    const error = ref<string | null>(null);
    const socket = ref<WebSocket | null>(null);

    const latestScene = computed(() => {
        return sceneShots.value.length > 0 ? sceneShots.value[0] : null;
    });

    function currentRole(): string | null {
        try {
            const userRaw = localStorage.getItem('dnd_user');
            return userRaw ? JSON.parse(userRaw)?.role ?? null : null;
        } catch {
            return null;
        }
    }

    function filterEncounterPayload(payload: Encounter | null): Encounter | null {
        if (!payload) return null;
        if (currentRole() !== 'PLAYER' || !payload.combatants) return payload;
        return {
            ...payload,
            combatants: payload.combatants.filter((c) => !c.isHidden),
        };
    }

    async function fetchSession(id: string) {
        loading.value = true;
        error.value = null;
        try {
            const data = await api.getSession(id);
            session.value = data;
            participants.value = data.participants || [];
            await Promise.all([
                fetchSceneShots(),
                fetchSceneGenerations(),
                fetchStagingEntities(),
                fetchActiveEncounter(),
            ]);
        } catch (err) {
            error.value = err instanceof Error ? err.message : 'Failed to fetch session';
        } finally {
            loading.value = false;
        }
    }

    async function fetchActiveEncounter() {
        if (!session.value) return;
        try {
            encounter.value = await api.getActiveEncounter(session.value.id);
        } catch (err) {
            console.error('Failed to fetch encounter:', err);
            encounter.value = null;
        }
    }

    async function fetchStagingEntities() {
        if (!session.value) return;
        try {
            const userRaw = localStorage.getItem('dnd_user');
            const role = userRaw ? JSON.parse(userRaw)?.role : null;
            if (role !== 'DM') {
                stagingEntities.value = [];
                return;
            }
            const data = await api.getStagingEntities(session.value.worldId);
            stagingEntities.value = data;
        } catch (err) {
            console.error('Failed to fetch staging entities:', err);
        }
    }

    async function approveStagingEntity(id: string) {
        try {
            await api.approveStagingEntity(id);
            // WebSocket will trigger refresh, but we can optimistically filter
            // stagingEntities.value = stagingEntities.value.filter(e => e.id !== id);
        } catch (err) {
            error.value = err instanceof Error ? err.message : 'Failed to approve entity';
        }
    }

    async function rejectStagingEntity(id: string) {
        try {
            await api.rejectStagingEntity(id);
        } catch (err) {
            error.value = err instanceof Error ? err.message : 'Failed to reject entity';
        }
    }

    async function fetchSceneShots() {
        if (!session.value) return;
        try {
            const allGenerations = await api.getWorldGenerations(session.value.worldId);
            const sceneGens = allGenerations
                .filter((g) => g.kind === 'scene' && g.sessionId === session.value!.id && g.status === 'succeeded')
                .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

            if (sceneGens.length > 0) {
                const latestGen = sceneGens[0];
                if (latestGen.resultJson?.imageUrl) {
                    sceneShots.value = [
                        {
                            id: latestGen.id,
                            sessionId: session.value.id,
                            imageUrl: latestGen.resultJson.imageUrl as string,
                            prompt: latestGen.requestJson.prompt as string || null,
                            createdAt: latestGen.updatedAt,
                        },
                    ];
                }
            } else {
                sceneShots.value = [];
            }
        } catch (err) {
            console.error('Failed to fetch scene shots:', err);
        }
    }

    async function fetchSceneGenerations() {
        if (!session.value) return;
        try {
            const allGenerations = await api.getWorldGenerations(session.value.worldId);
            sceneGenerations.value = allGenerations
                .filter((g) => g.kind === 'scene' && g.sessionId === session.value!.id)
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        } catch (err) {
            console.error('Failed to fetch scene generations:', err);
        }
    }

    function connectWebSocket(sessionId: string) {
        if (socket.value) {
            socket.value.close();
        }

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = import.meta.env.VITE_API_URL?.replace(/^https?:\/\//, '') || 'localhost:3000';
        const wsUrl = `${protocol}//${host}/ws/sessions/${sessionId}`;

        socket.value = new WebSocket(wsUrl);

        socket.value.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                handleWebSocketMessage(data);
            } catch (e) {
                console.error('Failed to parse WebSocket message:', e);
            }
        };

        socket.value.onclose = () => {
            console.log('WebSocket disconnected');
            socket.value = null;
        };

        socket.value.onerror = (err) => {
            console.error('WebSocket error:', err);
        };
    }

    function handleWebSocketMessage(message: any) {
        const { type, payload } = message;

        switch (type) {
            case 'dice_rolled':
                lastDiceRoll.value = payload;
                break;
            case 'scene_generated':
                fetchSceneShots();
                fetchSceneGenerations();
                break;
            case 'pc_updated':
                if (payload?.id) {
                    const index = participants.value.findIndex(p => p.pc?.id === payload.id);
                    if (index !== -1 && participants.value[index].pc) {
                        participants.value[index].pc = { ...participants.value[index].pc!, ...payload };
                    }
                }
                break;
            case 'session_log_added':
                break;
            case 'entity_revealed':
                console.log('Entity revealed:', payload);
                break;
            case 'staging_updated':
                fetchStagingEntities();
                break;
            case 'generation_running':
                generationStatuses.value[payload.generationId] = { status: 'running' };
                break;
            case 'generation_success':
                generationStatuses.value[payload.generationId] = { status: 'success' };
                if (payload.kind === 'scene') {
                    fetchSceneShots();
                    fetchSceneGenerations();
                }
                break;
            case 'generation_failed':
                generationStatuses.value[payload.generationId] = { status: 'failed', error: payload.error };
                break;
            case 'encounter_updated':
                if (payload?.status === 'ended') {
                    encounter.value = null;
                } else {
                    encounter.value = filterEncounterPayload(payload);
                }
                break;
        }
    }

    function setEncounter(value: Encounter | null) {
        encounter.value = value;
    }

    function disconnectWebSocket() {
        if (socket.value) {
            socket.value.close();
            socket.value = null;
        }
    }

    return {
        session,
        participants,
        sceneShots,
        sceneGenerations,
        stagingEntities,
        encounter,
        lastDiceRoll,
        latestScene,
        generationStatuses,
        loading,
        error,
        fetchSession,
        fetchStagingEntities,
        fetchActiveEncounter,
        setEncounter,
        approveStagingEntity,
        rejectStagingEntity,
        connectWebSocket,
        disconnectWebSocket,
    };
});
