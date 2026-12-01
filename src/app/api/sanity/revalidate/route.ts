import { NextRequest } from "next/server";
import { parseBody } from "next-sanity/webhook";
import { z } from "zod";

import { CONTENT_MODELS, type ManagedContentKind } from "@/lib/dashboard/content/model";
import { revalidatePublishedContent } from "@/sanity/revalidate-content";

const publishedDocument = z.object({
    id: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_.-]+$/),
    type: z.string(),
    slug: z.string().max(200).nullish(),
});

const publishedChange = z.object({
    before: publishedDocument.nullable(),
    after: publishedDocument.nullable(),
}).refine(({ before, after }) => before !== null || after !== null);

const MAX_BODY_BYTES = 8_192;

async function readBody(request: NextRequest) {
    if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return null;
    const reader = request.body?.getReader();
    if (!reader) return new Uint8Array(0);

    const body = new Uint8Array(MAX_BODY_BYTES);
    let size = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) return body.subarray(0, size);
            if (size + value.byteLength > MAX_BODY_BYTES) {
                void reader.cancel().catch(() => {});
                return null;
            }
            body.set(value, size);
            size += value.byteLength;
        }
    } finally {
        reader.releaseLock();
    }
}

const kindsByType = new Map<string, ManagedContentKind>();
for (const kind of Object.keys(CONTENT_MODELS) as ManagedContentKind[]) {
    kindsByType.set(CONTENT_MODELS[kind].type, kind);
}

export async function POST(request: NextRequest) {
    const secret = process.env.SANITY_REVALIDATE_SECRET?.trim();
    if (!secret) return new Response(null, { status: 503 });
    if (!request.headers.has("sanity-webhook-signature")) {
        return new Response(null, { status: 401 });
    }

    let body: Awaited<ReturnType<typeof readBody>>;
    try {
        body = await readBody(request);
    } catch {
        return new Response(null, { status: 400 });
    }
    if (!body) return new Response(null, { status: 413 });

    const signedRequest = new NextRequest(request.url, {
        method: "POST",
        headers: request.headers,
        body,
    });
    const event = await parseBody<unknown>(signedRequest, secret).catch(() => null);
    if (!event?.isValidSignature) return new Response(null, { status: 401 });

    const change = publishedChange.safeParse(event.body);
    if (!change.success) return new Response(null, { status: 400 });

    const changes = new Map<ManagedContentKind, string[]>();
    for (const document of [change.data.before, change.data.after]) {
        if (!document || /^(drafts|versions)\./.test(document.id)) continue;
        const kind = kindsByType.get(document.type);
        if (!kind) continue;

        const slugs = changes.get(kind) ?? [];
        if (document.slug) slugs.push(document.slug);
        changes.set(kind, slugs);
    }

    for (const [kind, slugs] of changes) revalidatePublishedContent(kind, slugs);

    return new Response(null, { status: 204 });
}
