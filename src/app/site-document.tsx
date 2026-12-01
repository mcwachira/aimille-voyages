
import type { Metadata, Viewport } from "next";
import {
    Cormorant_Garamond,
    DM_Sans,
    JetBrains_Mono,
} from "next/font/google";

import "./globals.css";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { getPublicSiteOrigin } from "@/lib/site-origin";

const dmSans = DM_Sans({
    variable: "--font-dm-sans",
    subsets: ["latin"],
    display: "swap",
});

const cormorantGaramond = Cormorant_Garamond({
    variable: "--font-cormorant-garamond",
    subsets: ["latin"],
    display: "swap",
    style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    variable: "--font-mono",
    display: "swap",
});

export const metadata: Metadata = {
    metadataBase: new URL(getPublicSiteOrigin()),
    title: {
        default: "AIMILLE VOYAGES | Bespoke Travel & Concierge in Kenya",
        template: "%s",
    },
    description:
        "Discover Kenya with AIMILLE VOYAGES. Explore bespoke holidays, luxury accommodation, private transfers, curated experiences and personalised concierge services.",
    applicationName: "AIMILLE VOYAGES",
    icons: {
        apple: { url: "/logo-emblem.png", sizes: "180x180", type: "image/png" },
    },
    keywords: [
        "AIMILLE VOYAGES",
        "Kenya travel",
        "bespoke holidays Kenya",
        "Kenya safari holidays",
        "luxury travel Kenya",
        "Kenya accommodation",
        "private transfers Kenya",
        "travel concierge Kenya",
        "Diani Beach holidays",
        "Maasai Mara safaris",
    ],
    openGraph: {
        type: "website",
        locale: "en_KE",
        siteName: "AIMILLE VOYAGES",
        title: "AIMILLE VOYAGES | Bespoke Travel & Concierge in Kenya",
        description:
            "Thoughtfully planned holidays, stays, experiences and concierge services across Kenya.",
    },
    twitter: {
        card: "summary_large_image",
        title: "AIMILLE VOYAGES | Bespoke Travel & Concierge in Kenya",
        description:
            "Discover Kenya through personalised travel, curated experiences and concierge services.",
    },
    robots: {
        index: true,
        follow: true,
    },
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    themeColor: "#17251F",
};

export function SiteDocument({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html
            lang="en"
            suppressHydrationWarning
            className={cn(
                "h-full",
                "antialiased",
                dmSans.variable,
                cormorantGaramond.variable,
                jetbrainsMono.variable,
            )}
        >
        <body className="flex min-h-screen min-h-[100dvh] flex-col font-sans">
        <a
            href="#main-content"
            className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-background focus:px-4 focus:py-3 focus:text-foreground"
        >
            Skip to main content
        </a>
        <ThemeProvider>{children}</ThemeProvider>
        </body>
        </html>
    );
}
