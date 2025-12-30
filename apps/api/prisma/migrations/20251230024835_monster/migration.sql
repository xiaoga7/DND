-- CreateTable
CREATE TABLE "monsters" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT,
    "size" TEXT,
    "alignment" TEXT,
    "armorClass" INTEGER DEFAULT 10,
    "hitPoints" INTEGER DEFAULT 1,
    "speed" TEXT,
    "str" INTEGER DEFAULT 10,
    "dex" INTEGER DEFAULT 10,
    "con" INTEGER DEFAULT 10,
    "int" INTEGER DEFAULT 10,
    "wis" INTEGER DEFAULT 10,
    "cha" INTEGER DEFAULT 10,
    "skills" JSONB,
    "senses" TEXT,
    "languages" TEXT,
    "challengeRating" TEXT,
    "traits" JSONB,
    "actions" JSONB,
    "legendaryActions" JSONB,
    "imageUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monsters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "items" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT,
    "rarity" TEXT,
    "weight" DOUBLE PRECISION,
    "value" INTEGER,
    "properties" JSONB,
    "attunement" BOOLEAN NOT NULL DEFAULT false,
    "cursed" BOOLEAN NOT NULL DEFAULT false,
    "imageUrl" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "monsters" ADD CONSTRAINT "monsters_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "items" ADD CONSTRAINT "items_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
