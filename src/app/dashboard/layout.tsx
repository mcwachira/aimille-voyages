import { SiteDocument } from "../site-document";

export { metadata, viewport } from "../site-document";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <SiteDocument>
            <main id="main-content" className="flex-1">{children}</main>
        </SiteDocument>
    );
}
