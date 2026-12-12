import React from "react";
import { prisma } from "../../../prisma";
import greekLetters from "@/lib/greekLetters";
import Link from "next/link";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";

const TeamsOverviewPage = async () => {
    const year = await getCurrentDerbyYear();
    const teams = await prisma.team.findMany({ where: { year } });

    return (
        <main className="flex flex-col md:flex-row h-dvh w-dvw overflow-hidden">
            {teams ? (
                teams.map((team) => (
                    <Link
                        href={`/teams/${team.id}`}
                        key={team.id}
                        className="relative flex-1 h-full flex items-center justify-center bg-center bg-cover"
                        style={{
                            backgroundImage: `url(images/${team.id}.avif)`,
                        }}
                    >
                        {/* Overlay */}
                        <div className="absolute inset-0 bg-black/40" />

                        {/* Content above overlay */}
                        <span className="relative text-6xl font-bold text-white drop-shadow-lg">
                            {greekLetters(team.id)}
                        </span>
                    </Link>
                ))
            ) : (
                <div className="flex flex-1 items-center justify-center">
                    <p className="text-2xl">TEAMS COMING SOON</p>
                </div>
            )}
        </main>
    );
};

export default TeamsOverviewPage;
