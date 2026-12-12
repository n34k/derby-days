import { prisma } from "../../../../../prisma";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { headers } from "next/headers";
import { sendAdminPurchaseEmail, sendPurchaseEmail } from "@/lib/emailService";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";
import { $Enums } from "@/generated/prisma";
import { ShirtCart } from "@/app/checkout/shirt/page";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: "2025-06-30.basil",
});

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET!;

export async function POST(req: Request) {
    console.log("IN POST REQ", req);
    const rawBody = await req.text();
    const headersList = await headers();
    const signature = headersList.get("stripe-signature");

    let event: Stripe.Event;

    try {
        event = stripe.webhooks.constructEvent(rawBody, signature!, endpointSecret);
    } catch (err: unknown) {
        console.error(`Webhook error: ${err}`);
        return new NextResponse(`Webhook Error: ${err}`, { status: 400 });
    }

    //Process only successful checkout sessions
    if (event.type === "checkout.session.completed") {
        const session = event.data.object as Stripe.Checkout.Session;

        if (!session.metadata) {
            console.error("Session metadata is missing");
            return new NextResponse("Session metadata is required", {
                status: 400,
            });
        }

        console.log("✅ Webhook received!");
        console.log("session metadata:", session.metadata);
        const amount = session.amount_total! / 100;
        const email = session.customer_email!;
        const name = session.metadata?.name;
        const note = session.metadata?.note || undefined;
        const address = session.metadata?.address || null;
        const size = session.metadata?.size as $Enums.AdSize;
        const referredById = session.metadata?.referredBy || null;
        const teamId = session.metadata?.teamId || null;
        const category = session.metadata.category;
        const shirtItems = session.metadata?.items || null;
        const userData = JSON.parse(session.metadata?.userData) || null;

        try {
            const year = await getCurrentDerbyYear();

            // Work out who gets credit. Money totals are derived from these transactions,
            // so the team/user stored here is what counts toward standings.
            // - referred by a user: credit the user, and their current team if they have one
            // - referred by a team: credit the team, and the logged-in buyer (if any)
            let creditUserId: string | null = null;
            let creditTeamId: string | null = teamId;
            if (referredById) {
                const referrer = await prisma.user.findUnique({
                    where: { id: referredById },
                    select: { id: true, teamId: true },
                });
                if (referrer) {
                    creditUserId = referrer.id;
                    creditTeamId = referrer.teamId ?? teamId;
                }
            } else if (teamId && userData?.id) {
                creditUserId = userData.id;
            }

            if (category === "donation") {
                await prisma.donation.create({
                    data: {
                        email,
                        name,
                        note,
                        amount,
                        year,
                        stripeId: session.id,
                        teamId: creditTeamId,
                        userId: creditUserId,
                    },
                });
            } else if (category === "ad") {
                const ad = await prisma.ad.findFirst({
                    where: { size },
                });

                if (ad) {
                    //2. If quantityAvailable is not null AND > 0, decrement it
                    if (ad.quantityAvailable !== null && ad.quantityAvailable > 0) {
                        await prisma.ad.update({
                            where: { productId: ad.productId },
                            data: {
                                quantityAvailable: {
                                    decrement: 1,
                                },
                            },
                        });
                    }
                }

                await prisma.adPurchase.create({
                    data: {
                        email,
                        name,
                        size,
                        address,
                        amount,
                        year,
                        stripeId: session.id,
                        teamId: creditTeamId,
                        userId: creditUserId,
                    },
                });
            } else if (category === "shirt") {
                // Parse items from metadata (sent as a JSON string)
                let parsedItems: ShirtCart[] = [];
                try {
                    parsedItems = JSON.parse(shirtItems || "[]");
                } catch {
                    console.error("Failed to parse shirt items JSON");
                }

                // Optionally calculate total shirts
                const totalQty = Object.values(parsedItems).reduce((sum, q) => sum + q.qty, 0);

                await prisma.tshirtPurchase.create({
                    data: {
                        email,
                        name,
                        year,
                        teamId,
                        stripeId: session.id,
                        sizeQty: parsedItems,
                    },
                });
                if (teamId) {
                    await prisma.team.update({
                        where: {
                            id: teamId,
                        },
                        data: { tshirtsSold: { increment: totalQty } },
                    });
                }
                // Shirt purchases don't count toward money raised.
            }
            // Money raised (derby, team, user) is derived from donation/ad rows; nothing else to update.
        } catch (err) {
            console.error("Donation processing error:", err);
            return new NextResponse("Failed to process donation", {
                status: 500,
            });
        }
        try {
            console.log("category:", JSON.stringify(category), "len:", category?.length);
            await sendPurchaseEmail({ to: email, name, category, amount });

            let user = undefined;
            if (referredById)
                //get user's name to show in referred by email
                user = await prisma.user.findFirst({ where: { id: referredById }, select: { name: true } });

            await sendAdminPurchaseEmail({ name, category, amount, note, teamId, userName: user?.name });
        } catch (err) {
            console.error("Failed to send purchase email:", err);
            return new NextResponse("Failed to send purchase email", {
                status: 500,
            });
        }
    }

    return NextResponse.json({ received: true });
}
