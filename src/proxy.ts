import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/integrations/supabase/types";

function getRequiredEnv(
    name: "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
) {
    const value = process.env[name];

    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
}

export async function proxy(request: NextRequest) {
    const refreshCookies: Parameters<SetAllCookies>[0] = [];
    const privateHeaders = new Headers({
        "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
        Expires: "0",
        Pragma: "no-cache",
    });
    if (request.nextUrl.pathname.startsWith("/auth/")) {
        privateHeaders.set("Referrer-Policy", "no-referrer");
    }

    const supabase = createServerClient<Database>(
        getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
        getRequiredEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
        {
            cookieOptions: { secure: process.env.NODE_ENV === "production" },
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet, headers) {
                    cookiesToSet.forEach(({ name, value }) => {
                        request.cookies.set(name, value);
                    });
                    refreshCookies.push(...cookiesToSet);
                    for (const [name, value] of Object.entries(headers)) {
                        privateHeaders.set(name, value);
                    }
                },
            },
        },
    );

    // Validate and refresh a cookie-backed session when present. Authorization
    // remains the responsibility of protected server routes and RLS.
    await supabase.auth.getClaims();

    const response = NextResponse.next({ request, headers: privateHeaders });
    for (const { name, value, options } of refreshCookies) {
        response.cookies.set(name, value, options);
    }
    return response;
}

export const config = {
    matcher: ["/dashboard/:path*", "/auth/callback/:path*"],
};
