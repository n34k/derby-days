import { prisma } from "../../prisma";

function getStartOfWeekInTZ(timeZone = "America/Los_Angeles"): Date {
    const now = new Date();

    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        weekday: "short",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).formatToParts(now);

    const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";

    const yyyy = get("year");
    const mm = get("month");
    const dd = get("day");
    const weekday = get("weekday"); // "Sun".."Sat"
    const idx = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday);

    const localMidnight = new Date(`${yyyy}-${mm}-${dd}T00:00:00`);
    const diffToMonday = idx === 0 ? -6 : 1 - idx; // back to Monday
    const mondayLocal = new Date(localMidnight);
    mondayLocal.setDate(localMidnight.getDate() + diffToMonday);

    return mondayLocal;
}

/** Total money raised for a derby year: donations + ad purchases (t-shirts are excluded). */
export async function getTotalRaised(year: string): Promise<number> {
    const [don, ads] = await Promise.all([
        prisma.donation.aggregate({ where: { year }, _sum: { amount: true } }),
        prisma.adPurchase.aggregate({ where: { year }, _sum: { amount: true } }),
    ]);
    return Number(don._sum.amount ?? 0) + Number(ads._sum.amount ?? 0);
}

async function sumByTeam(year: string, since?: Date): Promise<Map<string, number>> {
    const where = { year, teamId: { not: null }, ...(since ? { createdAt: { gte: since } } : {}) };
    const [don, ads] = await Promise.all([
        prisma.donation.groupBy({ by: ["teamId"], where, _sum: { amount: true } }),
        prisma.adPurchase.groupBy({ by: ["teamId"], where, _sum: { amount: true } }),
    ]);
    const map = new Map<string, number>();
    for (const row of [...don, ...ads]) {
        if (!row.teamId) continue;
        map.set(row.teamId, (map.get(row.teamId) ?? 0) + Number(row._sum.amount ?? 0));
    }
    return map;
}

/** Money raised per team for a year. */
export async function getTeamRaised(year: string): Promise<Map<string, number>> {
    return sumByTeam(year);
}

export type TeamStanding = {
    id: string;
    name: string;
    points: number;
    tshirtsSold: number;
    moneyRaised: { overall: number; week: number };
};

/** Points per team for a year: the sum of that team's point awards. */
export async function getTeamPoints(year: string): Promise<Map<string, number>> {
    const rows = await prisma.pointAward.groupBy({
        by: ["teamId"],
        where: { team: { year } },
        _sum: { points: true },
    });
    return new Map(rows.map((r) => [r.teamId, r._sum.points ?? 0]));
}

/** All teams for a year with points, shirts sold, and money raised (overall + this week). */
export async function getTeamStandings(year: string): Promise<TeamStanding[]> {
    const [teams, points, overall, week] = await Promise.all([
        prisma.team.findMany({
            where: { year },
            select: { id: true, name: true, tshirtsSold: true },
        }),
        getTeamPoints(year),
        sumByTeam(year),
        sumByTeam(year, getStartOfWeekInTZ()),
    ]);

    return teams
        .map((t) => ({
            ...t,
            points: points.get(t.id) ?? 0,
            moneyRaised: { overall: overall.get(t.id) ?? 0, week: week.get(t.id) ?? 0 },
        }))
        .sort((a, b) => b.points - a.points);
}

/** Money raised per user for a year. */
export async function getUserRaised(year: string): Promise<Map<string, number>> {
    const where = { year, userId: { not: null } };
    const [don, ads] = await Promise.all([
        prisma.donation.groupBy({ by: ["userId"], where, _sum: { amount: true } }),
        prisma.adPurchase.groupBy({ by: ["userId"], where, _sum: { amount: true } }),
    ]);
    const map = new Map<string, number>();
    for (const row of [...don, ...ads]) {
        if (!row.userId) continue;
        map.set(row.userId, (map.get(row.userId) ?? 0) + Number(row._sum.amount ?? 0));
    }
    return map;
}

/** Scored events for a year with their awards (team name included), newest results last. */
export async function getEventStandings(year: string) {
    return prisma.derbyEvent.findMany({
        where: { year, kind: { not: "NONE" } },
        include: {
            awards: { include: { team: { select: { id: true, name: true } } } },
            owner: { select: { name: true } },
        },
        orderBy: [{ startTime: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    });
}

export type EventStanding = Awaited<ReturnType<typeof getEventStandings>>[number];
