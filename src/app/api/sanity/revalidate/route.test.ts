import { NextRequest } from "next/server";
import { parseBody } from "next-sanity/webhook";
import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-sanity/webhook", () => ({ parseBody: vi.fn() }));

function webhookRequest(signed = true, body = "{}", headers: Record<string, string> = {}) {
    return new NextRequest("https://app.example.test/api/sanity/revalidate", {
        method: "POST",
        headers: { ...(signed ? { "sanity-webhook-signature": "fixture" } : {}), ...headers },
        body,
    });
}

describe("Sanity published content webhook", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.stubEnv("SANITY_REVALIDATE_SECRET", "fixture-secret");
    });

    afterEach(() => vi.unstubAllEnvs());

    it("rejects missing or invalid signatures without invalidating", async () => {
        expect((await POST(webhookRequest(false))).status).toBe(401);
        expect(parseBody).not.toHaveBeenCalled();

        vi.mocked(parseBody).mockResolvedValue({ isValidSignature: false, body: {} });
        expect((await POST(webhookRequest())).status).toBe(401);
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("is disabled without a secret", async () => {
        vi.stubEnv("SANITY_REVALIDATE_SECRET", "");
        expect((await POST(webhookRequest())).status).toBe(503);
        expect(parseBody).not.toHaveBeenCalled();
    });

    it("bounds actual body bytes as well as the declared length", async () => {
        expect((await POST(webhookRequest(true, "é".repeat(4097)))).status).toBe(413);
        expect((await POST(webhookRequest(true, "{}", { "content-length": "9000" }))).status).toBe(413);
        expect(parseBody).not.toHaveBeenCalled();
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("preserves the signed body and rejects an empty change", async () => {
        const body = '{ "before": null, "after": null }';
        vi.mocked(parseBody).mockImplementationOnce(async (request) => {
            expect(await request.text()).toBe(body);
            return { isValidSignature: true, body: JSON.parse(body) };
        });
        expect((await POST(webhookRequest(true, body))).status).toBe(400);
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("invalidates old and new URLs, reference consumers and the sitemap", async () => {
        vi.mocked(parseBody).mockResolvedValue({
            isValidSignature: true,
            body: {
                before: { id: "staging-doc", type: "destination", slug: "old-slug" },
                after: { id: "staging-doc", type: "destination", slug: "new-slug" },
            },
        });

        expect((await POST(webhookRequest())).status).toBe(204);
        for (const path of ["/sitemap.xml", "/destinations", "/destinations/old-slug", "/destinations/new-slug", "/experiences", "/packages", "/guides"]) {
            expect(revalidatePath).toHaveBeenCalledWith(path);
        }
        for (const path of ["/destinations", "/experiences", "/packages", "/guides"]) {
            expect(revalidatePath).toHaveBeenCalledWith(`/(public)${path}/[slug]`, "page");
        }
    });

    it("handles a published removal and ignores draft and release changes", async () => {
        vi.mocked(parseBody).mockResolvedValue({
            isValidSignature: true,
            body: {
                before: { id: "staging-doc", type: "experience", slug: "removed-slug" },
                after: null,
            },
        });

        expect((await POST(webhookRequest())).status).toBe(204);
        expect(revalidatePath).toHaveBeenCalledWith("/experiences/removed-slug");

        vi.mocked(revalidatePath).mockClear();
        vi.mocked(parseBody).mockResolvedValue({
            isValidSignature: true,
            body: {
                before: { id: "versions.release.staging-doc", type: "experience" },
                after: { id: "drafts.staging-doc", type: "experience" },
            },
        });
        expect((await POST(webhookRequest())).status).toBe(204);
        expect(revalidatePath).not.toHaveBeenCalled();
    });
});
