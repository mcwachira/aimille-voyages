import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";

import { SiteDocument } from "../site-document";

export { metadata, viewport } from "../site-document";

export default function StudioLayout({ children }: { children: React.ReactNode }) {
    return (
        <SiteDocument>
            <Navbar />
            <main id="main-content" className="flex-1">{children}</main>
            <Footer />
        </SiteDocument>
    );
}
