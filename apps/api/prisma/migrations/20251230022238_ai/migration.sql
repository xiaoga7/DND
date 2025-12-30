/*
  Warnings:

  - You are about to drop the column `content` on the `generations` table. All the data in the column will be lost.
  - You are about to drop the column `prompt` on the `generations` table. All the data in the column will be lost.
  - You are about to drop the column `type` on the `generations` table. All the data in the column will be lost.
  - You are about to drop the column `role` on the `npcs` table. All the data in the column will be lost.
  - Added the required column `kind` to the `generations` table without a default value. This is not possible if the table is not empty.
  - Added the required column `requestJson` to the `generations` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `generations` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "GenerationKind" AS ENUM ('map', 'scene', 'portrait');

-- CreateEnum
CREATE TYPE "GenerationStatus" AS ENUM ('queued', 'running', 'succeeded', 'failed');

-- AlterTable
ALTER TABLE "generations" DROP COLUMN "content",
DROP COLUMN "prompt",
DROP COLUMN "type",
ADD COLUMN     "error" TEXT,
ADD COLUMN     "kind" "GenerationKind" NOT NULL,
ADD COLUMN     "requestJson" JSONB NOT NULL,
ADD COLUMN     "resultJson" JSONB,
ADD COLUMN     "status" "GenerationStatus" NOT NULL DEFAULT 'queued',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "npcs" DROP COLUMN "role",
ADD COLUMN     "alias" TEXT,
ADD COLUMN     "appearance" TEXT,
ADD COLUMN     "avatarUrl" TEXT,
ADD COLUMN     "motive" TEXT,
ADD COLUMN     "personality" TEXT,
ADD COLUMN     "secret" TEXT;

-- CreateTable
CREATE TABLE "npc_faction_memberships" (
    "id" TEXT NOT NULL,
    "npcId" TEXT NOT NULL,
    "factionId" TEXT NOT NULL,
    "roleTitle" TEXT,
    "loyalty" INTEGER NOT NULL DEFAULT 50,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "npc_faction_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scene_shots" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "prompt" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scene_shots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "npc_faction_memberships_npcId_factionId_key" ON "npc_faction_memberships"("npcId", "factionId");

-- AddForeignKey
ALTER TABLE "npc_faction_memberships" ADD CONSTRAINT "npc_faction_memberships_npcId_fkey" FOREIGN KEY ("npcId") REFERENCES "npcs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "npc_faction_memberships" ADD CONSTRAINT "npc_faction_memberships_factionId_fkey" FOREIGN KEY ("factionId") REFERENCES "factions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scene_shots" ADD CONSTRAINT "scene_shots_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
