import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Secure Account Link | AIMILLE VOYAGES",
    robots: { index: false, follow: false },
};

export default function AuthCallbackFragmentLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            {children}
            <noscript>
                <p className="p-5 text-center">
                    Enable JavaScript to verify this link, or use{" "}
                    <a href="/dashboard/forgot-password" className="underline">account recovery</a>.
                </p>
            </noscript>
        </>
    );
}
