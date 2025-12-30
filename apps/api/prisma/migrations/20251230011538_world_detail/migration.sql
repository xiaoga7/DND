/*
  Warnings:

  - You are about to drop the column `logType` on the `session_logs` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "LogType" AS ENUM ('narrative', 'combat', 'exploration', 'dialogue', 'ruling', 'loot', 'clue');

-- AlterTable
ALTER TABLE "session_logs" DROP COLUMN "logType",
ADD COLUMN     "pinned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "type" "LogType" NOT NULL DEFAULT 'narrative';
