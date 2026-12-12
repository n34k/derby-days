-- Points become a ledger: DerbyEvent (schedule item and/or points source)
-- plus PointAward (one point transaction per team per event).
-- ScheduleEntry rows move into DerbyEvent; Team.points moves into PointAward.

-- 1) New enum and tables
CREATE TYPE "EventKind" AS ENUM ('NONE', 'PLACEMENT', 'AWARD', 'DERBY');

CREATE TABLE "DerbyEvent" (
    "id" TEXT NOT NULL,
    "year" TEXT NOT NULL,
    "kind" "EventKind" NOT NULL DEFAULT 'NONE',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "showOnSchedule" BOOLEAN NOT NULL DEFAULT false,
    "startTime" TIMESTAMP(3),
    "location" TEXT,
    "placementPoints" INTEGER[],
    "derbyPoints" INTEGER,
    "ownerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DerbyEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PointAward" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "placement" INTEGER,
    "points" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PointAward_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DerbyEvent_year_idx" ON "DerbyEvent"("year");
CREATE INDEX "PointAward_teamId_idx" ON "PointAward"("teamId");
CREATE UNIQUE INDEX "PointAward_eventId_teamId_key" ON "PointAward"("eventId", "teamId");

ALTER TABLE "DerbyEvent" ADD CONSTRAINT "DerbyEvent_year_fkey" FOREIGN KEY ("year") REFERENCES "DerbyStats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DerbyEvent" ADD CONSTRAINT "DerbyEvent_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PointAward" ADD CONSTRAINT "PointAward_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "DerbyEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PointAward" ADD CONSTRAINT "PointAward_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2) Schedule entries become schedule-only events (ids kept)
INSERT INTO "DerbyEvent" ("id", "year", "kind", "title", "description", "showOnSchedule", "startTime", "location", "placementPoints", "createdAt", "updatedAt")
SELECT "id", "year", 'NONE', "title", "description", true, "startTime", "location", '{}', "createdAt", "updatedAt"
FROM "ScheduleEntry";

-- 3) Existing team points become one award event per year
INSERT INTO "DerbyEvent" ("id", "year", "kind", "title", "description", "placementPoints", "updatedAt")
SELECT 'legacy-points-' || t."year", t."year", 'AWARD', 'Points before ledger',
       'Team point totals carried over from before points were tracked per event.', '{}', NOW()
FROM "Team" t
WHERE t."points" <> 0
GROUP BY t."year";

INSERT INTO "PointAward" ("id", "eventId", "teamId", "points")
SELECT 'legacy-points-' || t."id", 'legacy-points-' || t."year", t."id", t."points"
FROM "Team" t
WHERE t."points" <> 0;

-- 4) Drop what the ledger replaces
ALTER TABLE "ScheduleEntry" DROP CONSTRAINT "ScheduleEntry_year_fkey";
DROP TABLE "ScheduleEntry";
ALTER TABLE "Team" DROP COLUMN "points";
