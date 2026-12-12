import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../../../prisma";
import { isAdmin } from "@/lib/isAdmin";
import { idP } from "@/models/routeParamsTypes";
import { buildAwards, ResultsSchema } from "../../schema";
import { revalidateEventPages } from "../../revalidate";

// Replaces all of an event's point awards with the submitted results.
export async function PUT(req: NextRequest, { params }: { params: idP }) {
    if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = ResultsSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid body" }, { status: 400 });
    }
    const { results } = parsed.data;

    const event = await prisma.derbyEvent.findUnique({ where: { id } });
    if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

    const teamIds = results.map((r) => r.teamId);
    const inYear = await prisma.team.count({ where: { id: { in: teamIds }, year: event.year } });
    if (inYear !== new Set(teamIds).size) {
        return NextResponse.json({ error: `Every team must be from Derby Days ${event.year}` }, { status: 400 });
    }

    const { awards, error } = buildAwards(event, results);
    if (error) return NextResponse.json({ error }, { status: 400 });

    await prisma.$transaction([
        prisma.pointAward.deleteMany({ where: { eventId: id } }),
        prisma.pointAward.createMany({ data: awards! }),
    ]);

    revalidateEventPages();
    const updated = await prisma.derbyEvent.findUnique({ where: { id }, include: { awards: true } });
    return NextResponse.json({ event: updated });
}
