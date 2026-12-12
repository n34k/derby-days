-- Save each year's judges and Derby Daddy, since User.globalRole only says who they are now.

-- 1) Schema
ALTER TABLE "DerbyStats" ADD COLUMN "derbyDaddyId" TEXT;

CREATE TABLE "_DerbyJudges" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_DerbyJudges_AB_pkey" PRIMARY KEY ("A","B")
);

CREATE INDEX "_DerbyJudges_B_index" ON "_DerbyJudges"("B");

ALTER TABLE "DerbyStats" ADD CONSTRAINT "DerbyStats_derbyDaddyId_fkey" FOREIGN KEY ("derbyDaddyId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "_DerbyJudges" ADD CONSTRAINT "_DerbyJudges_A_fkey" FOREIGN KEY ("A") REFERENCES "DerbyStats"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_DerbyJudges" ADD CONSTRAINT "_DerbyJudges_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2) Backfill: if the latest year is already ended, today's judges and admin are that year's
UPDATE "DerbyStats" d
SET "derbyDaddyId" = (SELECT "id" FROM "User" WHERE "globalRole" = 'ADMIN' ORDER BY "createdAt" LIMIT 1)
WHERE d."id" = (SELECT "id" FROM "DerbyStats" ORDER BY "id" DESC LIMIT 1)
  AND d."status" = 'COMPLETE';

INSERT INTO "_DerbyJudges" ("A", "B")
SELECT d."id", u."id"
FROM "DerbyStats" d
JOIN "User" u ON u."globalRole" = 'JUDGE' AND u."active" = true
WHERE d."id" = (SELECT "id" FROM "DerbyStats" ORDER BY "id" DESC LIMIT 1)
  AND d."status" = 'COMPLETE';
