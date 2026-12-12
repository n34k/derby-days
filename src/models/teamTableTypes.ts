import type { Prisma, Team as PrismaTeam } from "@/generated/prisma";

export type CoachOption = { id: string; name: string };

export type TeamWithCoach = Prisma.TeamGetPayload<{
    include: { headCoach: { select: { id: true; name: true } } };
}> & {
    moneyRaised: number; // derived from donations + ad purchases for the team's year
    points: number; // sum of the team's point awards
};

export type EditedTeam = Partial<
    Pick<
        PrismaTeam,
        | "name"
        | "headCoachId"
        | "derbyDarlingName"
        | "derbyDarlingImageUrl"
        | "derbyDarlingPublicId"
        | "theme"
        | "tshirtsSold"
    >
>;
