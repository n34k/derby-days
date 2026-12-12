import { prisma } from "../../prisma";
import getYear from "./getYear";

/**
 * The year of the most recently created Derby Days (DerbyStats.id).
 * Use this for stamping and filtering year-scoped data instead of the calendar
 * year, so e.g. a January donation before the new derby exists still lands
 * on the latest derby. Falls back to the calendar year if none exist.
 */
export async function getCurrentDerbyYear(): Promise<string> {
    const latest = await prisma.derbyStats.findFirst({
        orderBy: { id: "desc" },
        select: { id: true },
    });
    return latest?.id ?? getYear();
}
