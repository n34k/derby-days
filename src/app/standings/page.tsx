import LeaderBoard from "@/components/LeaderBoard";
import React from "react";
import { ChartBarIcon } from "@heroicons/react/24/solid";
import { prisma } from "../../../prisma";
import { getEventStandings, getTeamStandings, getTotalRaised } from "@/lib/derbyStats";
import EventResultsList from "@/components/EventResultsList";
import { formatUSD } from "@/lib/formatUSD";
import YearSelect from "@/components/YearSelect";
import FinalRecap from "@/components/FinalRecap";

type StandingsPageProps = {
    searchParams: Promise<{ year?: string }>;
};

const StandingsPage = async ({ searchParams }: StandingsPageProps) => {
    const derbies = await prisma.derbyStats.findMany({
        select: { id: true, status: true },
        orderBy: { id: "desc" },
    });
    const years = derbies.map((d) => d.id);
    const currentYear = years[0];

    const { year: requestedYear } = await searchParams;
    const year = requestedYear && years.includes(requestedYear) ? requestedYear : currentYear;

    if (!year) {
        return (
            <main className="flex flex-col py-15 items-center">
                <h1 className="text-4xl md:text-7xl font-bold">Standings coming soon</h1>
            </main>
        );
    }

    const isCurrent = year === currentYear;
    const isComplete = derbies.find((d) => d.id === year)?.status === "COMPLETE";

    const [standings, totalRaised, events] = await Promise.all([
        getTeamStandings(year),
        getTotalRaised(year),
        getEventStandings(year),
    ]);

    // Derbies get their own section; everything else is an event result
    const judgeDerbies = events.filter((e) => e.kind === "DERBY");
    const scoredEvents = events.filter((e) => e.kind !== "DERBY");

    const heading = isComplete ? `${year} Final Standings` : isCurrent ? "Live Standings" : `${year} Standings`;

    return (
        <main className="flex flex-col py-15 items-center">
            <div className="flex flex-col gap-15 items-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="flex items-center gap-3">
                        <h1 className="text-4xl md:text-7xl font-bold">{heading}</h1>
                        <ChartBarIcon className="w-10 h-10 md:h-20 md:w-20" />
                    </div>
                    {years.length > 1 && (
                        <YearSelect
                            years={years}
                            value={year}
                        />
                    )}
                    <p className="text-xl md:text-2xl">
                        Total raised: <span className="font-bold text-success">{formatUSD(totalRaised)}</span>
                    </p>
                </div>
                <div className="flex flex-col gap-30 items-center">
                    <LeaderBoard
                        metric="points"
                        data={standings}
                    />
                    <LeaderBoard
                        metric="moneyRaised"
                        data={standings}
                        showWeekFilter={isCurrent && !isComplete}
                    />
                    <LeaderBoard
                        metric="tshirtsSold"
                        data={standings}
                    />
                </div>
                {scoredEvents.length > 0 && (
                    <section className="flex flex-col items-center gap-8 w-[90vw]">
                        <h2 className="text-4xl md:text-6xl font-bold text-secondary">EVENT RESULTS</h2>
                        <ul className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {scoredEvents.map((event) => (
                                <li
                                    key={event.id}
                                    className="bg-primary rounded-lg border border-base-content/20 p-4 flex flex-col gap-3"
                                >
                                    <h3 className="text-2xl font-bold text-center">{event.title}</h3>
                                    <EventResultsList awards={event.awards} />
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
                {judgeDerbies.length > 0 && (
                    <section className="flex flex-col items-center gap-8 w-[90vw]">
                        <h2 className="text-4xl md:text-6xl font-bold text-secondary">DERBIES</h2>
                        <ul className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {judgeDerbies.map((derby) => (
                                <li
                                    key={derby.id}
                                    className="bg-primary rounded-lg border border-base-content/20 p-4 flex flex-col gap-3"
                                >
                                    <div className="text-center">
                                        <h3 className="text-2xl font-bold">{derby.title}</h3>
                                        {derby.description && (
                                            <p className="text-base-content/80 whitespace-pre-line">
                                                {derby.description}
                                            </p>
                                        )}
                                    </div>
                                    {derby.awards.length > 0 ? (
                                        <EventResultsList awards={derby.awards} />
                                    ) : (
                                        <div className="flex-1 flex flex-col items-center justify-center gap-1 text-center">
                                            <span className="text-4xl font-bold text-base-content/70">
                                                Up for grabs
                                            </span>
                                            <span className="text-2xl font-semibold text-base-content/70">
                                                {derby.derbyPoints ?? 0} pts
                                            </span>
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
                {isComplete && (
                    <FinalRecap
                        year={year}
                        teamOrder={standings.map((t) => t.id)}
                    />
                )}
            </div>
        </main>
    );
};

export default StandingsPage;
