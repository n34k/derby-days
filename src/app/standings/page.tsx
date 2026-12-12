import LeaderBoard from "@/components/LeaderBoard";
import React from "react";
import { ChartBarIcon } from "@heroicons/react/24/solid";
import { prisma } from "../../../prisma";
import { getTeamStandings, getTotalRaised } from "@/lib/derbyStats";
import { formatUSD } from "@/lib/formatUSD";
import YearSelect from "@/components/YearSelect";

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

    const [standings, totalRaised] = await Promise.all([getTeamStandings(year), getTotalRaised(year)]);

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
            </div>
        </main>
    );
};

export default StandingsPage;
