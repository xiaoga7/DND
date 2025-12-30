import { Job } from 'bullmq';
import { prisma } from './prisma.js';
import { generateImage } from './banana-api.js';
import { saveGeneratedImage } from './file-storage.js';

export interface GenerationJobData {
  generationId: string;
  kind: 'map' | 'scene' | 'portrait';
  requestJson: Record<string, unknown>;
  worldId: string;
  sessionId?: string | null;
}

function toPublicUploadsUrl(storedRelativePath: string) {
  // storedRelativePath 建議規格：不含 /uploads 前綴，例如 "scene/abc.png"
  const cleaned = storedRelativePath.replace(/^\/+/, '').replace(/^uploads\/+/, '');
  return `/uploads/${cleaned}`;
}

function getPromptOrThrow(requestJson: Record<string, unknown>) {
  const prompt = requestJson['prompt'];
  if (typeof prompt !== 'string' || !prompt.trim()) {
    throw new Error('Prompt is required (requestJson.prompt must be a non-empty string)');
  }
  return prompt.trim();
}

export async function processGenerationJob(job: Job<GenerationJobData>): Promise<void> {
  const { generationId, kind, requestJson, sessionId } = job.data;

  try {
    await prisma.generation.update({
      where: { id: generationId },
      data: { status: 'running' },
    });

    const prompt = getPromptOrThrow(requestJson);

    // 1) 呼叫 Banana
    const imageData = await generateImage(prompt);

    // 2) 存檔（回傳值規格務必固定：例如 "portrait/<id>.png"）
    const storedRelativePath = await saveGeneratedImage(imageData, kind, generationId);
    const imageUrl = toPublicUploadsUrl(storedRelativePath);

    // 3) 先做 side-effect（map/scene/portrait）
    switch (kind) {
      case 'map':
        await handleMapGeneration(requestJson, imageUrl);
        break;
      case 'scene':
        await handleSceneGeneration(sessionId, imageUrl, prompt);
        break;
      case 'portrait':
        await handlePortraitGeneration(requestJson, imageUrl);
        break;
      default:
        throw new Error(`Unsupported generation kind: ${kind}`);
    }

    // 4) 最後才標記 succeeded + 寫 resultJson
    await prisma.generation.update({
      where: { id: generationId },
      data: {
        status: 'succeeded',
        resultJson: {
          imageUrl,
          storedRelativePath,
          prompt,
          kind,
        },
      },
    });
  } catch (error) {
    console.error(`Generation ${generationId} failed:`, error);

    // 避免 error update 又炸掉把原始錯吃掉（可選）
    try {
      await prisma.generation.update({
        where: { id: generationId },
        data: {
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    } catch (e) {
      console.error(`Failed to mark generation ${generationId} as failed:`, e);
    }

    throw error;
  }
}

async function handleMapGeneration(requestJson: Record<string, unknown>, imageUrl: string): Promise<void> {
  const mapId = requestJson['mapId'];
  if (typeof mapId !== 'string' || !mapId) {
    throw new Error('mapId is required for map generation (requestJson.mapId must be string)');
  }

  await prisma.map.update({
    where: { id: mapId },
    data: { imageUrl },
  });
}

async function handleSceneGeneration(
  sessionId: string | null | undefined,
  imageUrl: string,
  prompt: string
): Promise<void> {
  if (!sessionId) {
    throw new Error('sessionId is required for scene generation (job.data.sessionId missing)');
  }

  await prisma.sceneShot.create({
    data: { sessionId, imageUrl, prompt },
  });
}

async function handlePortraitGeneration(requestJson: Record<string, unknown>, imageUrl: string): Promise<void> {
  const entityType = requestJson['entityType'];
  const entityId = requestJson['entityId'];

  if ((entityType !== 'pc' && entityType !== 'npc') || typeof entityId !== 'string' || !entityId) {
    throw new Error('portrait requires requestJson.entityType ("pc"|"npc") and requestJson.entityId (string)');
  }

  if (entityType === 'pc') {
    // 真正做法：pc 表加 avatarUrl 或 avatarGenerationId
    await prisma.pc.update({
      where: { id: entityId },
      data: { avatarUrl: imageUrl }, // 前提是 schema 已經有 avatarUrl
    });
    return;
  }

  // 注意：這裡 model 名稱要跟你的 Prisma client 一致（npc / nPC）
  await prisma.npc.update({
    where: { id: entityId },
    data: { avatarUrl: imageUrl },
  });
}
