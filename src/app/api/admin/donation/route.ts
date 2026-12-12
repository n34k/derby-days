import { isAdmin } from "@/lib/isAdmin";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../prisma";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";
import { sendPurchaseEmail } from "@/lib/emailService";

export async function POST(req: NextRequest) {
    if (!(await isAdmin())) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const {
        name,
        email,
        note = null,
        amount,
        referredByType, // "TEAM" | "USER"
        referredById, // id of team or user
    } = body ?? {};

    // Basic validation
    const amt = Number(amount);
    if (!name || !email) {
        return NextResponse.json({ error: "Name and email are required" }, { status: 400 });
    }
    if (!Number.isFinite(amt) || amt <= 0) {
        return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }
    if (referredByType !== "TEAM" && referredByType !== "USER") {
        return NextResponse.json({ error: "Invalid referredByType" }, { status: 400 });
    }
    if (!referredById) {
        return NextResponse.json({ error: "referredById is required" }, { status: 400 });
    }

    const year = await getCurrentDerbyYear();

    // TEAM referral credits the team. USER referral credits the user and their current team (if any).
    // Money totals are derived from donation rows, so this is the only write needed.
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
        await prisma.donation.create({
            data: { name, email, note, amount: amt, year, userId, teamId },
        });
    } catch (error) {
        console.error("Creating donation failed:", error);
        return NextResponse.json({ error: "Transaction failed" }, { status: 500 });
    }

    sendPurchaseEmail({ to: email, name, category: "donation", amount: amt });
    return NextResponse.json({ success: true });
}
