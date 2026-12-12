export default function greekLetters(id: string): string {
    const replacements: Record<string, string> = {
        kkg: "ΚΚΓ",
        kat: "ΚΑΘ",
        dg: "ΔΓ",
        sa: "ΣΑ",
        pm: "ΦΜ",
        dz: "ΔΖ",
        sc: "ΣΧ",
    };
    // team ids are "<code>" (legacy) or "<code>-<year>"
    const code = id.split("-")[0];
    return replacements[code] ?? id;
}
