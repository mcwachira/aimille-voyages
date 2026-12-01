import "server-only";

import { revalidatePath } from "next/cache";

import { CONTENT_MODELS, type ManagedContentKind } from "@/lib/dashboard/content/model";

const SANITY_DEPENDENTS = {
    destinations: ["destinations", "experiences", "packages", "guides"],
    experiences: ["experiences", "packages", "guides"],
    "experience-categories": ["experiences"],
    packages: ["packages"],
    articles: ["articles"],
    guides: ["guides"],
} as const satisfies Record<ManagedContentKind, readonly ManagedContentKind[]>;

export function revalidatePublishedContent(kind: ManagedContentKind, publishedSlugs: (string | undefined)[] = []) {
    revalidatePath("/sitemap.xml");
    for (const dependent of SANITY_DEPENDENTS[kind]) {
        const path = CONTENT_MODELS[dependent].publicPath;
        if (!path) continue;
        revalidatePath(path);
        revalidatePath(`/(public)${path}/[slug]`, "page");
    }
    const ownPath = CONTENT_MODELS[kind].publicPath;
    if (ownPath) {
        for (const slug of new Set(publishedSlugs)) {
            if (slug) revalidatePath(`${ownPath}/${encodeURIComponent(slug)}`);
        }
    }
}
