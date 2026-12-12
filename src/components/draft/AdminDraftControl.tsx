import React from "react";
import DraftOrderEdit from "./DraftOrderEdit";
import { prisma } from "../../../prisma";
import CreateDraftButton from "./CreateDraftButton";
import DraftDeleteButton from "./DraftDeleteButton";
import DraftStartButton from "./DraftStartButton";
import getYear from "@/lib/getYear";
import AdminAnnouncePick from "./AdminAnnouncePick";
import { DraftStatus } from "@/generated/prisma";

const AdminDraftControl = async () => {
    const year = getYear();
    const draftCreatedThisYear = await prisma.draft.findUnique({
        //admin can only create draft once per year
        where: { id: year },
    });

    const derbyCreatedThisYear = await prisma.derbyStats.findUnique({
        where: { id: year },
    });

    const teams = await prisma.team.findMany({ where: { year } });

    let allTeamsHaveHeadCoachAndDd = true;

    for (const team of teams) {
        if (!team.headCoachId || !team.derbyDarlingName) {
            allTeamsHaveHeadCoachAndDd = false;
            break;
        }
    }

    let draftStatus = null;

    if (draftCreatedThisYear) {
        draftStatus = draftCreatedThisYear.status;
    }

    const draftActive = draftStatus === DraftStatus.ONGOING || draftStatus === DraftStatus.PAUSED;

    return (
        draftStatus !== "COMPLETE" &&
        derbyCreatedThisYear && (
            <div className="flex justify-center items-center bg-primary border rounded-2xl p-5 w-[90vw]">
                {!draftCreatedThisYear && <CreateDraftButton ddAndCoach={allTeamsHaveHeadCoachAndDd} />}
                {draftCreatedThisYear && draftStatus === "NOT_STARTED" ? (
                    <div className="flex flex-col items-center gap-5">
                        <h1 className="font-bold text-4xl">Pre Draft Controls</h1>
                        <DraftOrderEdit draft={draftCreatedThisYear} />
                        <DraftStartButton />
                        <DraftDeleteButton />
                    </div>
                ) : (
                    <></>
                )}
                {draftCreatedThisYear && draftActive ? <AdminAnnouncePick draftId={draftCreatedThisYear.id} /> : <></>}
            </div>
        )
    );
};

export default AdminDraftControl;
