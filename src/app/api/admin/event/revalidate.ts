import { revalidatePath } from "next/cache";

/** Pages that show events or points. */
export function revalidateEventPages() {
    for (const path of ["/admin", "/schedule", "/standings", "/judges"]) revalidatePath(path);
}
