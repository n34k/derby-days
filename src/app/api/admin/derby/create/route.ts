import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma";
import { isAdmin } from "@/lib/isAdmin";
import getYear from "@/lib/getYear";
import { snapshotJudges } from "@/lib/derbyYear";

// Starts a new Derby Days year. Nothing is deleted: teams, transactions, draft picks and
// schedule entries from past years stay in the database, scoped by their `year`.
// This route:
//  - creates the DerbyStats row for the new year
//  - marks the selected users inactive (their data stays, they can no longer sign in)
//  - clears everyone's current team and demotes head coaches back to BROTHER
export async function POST(req: NextRequest) {
    try {
        if (!(await isAdmin())) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        const body = await req.json().catch(() => ({}));
        const inactiveUserIds: unknown = body?.inactiveUserIds ?? [];
        if (!Array.isArray(inactiveUserIds) || !inactiveUserIds.every((id) => typeof id === "string")) {
            return NextResponse.json({ error: "inactiveUserIds must be an array of user ids" }, { status: 400 });
        }

        const year = getYear();

        if (await prisma.derbyStats.findUnique({ where: { id: year } })) {
            return NextResponse.json({ error: `Derby Days ${year} already exists` }, { status: 409 });
        }

        // If the previous year was never ended, save its judges now, before roles and
        // active flags change for the new year.
        const previous = await prisma.derbyStats.findFirst({
            orderBy: { id: "desc" },
            select: { id: true, derbyDaddyId: true, _count: { select: { judges: true } } },
        });
        if (previous && !previous.derbyDaddyId && previous._count.judges === 0) {
            await prisma.$transaction((tx) => snapshotJudges(tx, previous.id));
        }

        const [, deactivated] = await prisma.$transaction([
            prisma.derbyStats.create({ data: { id: year } }),

            // Never deactivate admins
            prisma.user.updateMany({
                where: { id: { in: inactiveUserIds as string[] }, globalRole: { not: "ADMIN" } },
                data: { active: false },
            }),

            // Teams are per-year, so nobody is on a team yet
            prisma.user.updateMany({ data: { teamId: null } }),

            // Head coaches are chosen again each year; judges keep their role
            prisma.user.updateMany({
                where: { globalRole: "HEAD_COACH" },
                data: { globalRole: "BROTHER" },
            }),
        ]);

        return NextResponse.json({
            success: true,
            derbyStats: { id: year, status: "CREATED" },
            deactivatedUsers: deactivated.count,
        });
    } catch (err) {
        console.error("Create Derby Days error:", err);
        return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
    }
}
