This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### Optional Sanity publishing webhook

Dashboard publishing marks public pages and the sitemap for revalidation directly.
To refresh the same caches after external Studio changes, configure a GROQ-powered
webhook in **Sanity project settings → API → Webhooks** with these settings:

- Dataset: the dataset configured in `NEXT_PUBLIC_SANITY_DATASET` for the target environment.
- URL and method: `POST https://<site-host>/api/sanity/revalidate`.
- Triggers: Create, Update and Delete. Leave draft and release-version triggers off.
- API version: `v2025-02-19` or later where configurable.
- Secret: the same randomly generated value as the server-only
  `SANITY_REVALIDATE_SECRET`. No custom authentication header is required.

Filter:

```groq
coalesce(after()._type, before()._type) in [
  "destination", "experience", "experienceCategory", "travelPackage", "article", "guide"
]
```

Projection:

```groq
{
  "before": select(defined(before()._id) => before(){"id": _id, "type": _type, "slug": slug.current}, null),
  "after": select(defined(after()._id) => after(){"id": _id, "type": _type, "slug": slug.current}, null)
}
```

The endpoint verifies the Sanity signature and accepts up to 8 KiB. A missing
secret disables this endpoint alone. Before activation, verify signed create,
rename and delete deliveries against an isolated dataset. Then check the old and
new URLs, related page listings and sitemap on their next visit.
[Sanity webhook reference](https://www.sanity.io/docs/content-lake/webhooks)

### Dependency security notes

The workspace overrides keep `cross-spawn` within its parent ranges.
`adm-zip` exceeds Sanity runtime CLI's declared range, and the Vercel framework
detector pins an older `js-yaml` version. Basic archive and YAML compatibility
checks cover the installed override versions. Blueprint packaging and hosted
Studio editing remain staging checks.

The remaining moderate advisories affect Sanity CLI's transitive `uuid` buffer
handling and the `minimatch` glob matcher used by Sanity CLI, shadcn and lint
tooling. The public request paths do not directly call these affected operations.
Review upstream releases before changing the scoped overrides.
[UUID advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq)
[Minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249)
