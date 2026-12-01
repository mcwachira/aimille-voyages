import "client-only";

import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/integrations/supabase/types";

export function createSupabaseBrowserClient() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) throw new Error("Browser authentication is not configured.");

    return createBrowserClient<Database>(url, key, {
        cookieOptions: { secure: process.env.NODE_ENV === "production" },
    });
}
