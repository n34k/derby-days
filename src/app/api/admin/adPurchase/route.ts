import { isAdmin } from "@/lib/isAdmin";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../prisma";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";
import { sendPurchaseEmail } from "@/lib/emailService";

export async function POST(req: NextRequest) {
    if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    let body;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const { name, email, size, address, referredByType, referredById } = body;

    const ads = await prisma.ad.findMany();
    const priceCents = ads.find((ad) => ad.size == size)?.price;
    const amount = priceCents ? priceCents / 100 : 0;

    if (!amount) {
        return NextResponse.json({ error: "Invalid ad size" }, { status: 400 });
    }

    const year = await getCurrentDerbyYear();

    // TEAM referral credits the team. USER referral credits the user and their current team (if any).
    // Money totals are derived from ad purchase rows, so this is the only write needed.
    let userId: string | null = null;
    let teamId: string | null = null;
    if (referredByType === "TEAM") {
        teamId = referredById;
    } else {
        const user = await prisma.user.findUnique({
            where: { id: referredById },
            select: { teamId: true },
        });
        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }
        userId = referredById;
        teamId = user.teamId;
    }

    try {
        await prisma.adPurchase.create({
            data: { name, email, size, address, amount, year, userId, teamId },
        });
    } catch (error) {
        console.error("Creating ad purchase failed:", error);
        return NextResponse.json({ error: "Transaction failed" }, { status: 500 });
    }

    sendPurchaseEmail({ to: email, name, category: "ad", amount });
    return NextResponse.json({ success: true });
}
