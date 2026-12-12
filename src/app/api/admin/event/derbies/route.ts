import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../../prisma";
import { isAdmin } from "@/lib/isAdmin";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";
import { revalidateEventPages } from "../revalidate";

const BodySchema = z.object({
    judgePoints: z.number().int(),
    daddyPoints: z.number().int(),
});

// Creates a DERBY event for every active judge and the Derby Daddy (the admin)
// who does not have one yet this year.
export async function POST(req: NextRequest) {
    if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: "judgePoints and daddyPoints must be whole numbers" }, { status: 400 });
    }
    const { judgePoints, daddyPoints } = parsed.data;

    const year = await getCurrentDerbyYear();
    const [owners, existing] = await Promise.all([
        prisma.user.findMany({
            where: { active: true, globalRole: { in: ["JUDGE", "ADMIN"] } },
            select: { id: true, name: true, email: true, globalRole: true },
        }),
        prisma.derbyEvent.findMany({
            where: { year, kind: "DERBY", ownerId: { not: null } },
            select: { ownerId: true },
        }),
    ]);
    const hasDerby = new Set(existing.map((e) => e.ownerId));

    const toCreate = owners
        .filter((o) => !hasDerby.has(o.id))
        .map((o) => {
            const isDaddy = o.globalRole === "ADMIN";
            const name = o.name ?? o.email;
            return {
                year,
                kind: "DERBY" as const,
                title: isDaddy ? `Derby Daddy's Derby (${name})` : `${name}'s Derby`,
                derbyPoints: isDaddy ? daddyPoints : judgePoints,
                ownerId: o.id,
            };
        });

    if (toCreate.length > 0) await prisma.derbyEvent.createMany({ data: toCreate });

    revalidateEventPages();
    return NextResponse.json({ created: toCreate.length });
}
