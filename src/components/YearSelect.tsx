"use client";
import { useRouter } from "next/navigation";

type YearSelectProps = {
    years: string[];
    value: string;
};

// Switches /standings between Derby Days years via the ?year= search param
export default function YearSelect({ years, value }: YearSelectProps) {
    const router = useRouter();
    return (
        <select
            className="select select-md text-center"
            aria-label="Derby Days year"
            value={value}
            onChange={(e) => router.push(`/standings?year=${e.target.value}`)}
        >
            {years.map((y) => (
                <option
                    key={y}
                    value={y}
                >
                    {y}
                </option>
            ))}
        </select>
    );
}
