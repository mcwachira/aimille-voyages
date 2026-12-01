import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "./proxy";

vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));

function simulateClaims(refresh?: (setAll: SetAllCookies) => void) {
    vi.mocked(createServerClient).mockImplementation((_, __, options) => ({
        auth: {
            getClaims: async () => {
                if (options.cookies.setAll) refresh?.(options.cookies.setAll);
            },
        },
    }) as never);
}

describe("Supabase proxy cache boundaries", () => {
    beforeEach(() => {
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.example.test");
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "fixture-public-key");
    });

    afterEach(() => vi.unstubAllEnvs());

    it("scopes session refresh to dashboard and callback routes", () => {
        expect(config.matcher).toEqual(["/dashboard/:path*", "/auth/callback/:path*"]);
    });

    it("preserves SDK refresh headers and all cookie batches", async () => {
        simulateClaims((setAll) => {
            setAll([{ name: "session", value: "synthetic", options: { path: "/", secure: true } }], {
                "Cache-Control": "private, no-store",
                Expires: "0",
                Pragma: "no-cache",
            });
            setAll([{ name: "stale-cookie", value: "", options: { path: "/", maxAge: 0 } }], {});
        });
        const request = new NextRequest("https://app.example.test/dashboard");

        const response = await proxy(request);

        expect(request.cookies.get("session")?.value).toBe("synthetic");
        expect(response.cookies.get("session")).toMatchObject({ value: "synthetic", secure: true });
        expect(response.cookies.get("stale-cookie")).toMatchObject({ value: "", maxAge: 0 });
        expect(response.headers.get("cache-control")).toBe("private, no-store");
        expect(response.headers.get("expires")).toBe("0");
        expect(response.headers.get("pragma")).toBe("no-cache");
    });

    it("makes an anonymous callback non-cacheable without writing cookies", async () => {
        simulateClaims();

        const response = await proxy(new NextRequest("https://app.example.test/auth/callback/fragment"));

        expect(response.headers.get("cache-control")).toContain("no-store");
        expect(response.headers.get("referrer-policy")).toBe("no-referrer");
        expect(response.cookies.getAll()).toEqual([]);
    });
});
