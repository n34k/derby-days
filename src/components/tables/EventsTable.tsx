"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDownIcon, PencilIcon, PlusIcon, TrashIcon, TrophyIcon } from "@heroicons/react/24/outline";
import EventFormModal, { OwnerOption } from "@/components/modals/EventFormModal";
import EventResultsModal, { EventWithAwards, TeamOption } from "@/components/modals/EventResultsModal";
import { describePoints, EventKindLabels, ordinal, sortAwards } from "@/lib/derbyEvents";
import greekLetters from "@/lib/greekLetters";

type Props = {
    events: EventWithAwards[];
    teams: TeamOption[];
    owners: OwnerOption[];
};

type Modal =
    | { type: "add" }
    | { type: "edit"; event: EventWithAwards }
    | { type: "results"; event: EventWithAwards }
    | { type: "derbies" }
    | null;

function resultsSummary(event: EventWithAwards) {
    if (event.kind === "NONE") return "—";
    if (event.awards.length === 0) return "No results yet";
    return sortAwards(event.awards)
        .map((a) => {
            const place = a.placement != null ? `${ordinal(a.placement)} ` : "";
            const pts = a.points > 0 ? `+${a.points}` : String(a.points);
            return `${place}${greekLetters(a.teamId)} ${pts}`;
        })
        .join(", ");
}

