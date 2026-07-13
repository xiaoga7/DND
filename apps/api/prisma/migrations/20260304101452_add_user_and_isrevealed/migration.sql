-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PLAYER', 'DM');

-- AlterTable
ALTER TABLE "items" ADD COLUMN     "isRevealed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "locations" ADD COLUMN     "isRevealed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "map_markers" ADD COLUMN     "isRevealed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "maps" ADD COLUMN     "isRevealed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "npcs" ADD COLUMN     "isRevealed" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'PLAYER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
