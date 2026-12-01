import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";

import NotFound from "./(public)/not-found";
import { SiteDocument } from "./site-document";

export { metadata } from "./(public)/not-found";
export { viewport } from "./site-document";

export default function GlobalNotFound() {
    return (
        <SiteDocument>
            <Navbar />
            <main id="main-content" className="flex-1"><NotFound /></main>
            <Footer />
        </SiteDocument>
    );
}
