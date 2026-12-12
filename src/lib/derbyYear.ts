import type { Prisma } from "@/generated/prisma";

/**
 * Saves who the judges and Derby Daddy are right now as that year's, so a finished
 * year's standings keep showing them after roles change for the next year.
 */
export async function snapshotJudges(tx: Prisma.TransactionClient, year: string) {
    const [judges, derbyDaddy] = await Promise.all([
        tx.user.findMany({ where: { globalRole: "JUDGE", active: true }, select: { id: true } }),
        tx.user.findFirst({ where: { globalRole: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true } }),
    ]);

    await tx.derbyStats.update({
        where: { id: year },
        data: {
            judges: { set: judges },
            derbyDaddyId: derbyDaddy?.id ?? null,
        },
    });
}
