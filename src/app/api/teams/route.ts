import { prisma } from "../../../../prisma";
import { NextResponse } from "next/server";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";

export async function GET() {
    const year = await getCurrentDerbyYear();
    const teams = await prisma.team.findMany({
        where: { year },
        select: { name: true, id: true },
        orderBy: { name: "asc" },
    });
    return NextResponse.json(teams);
}
