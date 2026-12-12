-- Keep every Derby Days year: year-scope teams/transactions/schedule,
-- derive money totals from transactions, add User.active.

-- 1) Make sure there is a DerbyStats row to attach existing data to
INSERT INTO "DerbyStats" ("id", "status", "updatedAt")
SELECT EXTRACT(YEAR FROM NOW())::TEXT, 'CREATED', NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DerbyStats");

-- 2) Relax uniques that block multi-year history
DROP INDEX "DraftPick_userId_key";
DROP INDEX "Team_headCoachId_key";

-- 3) Add new columns (nullable first so we can backfill)
ALTER TABLE "Team"           ADD COLUMN "code" TEXT, ADD COLUMN "year" TEXT;
ALTER TABLE "Donation"       ADD COLUMN "year" TEXT;
ALTER TABLE "AdPurchase"     ADD COLUMN "year" TEXT;
ALTER TABLE "TshirtPurchase" ADD COLUMN "year" TEXT;
ALTER TABLE "ScheduleEntry"  ADD COLUMN "year" TEXT;
ALTER TABLE "User"           ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

-- 4) Backfill: all existing rows belong to the latest derby
UPDATE "Team"           SET "code" = "id", "year" = (SELECT "id" FROM "DerbyStats" ORDER BY "id" DESC LIMIT 1);
UPDATE "Donation"       SET "year" = (SELECT "id" FROM "DerbyStats" ORDER BY "id" DESC LIMIT 1);
UPDATE "AdPurchase"     SET "year" = (SELECT "id" FROM "DerbyStats" ORDER BY "id" DESC LIMIT 1);
UPDATE "TshirtPurchase" SET "year" = (SELECT "id" FROM "DerbyStats" ORDER BY "id" DESC LIMIT 1);
UPDATE "ScheduleEntry"  SET "year" = (SELECT "id" FROM "DerbyStats" ORDER BY "id" DESC LIMIT 1);

-- 5) Attribution backfill: transactions credited to a user on a team were
--    also credited to that team by the old counters, so record the team.
UPDATE "Donation" d SET "teamId" = u."teamId"
FROM "User" u WHERE d."userId" = u."id" AND d."teamId" IS NULL AND u."teamId" IS NOT NULL;
UPDATE "AdPurchase" a SET "teamId" = u."teamId"
FROM "User" u WHERE a."userId" = u."id" AND a."teamId" IS NULL AND u."teamId" IS NOT NULL;

-- 6) Enforce NOT NULL
ALTER TABLE "Team"           ALTER COLUMN "code" SET NOT NULL, ALTER COLUMN "year" SET NOT NULL;
ALTER TABLE "Donation"       ALTER COLUMN "year" SET NOT NULL;
ALTER TABLE "AdPurchase"     ALTER COLUMN "year" SET NOT NULL;
ALTER TABLE "TshirtPurchase" ALTER COLUMN "year" SET NOT NULL;
ALTER TABLE "ScheduleEntry"  ALTER COLUMN "year" SET NOT NULL;

-- 7) Drop counters that are now derived from transactions
ALTER TABLE "DerbyStats" DROP COLUMN "finalStandings", DROP COLUMN "totalRaised";
ALTER TABLE "Team" DROP COLUMN "moneyRaised";
ALTER TABLE "User" DROP COLUMN "moneyRaised";

-- 8) Indexes
CREATE INDEX "AdPurchase_year_idx" ON "AdPurchase"("year");
CREATE INDEX "Donation_year_idx" ON "Donation"("year");
CREATE INDEX "ScheduleEntry_year_idx" ON "ScheduleEntry"("year");
CREATE INDEX "Team_year_idx" ON "Team"("year");
CREATE UNIQUE INDEX "Team_code_year_key" ON "Team"("code", "year");
CREATE INDEX "TshirtPurchase_year_idx" ON "TshirtPurchase"("year");

-- 9) Foreign keys to DerbyStats
ALTER TABLE "Team" ADD CONSTRAINT "Team_year_fkey" FOREIGN KEY ("year") REFERENCES "DerbyStats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_year_fkey" FOREIGN KEY ("year") REFERENCES "DerbyStats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AdPurchase" ADD CONSTRAINT "AdPurchase_year_fkey" FOREIGN KEY ("year") REFERENCES "DerbyStats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TshirtPurchase" ADD CONSTRAINT "TshirtPurchase_year_fkey" FOREIGN KEY ("year") REFERENCES "DerbyStats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ScheduleEntry" ADD CONSTRAINT "ScheduleEntry_year_fkey" FOREIGN KEY ("year") REFERENCES "DerbyStats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
