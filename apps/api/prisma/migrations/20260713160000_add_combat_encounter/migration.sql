-- CreateEnum
CREATE TYPE "EncounterStatus" AS ENUM ('preparing', 'active', 'ended');

-- CreateEnum
CREATE TYPE "CombatantKind" AS ENUM ('pc', 'monster');

-- CreateTable
CREATE TABLE "encounters" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "mapId" TEXT,
    "name" TEXT NOT NULL DEFAULT '戰鬥',
    "status" "EncounterStatus" NOT NULL DEFAULT 'preparing',
    "round" INTEGER NOT NULL DEFAULT 1,
    "turnIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "encounters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "encounter_combatants" (
    "id" TEXT NOT NULL,
    "encounterId" TEXT NOT NULL,
    "kind" "CombatantKind" NOT NULL,
    "pcId" TEXT,
    "monsterId" TEXT,
    "name" TEXT NOT NULL,
    "hpCurrent" INTEGER NOT NULL,
    "hpMax" INTEGER NOT NULL,
    "ac" INTEGER NOT NULL DEFAULT 10,
    "initiative" INTEGER NOT NULL DEFAULT 0,
    "tokenX" DOUBLE PRECISION,
    "tokenY" DOUBLE PRECISION,
    "tokenColor" TEXT,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "conditions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "encounter_combatants_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_mapId_fkey" FOREIGN KEY ("mapId") REFERENCES "maps"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounter_combatants" ADD CONSTRAINT "encounter_combatants_encounterId_fkey" FOREIGN KEY ("encounterId") REFERENCES "encounters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounter_combatants" ADD CONSTRAINT "encounter_combatants_pcId_fkey" FOREIGN KEY ("pcId") REFERENCES "pcs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounter_combatants" ADD CONSTRAINT "encounter_combatants_monsterId_fkey" FOREIGN KEY ("monsterId") REFERENCES "monsters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
