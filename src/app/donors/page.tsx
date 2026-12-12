import AdDisplay from "@/components/section/AdDisplay";
import RecentDonations from "@/components/section/RecentDonations";
import React from "react";
import { prisma } from "../../../prisma";
import { getCurrentDerbyYear } from "@/lib/getCurrentYear";

const DonorsPage = async () => {
    const year = await getCurrentDerbyYear();

    const ads = await prisma.adPurchase.findMany({
        where: { adUrl: { not: null }, year },
        orderBy: { createdAt: "desc" },
    });

    const donationsByAmount = await prisma.donation.findMany({
        where: { year },
        orderBy: { amount: "desc" },
    });

    const donationsByLatest = await prisma.donation.findMany({
        where: { year },
        orderBy: { createdAt: "desc" },
    });

    const donationsByEarliest = await prisma.donation.findMany({
        where: { year },
        orderBy: { createdAt: "asc" },
    });

    const donations = {
        amount: donationsByAmount,
        earliest: donationsByEarliest,
        latest: donationsByLatest,
    };

    return (
        <main className="flex flex-col min-h-screen gap-15 py-5 items-center">
            <AdDisplay ads={ads} />
            <RecentDonations donations={donations} />
        </main>
    );
};
export default DonorsPage;
