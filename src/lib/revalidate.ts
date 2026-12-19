import "server-only";
import { revalidatePath } from "next/cache";

/**
 * Every write changes stock, which shows on many pages (stock, products,
 * transactions, stock cards). Purge the whole client cache, including pages
 * Next.js keeps alive for back/forward, so no page shows stale numbers.
 * Call it in a Server Action after a successful write, before redirect().
 */
export function revalidateAppData() {
  revalidatePath("/", "layout");
}
