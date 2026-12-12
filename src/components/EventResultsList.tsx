import { ordinal, sortAwards } from "@/lib/derbyEvents";
import greekLetters from "@/lib/greekLetters";

type Award = { id: string; teamId: string; placement: number | null; points: number; note: string | null };

/** A ranked list of one event's point awards. */
export default function EventResultsList({ awards }: { awards: Award[] }) {
    if (awards.length === 0) return <p className="text-base-content/70 text-center">Results coming soon.</p>;

    // One team (most awards): show it big and centered in the card
    if (awards.length === 1) {
        const a = awards[0];
        return (
            <div className="flex-1 flex flex-col items-center justify-center gap-1 text-center">
                <span className="text-6xl font-bold">{greekLetters(a.teamId)}</span>
                <span className={`text-4xl font-semibold ${a.points < 0 ? "text-error" : "text-success"}`}>
                    {a.points > 0 ? `+${a.points}` : a.points}
                </span>
                {a.note && <span className="text-base text-base-content/70">{a.note}</span>}
            </div>
        );
    }

    return (
        <ol className="flex flex-col gap-1">
            {sortAwards(awards).map((a) => (
                <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 text-lg"
                >
                    <span className="w-12 text-left text-base-content/80">
                        {a.placement != null ? ordinal(a.placement) : ""}
                    </span>
                    <span className="flex-1 text-center font-semibold">
                        {greekLetters(a.teamId)}
                        {a.note && <span className="block text-sm font-normal text-base-content/70">{a.note}</span>}
                    </span>
                    <span className={`w-16 text-right ${a.points < 0 ? "text-error" : "text-success"}`}>
                        {a.points > 0 ? `+${a.points}` : a.points}
                    </span>
                </li>
            ))}
        </ol>
    );
}
