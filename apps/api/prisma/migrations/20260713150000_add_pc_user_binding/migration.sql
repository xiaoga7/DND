-- AlterTable
ALTER TABLE "pcs" ADD COLUMN "userId" TEXT;

-- AddForeignKey
ALTER TABLE "pcs" ADD CONSTRAINT "pcs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
