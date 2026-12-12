import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma";
import { isAdmin } from "@/lib/isAdmin";
import { idP } from "@/models/routeParamsTypes";
import { pointsForPlacement } from "@/lib/derbyEvents";
import { normalizeForKind, UpdateEventSchema, validateEvent } from "../schema";
import { revalidateEventPages } from "../revalidate";

export async function PATCH(req: NextRequest, { params }: { params: idP }) {
    if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;

    const body = await req.json().catch(() => null);
    const parsed = UpdateEventSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid body" }, { status: 400 });
    }

    const existing = await prisma.derbyEvent.findUnique({ where: { id }, include: { awards: true } });
    if (!existing) return NextResponse.json({ error: "Event not found" }, { status: 404 });

    const merged = normalizeForKind({ ...existing, ...parsed.data });
    const invalid = validateEvent(merged);
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });

    // Changing the kind would leave results that no longer make sense
    if (merged.kind !== existing.kind && existing.awards.length > 0) {
        return NextResponse.json(
            { error: "Clear this event's results before changing its kind" },
            { status: 400 }
        );
    }

    const event = await prisma.$transaction(async (tx) => {
        const updated = await tx.derbyEvent.update({
            where: { id },
            data: {
                kind: merged.kind,
                title: merged.title,
                description: merged.description,
                showOnSchedule: merged.showOnSchedule,
                startTime: merged.startTime,
                location: merged.location,
                placementPoints: merged.placementPoints,
                derbyPoints: merged.derbyPoints,
                ownerId: merged.ownerId,
            },
        });

        // Keep stored award points in step with the event's point values
        for (const award of existing.awards) {
            let points = award.points;
            if (updated.kind === "PLACEMENT" && award.placement != null) {
                points = pointsForPlacement(updated.placementPoints, award.placement);
            } else if (updated.kind === "DERBY") {
                points = updated.derbyPoints ?? 0;
            }
            if (points !== award.points) {
                await tx.pointAward.update({ where: { id: award.id }, data: { points } });
            }
        }

        return tx.derbyEvent.findUnique({ where: { id }, include: { awards: true } });
    });

    revalidateEventPages();
    return NextResponse.json({ event });
}

export async function DELETE(_req: NextRequest, { params }: { params: idP }) {
    if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;

    // Awards cascade with the event
    await prisma.derbyEvent.delete({ where: { id } });
    revalidateEventPages();
    return NextResponse.json({ ok: true });
}
