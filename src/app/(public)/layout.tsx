import Script from "next/script";

import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { PublicSiteChrome } from "@/components/site/PublicSiteChrome";
import { GA_ID } from "@/lib/analytics";

import { SiteDocument } from "../site-document";

export { metadata, viewport } from "../site-document";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
    return (
        <SiteDocument>
            <PublicSiteChrome header={<Navbar />} footer={<Footer />} analytics={<PublicAnalytics />}>
                {children}
            </PublicSiteChrome>
        </SiteDocument>
    );
}

function PublicAnalytics() {
    if (!GA_ID) return null;

    return (
        <>
            <Script
                src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`}
                strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
                {`
                    window.dataLayer = window.dataLayer || [];
                    function gtag(){window.dataLayer.push(arguments);}
                    gtag('js', new Date());
                    gtag('config', ${JSON.stringify(GA_ID).replace(/</g, "\\u003c")});
                `}
            </Script>
        </>
    );
}
