/*
  Warnings:

  - You are about to drop the column `description` on the `pcs` table. All the data in the column will be lost.
  - Made the column `level` on table `pcs` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "CharacterType" AS ENUM ('pc', 'npc');

-- AlterTable
ALTER TABLE "pcs" DROP COLUMN "description",
ADD COLUMN     "ac" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "cha" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "con" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "dex" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "hpCurrent" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "hpMax" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "int" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "inventory" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "profBonus" INTEGER,
ADD COLUMN     "race" TEXT,
ADD COLUMN     "savesProficient" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "skillsProficient" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "speed" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "str" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "wis" INTEGER NOT NULL DEFAULT 10,
ALTER COLUMN "level" SET NOT NULL,
ALTER COLUMN "level" SET DEFAULT 1;

-- CreateTable
CREATE TABLE "session_participants" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "pcId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "character_change_logs" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "characterType" "CharacterType" NOT NULL,
    "characterId" TEXT NOT NULL,
    "patchJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "character_change_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "session_participants_sessionId_pcId_key" ON "session_participants"("sessionId", "pcId");

-- AddForeignKey
ALTER TABLE "session_participants" ADD CONSTRAINT "session_participants_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_participants" ADD CONSTRAINT "session_participants_pcId_fkey" FOREIGN KEY ("pcId") REFERENCES "pcs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "character_change_logs" ADD CONSTRAINT "character_change_logs_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
