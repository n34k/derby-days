"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";
import type { DerbyEvent, PointAward, Team } from "@/generated/prisma";
import greekLetters from "@/lib/greekLetters";
import { ordinal, pointsForPlacement } from "@/lib/derbyEvents";

export type EventWithAwards = DerbyEvent & { awards: PointAward[] };
export type TeamOption = Pick<Team, "id" | "name">;
export type AwardRow = { points: string; note: string };

export function teamLabel(team: TeamOption) {
    return `${greekLetters(team.id)} · ${team.name}`;
}

/** Points + note inputs per team, for AWARD events. Teams with no points entered get nothing. */
export function AwardInputs({
    teams,
    rows,
    onChange,
    disabled,
}: {
    teams: TeamOption[];
    rows: Record<string, AwardRow>;
    onChange: (teamId: string, row: AwardRow) => void;
    disabled?: boolean;
}) {
    return (
        <div className="flex flex-col gap-2">
            <p className="text-sm opacity-80">Leave points blank for teams that get nothing. Negative points are a penalty.</p>
            {teams.map((t) => {
                const row = rows[t.id] ?? { points: "", note: "" };
                return (
                    <div
                        key={t.id}
                        className="flex items-center gap-2"
                    >
                        <span className="w-32 shrink-0 truncate">{teamLabel(t)}</span>
                        <input
                            type="number"
                            step={1}
                            className="input input-bordered input-sm w-24"
                            placeholder="pts"
                            value={row.points}
                            onChange={(e) => onChange(t.id, { ...row, points: e.target.value })}
                            disabled={disabled}
                        />
                        <input
                            type="text"
                            className="input input-bordered input-sm flex-1"
                            placeholder="Note (optional)"
                            value={row.note}
                            onChange={(e) => onChange(t.id, { ...row, note: e.target.value })}
                            disabled={disabled}
                        />
                    </div>
                );
            })}
        </div>
    );
}

/** AWARD rows to API results; returns an error string for bad numbers. */
export function awardRowsToResults(rows: Record<string, AwardRow>) {
    const results: { teamId: string; points: number; note: string | null }[] = [];
    for (const [teamId, row] of Object.entries(rows)) {
        if (row.points.trim() === "") continue;
        const points = Number(row.points);
        if (!Number.isInteger(points)) return { error: "Points must be whole numbers" };
        results.push({ teamId, points, note: row.note.trim() || null });
    }
    return { results };
}

type Props = {
    event: EventWithAwards;
    teams: TeamOption[];
    onClose: () => void;
};

export default function EventResultsModal({ event, teams, onClose }: Props) {
    const router = useRouter();
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // PLACEMENT: teamId -> placement ("" = did not place)
    const [placements, setPlacements] = useState<Record<string, string>>(() =>
        Object.fromEntries(event.awards.map((a) => [a.teamId, a.placement != null ? String(a.placement) : ""]))
    );
    // DERBY: the winning team
    const [winner, setWinner] = useState(event.awards[0]?.teamId ?? "");
    // AWARD: teamId -> points/note
    const [awardRows, setAwardRows] = useState<Record<string, AwardRow>>(() =>
        Object.fromEntries(event.awards.map((a) => [a.teamId, { points: String(a.points), note: a.note ?? "" }]))
    );

    const buildResults = () => {
        if (event.kind === "PLACEMENT") {
            return {
                results: Object.entries(placements)
                    .filter(([, p]) => p !== "")
                    .map(([teamId, p]) => ({ teamId, placement: Number(p) })),
            };
        }
        if (event.kind === "DERBY") return { results: winner ? [{ teamId: winner }] : [] };
        return awardRowsToResults(awardRows);
    };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        const built = buildResults();
        if ("error" in built) {
            setError(built.error ?? "Invalid results");
            return;
        }

        setSubmitting(true);
        setError(null);
        try {
            const res = await fetch(`/api/admin/event/${event.id}/results`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ results: built.results }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data?.error || "Failed to save results");
            }
            router.refresh();
            onClose();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setSubmitting(false);
        }
    };

    const placementOptions = Array.from({ length: teams.length }, (_, i) => i + 1);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-primary p-6 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                <h2 className="text-xl font-bold mb-1">Results: {event.title}</h2>
                <p className="text-sm opacity-80 mb-4">Saving replaces this event&apos;s current results.</p>

                <form
                    onSubmit={submit}
                    className="flex flex-col gap-3"
                >
                    {event.kind === "PLACEMENT" &&
                        teams.map((t) => {
                            const p = placements[t.id] ?? "";
                            return (
                                <div
                                    key={t.id}
                                    className="flex items-center gap-2"
                                >
                                    <span className="w-40 shrink-0 truncate">{teamLabel(t)}</span>
                                    <select
                                        className="select select-bordered select-sm flex-1"
                                        value={p}
                                        onChange={(e) => setPlacements((prev) => ({ ...prev, [t.id]: e.target.value }))}
                                        disabled={submitting}
                                    >
                                        <option value="">Did not place</option>
                                        {placementOptions.map((n) => (
                                            <option
                                                key={n}
                                                value={n}
                                            >
                                                {ordinal(n)}
                                            </option>
                                        ))}
                                    </select>
                                    <span className="w-16 text-right">
                                        {p ? `${pointsForPlacement(event.placementPoints, Number(p))} pts` : "—"}
                                    </span>
                                </div>
                            );
                        })}

                    {event.kind === "DERBY" && (
                        <label className="flex flex-col gap-1">
                            <span>Won by ({event.derbyPoints ?? 0} pts)</span>
                            <select
                                className="select select-bordered w-full"
                                value={winner}
                                onChange={(e) => setWinner(e.target.value)}
                                disabled={submitting}
                            >
                                <option value="">Nobody yet</option>
                                {teams.map((t) => (
                                    <option
                                        key={t.id}
                                        value={t.id}
                                    >
                                        {teamLabel(t)}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}

                    {event.kind === "AWARD" && (
                        <AwardInputs
                            teams={teams}
                            rows={awardRows}
                            onChange={(teamId, row) => setAwardRows((prev) => ({ ...prev, [teamId]: row }))}
                            disabled={submitting}
                        />
                    )}

                    {error && <p className="text-error text-sm">{error}</p>}

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            className="btn"
                            onClick={onClose}
                            disabled={submitting}
                            title="Close"
                        >
                            <XMarkIcon className="h-4 w-4" />
                        </button>
                        <button
                            type="submit"
                            className="btn btn-secondary"
                            disabled={submitting}
                            title="Save results"
                        >
                            {submitting ? "Saving…" : <CheckIcon className="h-4 w-4" />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
