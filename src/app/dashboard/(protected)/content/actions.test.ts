import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireAdmin } from "@/lib/auth/require-admin";
import { getDashboardSanityClient } from "@/lib/dashboard/content/sanity-server";
import { revalidatePath } from "next/cache";
import { deleteContent, publishContent, saveContent, unpublishContent } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-admin", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/dashboard/content/sanity-server", () => ({ getDashboardSanityClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

function form(fields: Record<string, string>) {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    return data;
}

function authorizeStaff() {
    vi.mocked(requireAdmin).mockResolvedValue({ user: { id: "admin-id" }, supabase: {} } as never);
}

describe("Sanity content lifecycle actions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authorizeStaff();
    });

    it("publishes a draft through the Sanity publish action", async () => {
        const action = vi.fn().mockResolvedValue({});
        const fetch = vi.fn().mockResolvedValue({ _rev: "rev-1", slug: { current: "serengeti" } });
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, action } as never);

        const result = await publishContent({}, form({ kind: "destinations", id: "drafts.serengeti" }));

        expect(result.success).toContain("published");
        expect(action).toHaveBeenCalledWith({
            actionType: "sanity.action.document.publish",
            draftId: "drafts.serengeti",
            publishedId: "serengeti",
            ifDraftRevisionId: "rev-1",
        });
    });

    it("unpublishes an existing published document and its canonical route is revalidated", async () => {
        const action = vi.fn().mockResolvedValue({});
        const fetch = vi.fn().mockResolvedValue({ slug: { current: "serengeti" } });
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, action } as never);

        const result = await unpublishContent({}, form({ kind: "destinations", id: "serengeti", confirmation: "UNPUBLISH" }));

        expect(result.success).toContain("unpublished");
        expect(action).toHaveBeenCalledWith({
            actionType: "sanity.action.document.unpublish",
            draftId: "drafts.serengeti",
            publishedId: "serengeti",
        });
        const { revalidatePath } = await import("next/cache");
        expect(revalidatePath).toHaveBeenCalledWith("/destinations/serengeti");
    });

    it("revalidates the public package listing and detail path after dashboard publication", async () => {
        const action = vi.fn().mockResolvedValue({});
        const fetch = vi.fn().mockResolvedValue({ slug: { current: "coast-escape" } });
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, action } as never);

        const result = await publishContent({}, form({ kind: "packages", id: "drafts.package-1" }));

        expect(result.success).toContain("published");
        expect(revalidatePath).toHaveBeenCalledWith("/packages");
        expect(revalidatePath).toHaveBeenCalledWith("/packages/coast-escape");
    });

    it("invalidates the old and new destination slugs, sitemap and related page families on publish", async () => {
        const action = vi.fn().mockResolvedValue({});
        const fetch = vi.fn()
            .mockResolvedValueOnce({ slug: { current: "new-destination" } })
            .mockResolvedValueOnce({ slug: { current: "old-destination" } });
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, action } as never);

        expect((await publishContent({}, form({ kind: "destinations", id: "drafts.destination-1" }))).success).toBeDefined();

        expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
        expect(revalidatePath).toHaveBeenCalledWith("/destinations/old-destination");
        expect(revalidatePath).toHaveBeenCalledWith("/destinations/new-destination");
        for (const path of ["/destinations", "/experiences", "/packages", "/guides"]) {
            expect(revalidatePath).toHaveBeenCalledWith(path);
            expect(revalidatePath).toHaveBeenCalledWith(`/(public)${path}/[slug]`, "page");
        }
    });

    it("publishes when the previous slug lookup fails and refreshes all destination details", async () => {
        const action = vi.fn().mockResolvedValue({});
        const fetch = vi.fn()
            .mockResolvedValueOnce({ slug: { current: "new-slug" } })
            .mockRejectedValueOnce(new Error("Previous document unavailable"));
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, action } as never);

        expect((await publishContent({}, form({ kind: "destinations", id: "drafts.destination-1" }))).success).toBeDefined();
        expect(action).toHaveBeenCalledOnce();
        expect(revalidatePath).toHaveBeenCalledWith("/(public)/destinations/[slug]", "page");
        expect(revalidatePath).toHaveBeenCalledWith("/destinations/new-slug");
    });

    it("updates website experience routes when a category is published", async () => {
        const action = vi.fn().mockResolvedValue({});
        const fetch = vi.fn().mockResolvedValueOnce({ slug: { current: "safari" } }).mockResolvedValueOnce(null);
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, action } as never);

        expect((await publishContent({}, form({ kind: "experience-categories", id: "drafts.category-1" }))).success).toBeDefined();

        expect(revalidatePath).toHaveBeenCalledWith("/experiences");
        expect(revalidatePath).toHaveBeenCalledWith("/(public)/experiences/[slug]", "page");
        expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
    });

    it("requires explicit deletion confirmation before invoking Sanity", async () => {
        const result = await deleteContent({}, form({ kind: "destinations", id: "serengeti" }));

        expect(result.error).toContain("Confirm");
        expect(getDashboardSanityClient).not.toHaveBeenCalled();
    });

    it("invalidates dependents and the sitemap when a published experience is deleted", async () => {
        const action = vi.fn().mockResolvedValue({});
        const fetch = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ slug: { current: "old-experience" } });
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, action } as never);

        expect((await deleteContent({}, form({ kind: "experiences", id: "fixture", confirmation: "DELETE" }))).success).toBeDefined();
        expect(action).toHaveBeenCalledWith({
            actionType: "sanity.action.document.delete",
            publishedId: "fixture",
            includeDrafts: [],
        });
        expect(revalidatePath).toHaveBeenCalledWith("/experiences/old-experience");
        expect(revalidatePath).toHaveBeenCalledWith("/(public)/packages/[slug]", "page");
        expect(revalidatePath).toHaveBeenCalledWith("/(public)/guides/[slug]", "page");
        expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
    });

    it("rejects Sanity asset references that do not exist before saving", async () => {
        const create = vi.fn();
        const fetch = vi.fn().mockResolvedValue([]);
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, create } as never);
        const result = await saveContent({}, form({
            kind: "destinations",
            id: "",
            name: "Example destination",
            slug: "example-destination",
            country: "Kenya",
            summary: "A short description",
            imageAssetId: "asset-missing-jpg",
        }));

        expect(result.error).toContain("references and images");
        expect(create).not.toHaveBeenCalled();
    });

    it("preserves hotspot and crop data for unchanged images without applying it to replacement assets", async () => {
        const heroCrop = { _type: "sanity.imageCrop", top: 0.1, bottom: 0.2, left: 0.05, right: 0.15 };
        const heroHotspot = { _type: "sanity.imageHotspot", x: 0.5, y: 0.4, width: 0.7, height: 0.6 };
        const set = vi.fn().mockReturnValue({ commit: vi.fn().mockResolvedValue({}) });
        const fetch = vi.fn()
            .mockResolvedValueOnce(["asset-hero", "asset-gallery-new"])
            .mockResolvedValueOnce({
                image: { _type: "image", asset: { _ref: "asset-hero" }, crop: heroCrop, hotspot: heroHotspot },
                gallery: [{ _type: "image", asset: { _ref: "asset-gallery-old" }, crop: { left: 0.2 }, hotspot: { x: 0.3 } }],
            });
        const patch = vi.fn(() => ({ set }));
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, patch } as never);

        const result = await saveContent({}, form({
            kind: "destinations",
            id: "drafts.destination-1",
            name: "Coastal destination",
            slug: "coastal-destination",
            country: "Kenya",
            summary: "A short description",
            imageAssetId: "asset-hero",
            galleryAssetIds: "asset-gallery-new",
        }));

        expect(result.success).toContain("Draft saved");
        const fields = set.mock.calls[0]?.[0] as Record<string, unknown>;
        expect(fields.image).toMatchObject({ crop: heroCrop, hotspot: heroHotspot });
        expect(fields.gallery).toEqual([{ _type: "image", asset: { _type: "reference", _ref: "asset-gallery-new" } }]);
    });

    it("does not delete a content ID that no longer exists", async () => {
        const action = vi.fn();
        const remove = vi.fn();
        const fetch = vi.fn().mockResolvedValue(null);
        vi.mocked(getDashboardSanityClient).mockReturnValue({ fetch, action, delete: remove } as never);

        const result = await deleteContent({}, form({ kind: "destinations", id: "missing-item", confirmation: "DELETE" }));

        expect(result.error).toContain("no longer exists");
        expect(action).not.toHaveBeenCalled();
        expect(remove).not.toHaveBeenCalled();
    });

    it("does not call Sanity when an authenticated non-admin invokes the action directly", async () => {
        vi.mocked(requireAdmin).mockRejectedValue(new Error("forbidden"));

        const result = await unpublishContent({}, form({ kind: "destinations", id: "serengeti", confirmation: "UNPUBLISH" }));

        expect(result.error).toContain("permission");
        expect(getDashboardSanityClient).not.toHaveBeenCalled();
    });
});
