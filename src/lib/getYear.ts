export default function getYear() {
    // Dev-only: set NEXT_PUBLIC_YEAR_OVERRIDE=2027 in .env to test the new-year flow.
    // NEXT_PUBLIC_ so it also applies in client components. Ignored in production.
    const override = process.env.NEXT_PUBLIC_YEAR_OVERRIDE;
    if (override && process.env.NODE_ENV !== "production") return override;

    return new Date().getFullYear().toString();
}
