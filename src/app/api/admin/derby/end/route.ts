import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/isAdmin";

// Final standings are derived from the year's teams/transactions, so ending
// Derby Days only needs to mark the year complete.
export async function POST(req: Request) {
    if (!(await isAdmin())) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { year } = await req.json();

    await prisma.derbyStats.update({
        where: { id: year },
        data: { status: "COMPLETE" },
    });

    revalidatePath("/admin");
    revalidatePath("/standings");
    return NextResponse.json({ success: true });
}
