import React from "react";

import UpdateUserForm from "@/components/section/UpdateUserForm";
import UserStats from "@/components/UserStats";
import SignOutButton from "@/components/SignOutButton";
import { getUserSessionData } from "@/lib/getUserSessionData";
import BrotherStats from "@/components/BrotherStandings";
import { redirect } from "next/navigation";
import { prisma } from "../../../prisma";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";
import { getUserRaised } from "@/lib/derbyStats";

async function AccountPage() {
    const userData = await getUserSessionData();
    if (!userData) {
        redirect("/");
    }

    const year = await getCurrentDerbyYear();
    const [users, raised] = await Promise.all([
        prisma.user.findMany({
            where: { active: true },
            select: { id: true, name: true, teamId: true, image: true },
        }),
        getUserRaised(year),
    ]);
    const userStats = users
        .map((u) => ({ ...u, moneyRaised: raised.get(u.id) ?? 0 }))
        .sort((a, b) => b.moneyRaised - a.moneyRaised);

    return (
        <div className="flex flex-col gap-10 items-center justify-evenly md:flex-row md:px-15 md:pt-15 p-5">
            <div className="flex flex-col items-center gap-2.5">
                <UpdateUserForm
                    initialImage={userData.image || ""}
                    initialName={userData.name}
                    initialWalkoutSong={userData.walkoutSong ?? ""}
                    initialPublicId={userData.imagePublicId}
                    userId={userData.id}
                />
                <SignOutButton />
            </div>
            <UserStats user={userData} />
            <BrotherStats userStats={userStats} />
        </div>
    );
}

export default AccountPage;