export default function EventsTable({ events, teams, owners }: Props) {
    const router = useRouter();
    const [expanded, setExpanded] = useState(false);
    const [modal, setModal] = useState<Modal>(null);
    const [busy, setBusy] = useState(false);
    const [judgePoints, setJudgePoints] = useState("");
    const [daddyPoints, setDaddyPoints] = useState("");
    const [error, setError] = useState<string | null>(null);

    // Scheduled events first in time order, then the rest in creation order
    const ordered = useMemo(
        () =>
            [...events].sort((a, b) => {
                if (a.startTime && b.startTime) return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
                if (a.startTime) return -1;
                if (b.startTime) return 1;
                return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
            }),
        [events]
    );

    const ownerName = useMemo(() => new Map(owners.map((o) => [o.id, o.name ?? o.email])), [owners]);

    const handleDelete = async (event: EventWithAwards) => {
        const extra = event.awards.length > 0 ? " Its point awards will be removed from the standings." : "";
        if (!confirm(`Delete "${event.title}"?${extra}`)) return;
        setBusy(true);
        try {
            const res = await fetch(`/api/admin/event/${event.id}`, { method: "DELETE" });
            if (!res.ok) setError("Failed to delete event");
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const createDerbies = async (e: React.FormEvent) => {
        e.preventDefault();
        const jp = Number(judgePoints);
        const dp = Number(daddyPoints);
        if (!Number.isInteger(jp) || !Number.isInteger(dp) || judgePoints === "" || daddyPoints === "") {
            setError("Enter whole-number points for judges and the Derby Daddy");
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const res = await fetch("/api/admin/event/derbies", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ judgePoints: jp, daddyPoints: dp }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data?.error || "Failed to create derbies");
            setModal(null);
            router.refresh();
            if (data.created === 0) setError("Every judge and the Derby Daddy already have a derby this year.");
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div>
            {(modal?.type === "add" || modal?.type === "edit") && (
                <EventFormModal
                    event={modal.type === "edit" ? modal.event : undefined}
                    teams={teams}
                    owners={owners}
                    onClose={() => setModal(null)}
                />
            )}
            {modal?.type === "results" && (
                <EventResultsModal
                    event={modal.event}
                    teams={teams}
                    onClose={() => setModal(null)}
                />
            )}
            {modal?.type === "derbies" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <form
                        onSubmit={createDerbies}
                        className="bg-primary p-6 rounded-xl shadow-xl w-full max-w-md flex flex-col gap-3"
                    >
                        <h2 className="text-xl font-bold">Create Judge Derbies</h2>
                        <p className="text-sm opacity-80">
                            Adds a derby for every active judge and the Derby Daddy who doesn&apos;t have one this
                            year. You can change each one&apos;s points afterwards.
                        </p>
                        <label className="flex flex-col gap-1">
                            <span>Points per judge derby</span>
                            <input
                                type="number"
                                step={1}
                                className="input input-bordered w-full"
                                value={judgePoints}
                                onChange={(e) => setJudgePoints(e.target.value)}
                                disabled={busy}
                            />
                        </label>
                        <label className="flex flex-col gap-1">
                            <span>Points for the Derby Daddy&apos;s derby</span>
                            <input
                                type="number"
                                step={1}
                                className="input input-bordered w-full"
                                value={daddyPoints}
                                onChange={(e) => setDaddyPoints(e.target.value)}
                                disabled={busy}
                            />
                        </label>
                        {error && <p className="text-error text-sm">{error}</p>}
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                className="btn"
                                onClick={() => setModal(null)}
                                disabled={busy}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="btn btn-secondary"
                                disabled={busy}
                            >
                                {busy ? "Creating…" : "Create"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pb-2.5">
                <h2 className="text-2xl font-semibold">Events &amp; Points</h2>
                <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    aria-expanded={expanded}
                    className="p-1 rounded hover:bg-base-200 transition"
                    title={expanded ? "Collapse" : "Expand"}
                >
                    <ChevronDownIcon className={`w-7 h-7 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>
                {expanded && (
                    <>
                        <button
                            className="btn btn-circle btn-secondary"
                            onClick={() => setModal({ type: "add" })}
                            disabled={busy}
                            title="Add event or award"
                        >
                            <PlusIcon className="h-4 w-4" />
                        </button>
                        <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                                setError(null);
                                setModal({ type: "derbies" });
                            }}
                            disabled={busy}
                        >
                            Create judge derbies
                        </button>
                    </>
                )}
            </div>

            {expanded && error && !modal && <p className="text-error text-sm pb-2">{error}</p>}

            {expanded && (
                <div className="overflow-x-auto w-full">
                    <table className="w-full border border-base-content text-sm">
                        <thead className="bg-base-200">
                            <tr>
                                <th className="border px-2 py-1">Title</th>
                                <th className="border px-2 py-1">Kind</th>
                                <th className="border px-2 py-1">Schedule</th>
                                <th className="border px-2 py-1">Points</th>
                                <th className="border px-2 py-1">Results</th>
                                <th className="border px-2 py-1 w-[150px]">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {ordered.map((event) => (
                                <tr key={event.id}>
                                    <td className="border px-2 py-1 text-center">
                                        {event.title}
                                        {event.kind === "DERBY" && event.ownerId && (
                                            <div className="text-xs opacity-70">
                                                {ownerName.get(event.ownerId) ?? "Unknown owner"}
                                            </div>
                                        )}
                                    </td>
                                    <td className="border px-2 py-1 text-center">{EventKindLabels[event.kind]}</td>
                                    <td className="border px-2 py-1 text-center">
                                        {event.showOnSchedule && event.startTime ? (
                                            <>
                                                {new Date(event.startTime).toLocaleString()}
                                                {event.location && (
                                                    <div className="text-xs opacity-70">{event.location}</div>
                                                )}
                                            </>
                                        ) : (
                                            "Not shown"
                                        )}
                                    </td>
                                    <td className="border px-2 py-1 text-center">{describePoints(event) ?? "—"}</td>
                                    <td className="border px-2 py-1 text-center">{resultsSummary(event)}</td>
                                    <td className="border px-2 py-1">
                                        <div className="flex justify-center gap-1">
                                            {event.kind !== "NONE" && (
                                                <button
                                                    className="btn btn-secondary btn-circle btn-sm"
                                                    onClick={() => setModal({ type: "results", event })}
                                                    disabled={busy}
                                                    title="Enter results"
                                                >
                                                    <TrophyIcon className="h-4 w-4" />
                                                </button>
                                            )}
                                            <button
                                                className="btn btn-secondary btn-circle btn-sm"
                                                onClick={() => setModal({ type: "edit", event })}
                                                disabled={busy}
                                                title="Edit"
                                            >
                                                <PencilIcon className="h-4 w-4" />
                                            </button>
                                            <button
                                                className="btn btn-error btn-circle btn-sm"
                                                onClick={() => handleDelete(event)}
                                                disabled={busy}
                                                title="Delete"
                                            >
                                                <TrashIcon className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {ordered.length === 0 && (
                                <tr>
                                    <td
                                        className="border px-2 py-4 text-center"
                                        colSpan={6}
                                    >
                                        No events yet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
