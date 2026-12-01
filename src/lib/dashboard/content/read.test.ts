import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireAdmin } from "@/lib/auth/require-admin";
import { client } from "@/sanity/lib/client";
import { getContentAssets, getContentDocument, getContentDocuments, getContentReferences } from "./read";
import { getDashboardSanityClient, hasDashboardSanityWriteAccess } from "./sanity-server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-admin", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/sanity/lib/client", () => ({ client: { fetch: vi.fn() } }));
vi.mock("./sanity-server", () => ({
    getDashboardSanityClient: vi.fn(),
    hasDashboardSanityWriteAccess: vi.fn(),
}));

describe("dashboard Sanity read boundary", () => {
    beforeEach(() => vi.resetAllMocks());

    it("rejects unauthenticated and non-admin users before selecting any data client", async () => {
        for (const reason of ["unauthenticated", "forbidden"]) {
            vi.mocked(requireAdmin).mockRejectedValue(new Error(reason));
            await expect(getContentDocuments("destinations")).rejects.toThrow(reason);
            await expect(getContentDocument("destinations", "drafts.fixture")).rejects.toThrow(reason);
            await expect(getContentAssets()).rejects.toThrow(reason);
            await expect(getContentReferences()).rejects.toThrow(reason);
        }

        expect(getDashboardSanityClient).not.toHaveBeenCalled();
        expect(hasDashboardSanityWriteAccess).not.toHaveBeenCalled();
        expect(client.fetch).not.toHaveBeenCalled();
    });

    it("uses a request-private query for an authorized draft read", async () => {
        vi.mocked(requireAdmin).mockResolvedValue({} as never);
        vi.mocked(hasDashboardSanityWriteAccess).mockReturnValue(true);
        const fetch = vi.fn().mockResolvedValue({ _id: "drafts.fixture" });
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch } as never);

        expect(await getContentDocument("destinations", "fixture")).toEqual({ _id: "drafts.fixture" });
        expect(fetch).toHaveBeenCalledWith(
            expect.stringContaining("order(_id == $draftId desc)"),
            { type: "destination", id: "fixture", draftId: "drafts.fixture" },
            { cache: "no-store" },
        );
    });
});
