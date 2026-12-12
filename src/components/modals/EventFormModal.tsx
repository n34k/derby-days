"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, PlusIcon, TrashIcon, XMarkIcon } from "@heroicons/react/24/outline";
import type { EventKind, User } from "@/generated/prisma";
import { EventKindLabels, ordinal } from "@/lib/derbyEvents";
import { AwardInputs, awardRowsToResults, AwardRow, EventWithAwards, TeamOption } from "./EventResultsModal";

export type OwnerOption = Pick<User, "id" | "name" | "email" | "globalRole">;

const KindHelp: Record<EventKind, string> = {
    NONE: "Shows on the schedule but awards no points.",
    PLACEMENT: "Teams are ranked; each placement earns the points you set below.",
    AWARD: "A named, one-off amount of points for one or more teams.",
    DERBY: "A judge's or the Derby Daddy's derby, won by one team for a fixed number of points.",
};

function toDateTimeLocalValue(d: Date | string) {
    const date = new Date(d);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
        date.getMinutes()
    )}`;
}

type Props = {
    event?: EventWithAwards; // edit when given, create otherwise
    teams: TeamOption[];
    owners: OwnerOption[];
    onClose: () => void;
};

export default function EventFormModal({ event, teams, owners, onClose }: Props) {
    const router = useRouter();
    const editing = !!event;

    const [kind, setKind] = useState<EventKind>(event?.kind ?? "PLACEMENT");
    const [title, setTitle] = useState(event?.title ?? "");
    const [description, setDescription] = useState(event?.description ?? "");
    const [showOnSchedule, setShowOnSchedule] = useState(event?.showOnSchedule ?? true);
    const [startTime, setStartTime] = useState(event?.startTime ? toDateTimeLocalValue(event.startTime) : "");
    const [location, setLocation] = useState(event?.location ?? "");
    const [placementPoints, setPlacementPoints] = useState<string[]>(
        event?.placementPoints.length ? event.placementPoints.map(String) : ["", "", ""]
    );
    const [derbyPoints, setDerbyPoints] = useState(event?.derbyPoints != null ? String(event.derbyPoints) : "");
    const [ownerId, setOwnerId] = useState(event?.ownerId ?? "");
    const [awardRows, setAwardRows] = useState<Record<string, AwardRow>>({});

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Derbies are made with the "Create judge derbies" button, so they can't be picked here,
    // and an existing derby stays a derby.
    const isDerby = event?.kind === "DERBY";
    const kindOptions = isDerby
        ? (["DERBY"] as EventKind[])
        : (Object.keys(EventKindLabels) as EventKind[]).filter((k) => k !== "DERBY");

    // Kind can only change while an event has no results
    const kindLocked = isDerby || (editing && event.awards.length > 0);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const pp = placementPoints.filter((p) => p.trim() !== "").map(Number);
        if (pp.some((n) => !Number.isInteger(n))) return setError("Placement points must be whole numbers");
        const dp = derbyPoints.trim() === "" ? null : Number(derbyPoints);
        if (dp != null && !Number.isInteger(dp)) return setError("Derby points must be a whole number");

        const body: Record<string, unknown> = {
            kind,
            title,
            description: description.trim() || null,
            showOnSchedule,
            startTime: startTime ? new Date(startTime).toISOString() : null,
            location: location.trim() || null,
            placementPoints: pp,
            derbyPoints: dp,
            ownerId: ownerId || null,
        };

        if (!editing && kind === "AWARD") {
            const built = awardRowsToResults(awardRows);
            if ("error" in built) return setError(built.error ?? "Invalid points");
            body.results = built.results;
        }

        setSubmitting(true);
        try {
            const res = await fetch(editing ? `/api/admin/event/${event.id}` : "/api/admin/event", {
                method: editing ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data?.error || "Failed to save event");
            }
            router.refresh();
            onClose();
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-primary p-6 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                <h2 className="text-xl font-bold mb-4">{editing ? "Edit Event" : "Add Event"}</h2>

                <form
                    onSubmit={submit}
                    className="flex flex-col gap-3"
                >
                    <label className="flex flex-col gap-1">
                        <span>Kind</span>
                        <select
                            className="select select-bordered w-full"
                            value={kind}
                            onChange={(e) => setKind(e.target.value as EventKind)}
                            disabled={submitting || kindLocked}
                        >
                            {kindOptions.map((k) => (
                                <option
                                    key={k}
                                    value={k}
                                >
                                    {EventKindLabels[k]}
                                </option>
                            ))}
                        </select>
                        <span className="text-sm opacity-80">
                            {isDerby
                                ? KindHelp.DERBY
                                : kindLocked
                                  ? "Clear this event's results to change its kind."
                                  : KindHelp[kind]}
                        </span>
                    </label>

                    <input
                        type="text"
                        className="input input-bordered w-full"
                        placeholder="Title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        disabled={submitting}
                    />

                    <textarea
                        className="textarea textarea-bordered w-full"
                        placeholder="Description (optional)"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        disabled={submitting}
                        rows={2}
                    />

                    {kind === "PLACEMENT" && (
                        <div className="flex flex-col gap-2">
                            <span>Points per placement</span>
                            {placementPoints.map((p, i) => (
                                <div
                                    key={i}
                                    className="flex items-center gap-2"
                                >
                                    <span className="w-12">{ordinal(i + 1)}</span>
                                    <input
                                        type="number"
                                        step={1}
                                        className="input input-bordered input-sm w-28"
                                        value={p}
                                        onChange={(e) =>
                                            setPlacementPoints((prev) =>
                                                prev.map((v, j) => (j === i ? e.target.value : v))
                                            )
                                        }
                                        disabled={submitting}
                                    />
                                    {i === placementPoints.length - 1 && placementPoints.length > 1 && (
                                        <button
                                            type="button"
                                            className="btn btn-ghost btn-sm btn-circle"
                                            onClick={() => setPlacementPoints((prev) => prev.slice(0, -1))}
                                            disabled={submitting}
                                            title="Remove placement"
                                        >
                                            <TrashIcon className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>
                            ))}
                            <button
                                type="button"
                                className="btn btn-sm self-start"
                                onClick={() => setPlacementPoints((prev) => [...prev, ""])}
                                disabled={submitting}
                            >
                                <PlusIcon className="h-4 w-4" /> Add placement
                            </button>
                            <span className="text-sm opacity-80">Teams placing past the last row earn 0.</span>
                        </div>
                    )}

                    {kind === "DERBY" && (
                        <>
                            <label className="flex flex-col gap-1">
                                <span>Whose derby</span>
                                <select
                                    className="select select-bordered w-full"
                                    value={ownerId}
                                    onChange={(e) => setOwnerId(e.target.value)}
                                    disabled={submitting}
                                >
                                    <option value="">Choose a judge…</option>
                                    {owners.map((o) => (
                                        <option
                                            key={o.id}
                                            value={o.id}
                                        >
                                            {o.name ?? o.email}
                                            {o.globalRole === "ADMIN" ? " (Derby Daddy)" : ""}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="flex flex-col gap-1">
                                <span>Points</span>
                                <input
                                    type="number"
                                    step={1}
                                    className="input input-bordered w-full"
                                    value={derbyPoints}
                                    onChange={(e) => setDerbyPoints(e.target.value)}
                                    disabled={submitting}
                                />
                            </label>
                        </>
                    )}

                    {kind === "AWARD" && !editing && (
                        <AwardInputs
                            teams={teams}
                            rows={awardRows}
                            onChange={(teamId, row) => setAwardRows((prev) => ({ ...prev, [teamId]: row }))}
                            disabled={submitting}
                        />
                    )}

                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            className="checkbox checkbox-secondary"
                            checked={showOnSchedule}
                            onChange={(e) => setShowOnSchedule(e.target.checked)}
                            disabled={submitting}
                        />
                        <span>Show on schedule</span>
                    </label>

                    {showOnSchedule && (
                        <>
                            <input
                                type="datetime-local"
                                className="input input-bordered w-full"
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                disabled={submitting}
                            />
                            <input
                                type="text"
                                className="input input-bordered w-full"
                                placeholder="Location (optional)"
                                value={location}
                                onChange={(e) => setLocation(e.target.value)}
                                disabled={submitting}
                            />
                        </>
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
                            disabled={submitting || !title.trim()}
                            title="Save"
                        >
                            {submitting ? "Saving…" : <CheckIcon className="h-4 w-4" />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
