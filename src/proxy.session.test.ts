import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { logoutAction } from "@/app/dashboard/login/actions";

import { proxy } from "./proxy";

const headers = vi.hoisted(() => ({ cookies: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: headers.cookies }));
vi.mock("next/navigation", () => ({
    redirect: (destination: string) => { throw new Error(destination); },
}));

const cookie = "sb-auth-auth-token";
const user = { id: "fixture-user", aud: "authenticated" };

function dashboardRequest(expiresIn: number) {
    const exp = Math.floor(Date.now() / 1000) + expiresIn;
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const session = {
        access_token: [encode({ alg: "HS256" }), encode({ exp, sub: user.id }), "Zml4dHVyZQ"].join("."),
        refresh_token: "fixture-refresh",
        expires_at: exp,
        user,
    };
    const value = `base64-${encode(session)}`;
    const request = new NextRequest("https://site.example.test/dashboard");
    request.cookies.set(`${cookie}.0`, value.slice(0, 80));
    request.cookies.set(`${cookie}.1`, value.slice(80));
    return request;
}

describe("proxy with real Supabase SSR session handling", () => {
    beforeEach(() => {
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://auth.example.test");
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "fixture-key");
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it("clears both expired session chunks after definitive refresh rejection", async () => {
        const fetch = vi.fn(async () => Response.json({
            code: "refresh_token_not_found", msg: "Fixture refresh rejected",
        }, { status: 400 }));
        vi.stubGlobal("fetch", fetch);

        const response = await proxy(dashboardRequest(-60));
        expect(response.cookies.get(`${cookie}.0`)).toMatchObject({ maxAge: 0 });
        expect(response.cookies.get(`${cookie}.1`)).toMatchObject({ maxAge: 0 });

        await proxy(new NextRequest("https://site.example.test/dashboard/login"));
        expect(fetch.mock.calls).toHaveLength(1);
    });

    it("preserves a valid session and a still-valid token after failed proactive refresh", async () => {
        const fetch = vi.fn(async (input: string) => input.includes("/user")
            ? Response.json(user)
            : Response.json({ code: "refresh_token_not_found", msg: "Fixture refresh rejected" }, { status: 400 }));
        vi.stubGlobal("fetch", fetch);

        expect((await proxy(dashboardRequest(600))).cookies.getAll()).toEqual([]);
        expect((await proxy(dashboardRequest(30))).cookies.getAll()).toEqual([]);
        expect(fetch.mock.calls.filter(([url]) => url.includes("/token"))).toHaveLength(1);
        expect(fetch.mock.calls.some(([url]) => url.includes("/user"))).toBe(true);
    });

    it("preserves cookies on a retryable authentication service failure", async () => {
        vi.useFakeTimers();
        const fetch = vi.fn(async () => Response.json({ message: "Fixture outage" }, { status: 503 }));
        vi.stubGlobal("fetch", fetch);

        const response = proxy(dashboardRequest(-60));
        await vi.runAllTimersAsync();
        expect((await response).cookies.getAll()).toEqual([]);
        expect(fetch).toHaveBeenCalled();
    });

    it("expires the session chunks on logout before redirecting to login", async () => {
        const request = dashboardRequest(600);
        const set = vi.fn();
        headers.cookies.mockResolvedValue({ getAll: () => request.cookies.getAll(), set });
        const fetch = vi.fn(async () => new Response(null, { status: 204 }));
        vi.stubGlobal("fetch", fetch);

        await expect(logoutAction({ error: "" }, new FormData())).rejects.toThrow("/dashboard/login");
        for (const chunk of [0, 1]) {
            expect(set).toHaveBeenCalledWith(`${cookie}.${chunk}`, "", expect.objectContaining({ maxAge: 0 }));
        }
    });
});
