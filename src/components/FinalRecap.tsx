import { prisma } from "../../prisma";
import greekLetters from "@/lib/greekLetters";
import PersonPhoto from "./PersonPhoto";

type Props = {
    year: string;
    teamOrder: string[]; // team ids in final standings order
};

/** Recap for a finished year: each team's head coach and derby darling, then the Derby Daddy and judges. */
export default async function FinalRecap({ year, teamOrder }: Props) {
    const [teams, derby] = await Promise.all([
        prisma.team.findMany({
            where: { year },
            select: {
                id: true,
                name: true,
                theme: true,
                derbyDarlingName: true,
                derbyDarlingImageUrl: true,
                headCoach: { select: { name: true, image: true } },
            },
        }),
        prisma.derbyStats.findUnique({
            where: { id: year },
            select: {
                derbyDaddy: { select: { name: true, image: true } },
                judges: { select: { id: true, name: true, image: true }, orderBy: { name: "asc" } },
            },
        }),
    ]);

    const rank = new Map(teamOrder.map((id, i) => [id, i]));
    const orderedTeams = [...teams].sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
    const hasJudges = !!derby?.derbyDaddy || (derby?.judges.length ?? 0) > 0;

    return (
        <>
            {orderedTeams.length > 0 && (
                <section className="flex flex-col items-center gap-8 w-[90vw]">
                    <h2 className="text-4xl md:text-6xl font-bold text-secondary">TEAMS</h2>
                    <ul className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {orderedTeams.map((team, i) => (
                            <li
                                key={team.id}
                                className="bg-primary rounded-lg border border-base-content/20 p-5 flex flex-col items-center gap-4"
                            >
                                <div className="text-center">
                                    <h3 className="text-4xl font-bold">
                                        {i + 1}. {greekLetters(team.id)}
                                    </h3>
                                    <p className="text-base-content/80">{team.name}</p>
                                    {team.theme && <p className="text-info-content">Theme: {team.theme}</p>}
                                </div>
                                <div className="flex flex-wrap justify-center gap-6">
                                    <PersonPhoto
                                        label="Head Coach"
                                        name={team.headCoach?.name}
                                        image={team.headCoach?.image}
                                        size="sm"
                                    />
                                    <PersonPhoto
                                        label="Derby Darling"
                                        name={team.derbyDarlingName}
                                        image={team.derbyDarlingImageUrl}
                                        size="sm"
                                    />
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {hasJudges && (
                <section className="flex flex-col items-center gap-8 w-[90vw]">
                    <h2 className="text-4xl md:text-6xl font-bold text-secondary">JUDGES</h2>
                    {derby?.derbyDaddy && (
                        <div className="bg-primary rounded-lg border border-base-content/20 p-6 flex flex-col items-center">
                            <PersonPhoto
                                label="Derby Daddy"
                                name={derby.derbyDaddy.name}
                                image={derby.derbyDaddy.image}
                                size="lg"
                            />
                        </div>
                    )}
                    {derby && derby.judges.length > 0 && (
                        <ul className="w-full grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
                            {derby.judges.map((judge) => (
                                <li key={judge.id}>
                                    <PersonPhoto
                                        name={judge.name}
                                        image={judge.image}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}
        </>
    );
}
