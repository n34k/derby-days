import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/isAdmin";
import { snapshotJudges } from "@/lib/derbyYear";

// Final standings are derived from the year's teams/transactions, so ending
// Derby Days marks the year complete and saves who judged it.
export async function POST(req: Request) {
    if (!(await isAdmin())) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { year } = await req.json();

    await prisma.$transaction(async (tx) => {
        await tx.derbyStats.update({
            where: { id: year },
            data: { status: "COMPLETE" },
        });
        await snapshotJudges(tx, year);
    });

    revalidatePath("/admin");
    revalidatePath("/standings");
    return NextResponse.json({ success: true });
}
