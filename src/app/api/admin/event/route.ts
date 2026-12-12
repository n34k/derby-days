import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../prisma";
import { isAdmin } from "@/lib/isAdmin";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";
import { buildAwards, CreateEventSchema, normalizeForKind, validateEvent } from "./schema";
import { revalidateEventPages } from "./revalidate";

export async function GET() {
    const year = await getCurrentDerbyYear();
    const events = await prisma.derbyEvent.findMany({
        where: { year },
        include: { awards: true },
        orderBy: [{ startTime: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    });
    return NextResponse.json({ events });
}

export async function POST(req: NextRequest) {
    if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    const parsed = CreateEventSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid body" }, { status: 400 });
    }
    const { results, ...fields } = parsed.data;
    const data = normalizeForKind(fields);

    const invalid = validateEvent(data);
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });

    const year = await getCurrentDerbyYear();

    if (results?.length) {
        const teamIds = results.map((r) => r.teamId);
        const inYear = await prisma.team.count({ where: { id: { in: teamIds }, year } });
        if (inYear !== teamIds.length) {
            return NextResponse.json({ error: "Every team must be from this year's Derby Days" }, { status: 400 });
        }
    }

    try {
        const event = await prisma.$transaction(async (tx) => {
            const created = await tx.derbyEvent.create({ data: { ...data, year } });
            if (results?.length) {
                const { awards, error } = buildAwards(created, results);
                if (error) throw new Error(error);
                await tx.pointAward.createMany({ data: awards! });
            }
            return tx.derbyEvent.findUnique({ where: { id: created.id }, include: { awards: true } });
        });
        revalidateEventPages();
        return NextResponse.json({ event });
    } catch (err) {
        return NextResponse.json({ error: (err as Error).message }, { status: 400 });
    }
}
