-- Expand PC fields to better match DND5E character sheet
ALTER TABLE "pcs"
ADD COLUMN     "background" TEXT,
ADD COLUMN     "backgroundFeature" TEXT,
ADD COLUMN     "raceTraits" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "classTraits" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "backgroundTraits" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "personalityTraits" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "ideals" TEXT,
ADD COLUMN     "bonds" TEXT,
ADD COLUMN     "flaws" TEXT,
ADD COLUMN     "appearanceTraits" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

