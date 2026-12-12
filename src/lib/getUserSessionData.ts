// src/lib/getUserSessionData.ts
import { auth } from "../../auth";
import { prisma } from "../../prisma";

export async function getUserSessionData() {
    const session = await auth();
    if (!session) return null;
    const userId = session.user?.id;
    if (!userId) return null;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    // Inactive users keep their data but are treated as signed out
    if (!user || !user.active) return null;
    return user;
}
