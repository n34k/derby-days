import { z } from "zod";
import type { DerbyEvent, Prisma } from "@/generated/prisma";
import { pointsForPlacement } from "@/lib/derbyEvents";

const optionalText = z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v == null || v.trim() === "" ? null : v.trim()));

const isoDate = z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid date")
    .transform((v) => new Date(v));

export const ResultSchema = z.object({
    teamId: z.string().min(1),
    placement: z.number().int().min(1).nullable().optional(),
    points: z.number().int().nullable().optional(),
    note: optionalText,
});
export type ResultInput = z.infer<typeof ResultSchema>;

export const ResultsSchema = z.object({ results: z.array(ResultSchema) });

const EventFields = {
    kind: z.enum(["NONE", "PLACEMENT", "AWARD", "DERBY"]),
    title: z.string().trim().min(1, "Title is required"),
    description: optionalText,
    showOnSchedule: z.boolean(),
    startTime: isoDate.nullable(),
    location: optionalText,
    placementPoints: z.array(z.number().int()),
    derbyPoints: z.number().int().nullable(),
    ownerId: z.string().nullable(),
};

export const CreateEventSchema = z.object({
    ...EventFields,
    showOnSchedule: EventFields.showOnSchedule.default(false),
    startTime: EventFields.startTime.optional().default(null),
    placementPoints: EventFields.placementPoints.optional().default([]),
    derbyPoints: EventFields.derbyPoints.optional().default(null),
    ownerId: EventFields.ownerId.optional().default(null),
    results: z.array(ResultSchema).optional(), // lets an AWARD be created and awarded in one step
});

export const UpdateEventSchema = z.object(EventFields).partial();

type EventShape = Pick<
    DerbyEvent,
    "kind" | "showOnSchedule" | "startTime" | "placementPoints" | "derbyPoints" | "ownerId"
>;

/** Checks the fields an event of its kind needs. Returns an error message, or null when valid. */
export function validateEvent(e: EventShape): string | null {
    if (e.showOnSchedule && !e.startTime) return "Events on the schedule need a start time";
    if (e.kind === "PLACEMENT" && e.placementPoints.length === 0) {
        return "Placement events need points for at least 1st place";
    }
    if (e.kind === "DERBY") {
        if (e.derbyPoints == null) return "Derbies need a point value";
        if (!e.ownerId) return "Derbies need an owner (a judge or the Derby Daddy)";
    }
    return null;
}

/** Fields that do not apply to a kind are cleared, so a kind change leaves no stale config. */
export function normalizeForKind<T extends Partial<EventShape>>(e: T & { kind: DerbyEvent["kind"] }): T {
    return {
        ...e,
        placementPoints: e.kind === "PLACEMENT" ? e.placementPoints ?? [] : [],
        derbyPoints: e.kind === "DERBY" ? e.derbyPoints ?? null : null,
        ownerId: e.kind === "DERBY" ? e.ownerId ?? null : null,
    };
}

/**
 * Turns submitted results into PointAward rows for an event. Points are derived on the
 * server for PLACEMENT and DERBY; AWARD takes the points as given.
 */
export function buildAwards(
    event: Pick<DerbyEvent, "id" | "kind" | "placementPoints" | "derbyPoints">,
    results: ResultInput[]
): { awards?: Prisma.PointAwardCreateManyInput[]; error?: string } {
    if (event.kind === "NONE" && results.length > 0) {
        return { error: "Schedule-only events do not award points" };
    }
    if (new Set(results.map((r) => r.teamId)).size !== results.length) {
        return { error: "A team can only appear once per event" };
    }
    if (event.kind === "DERBY" && results.length > 1) {
        return { error: "A derby is won by one team" };
    }

    const awards: Prisma.PointAwardCreateManyInput[] = [];
    for (const r of results) {
        const base = { eventId: event.id, teamId: r.teamId, note: r.note ?? null };
        if (event.kind === "PLACEMENT") {
            if (r.placement == null) return { error: "Every team in the results needs a placement" };
            awards.push({
                ...base,
                placement: r.placement,
                points: pointsForPlacement(event.placementPoints, r.placement),
            });
        } else if (event.kind === "DERBY") {
            awards.push({ ...base, points: event.derbyPoints ?? 0 });
        } else {
            if (r.points == null) return { error: "Every team in the results needs a point amount" };
            awards.push({ ...base, points: r.points });
        }
    }
    return { awards };
}
