import type { EventKind } from "@/generated/prisma";

export const EventKindLabels: Record<EventKind, string> = {
    NONE: "Schedule only",
    PLACEMENT: "Placement",
    AWARD: "Award",
    DERBY: "Derby",
};

export function ordinal(n: number): string {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    switch (n % 10) {
        case 1:
            return `${n}st`;
        case 2:
            return `${n}nd`;
        case 3:
            return `${n}rd`;
        default:
            return `${n}th`;
    }
}

/** Points a team earns for a placement (1-based). Placements past the list earn 0. */
export function pointsForPlacement(placementPoints: number[], placement: number): number {
    return placementPoints[placement - 1] ?? 0;
}

/** "1st 50 · 2nd 30 · 3rd 20" for placement events, "25 pts" for derbies, null otherwise. */
export function describePoints(event: {
    kind: EventKind;
    placementPoints: number[];
    derbyPoints: number | null;
}): string | null {
    if (event.kind === "PLACEMENT" && event.placementPoints.length > 0) {
        return event.placementPoints.map((p, i) => `${ordinal(i + 1)} ${p}`).join(" · ");
    }
    if (event.kind === "DERBY" && event.derbyPoints != null) {
        return `${event.derbyPoints} pts`;
    }
    return null;
}

/** Awards sorted for display: by placement first, then by points. */
export function sortAwards<T extends { placement: number | null; points: number }>(awards: T[]): T[] {
    return [...awards].sort((a, b) => {
        if (a.placement != null && b.placement != null && a.placement !== b.placement) {
            return a.placement - b.placement;
        }
        return b.points - a.points;
    });
}
