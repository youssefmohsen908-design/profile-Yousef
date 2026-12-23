import type { Metadata } from "next";
import { headers } from "next/headers";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "@/frontend/styles/globals.css";
import { SITE } from "@/shared/seo";
const font = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "600", "700"], variable: "--font" });
export async function generateMetadata(): Promise<Metadata> {
    const google = process.env.GOOGLE_SITE_VERIFICATION;
    return { metadataBase: new URL(SITE), title: "Youssef Mohsen | يوسف محسن", ...(google ? { verification: { google } } : {}) };
}
export default async function RootLayout({ children }: { children: React.ReactNode }) {
    const ar = (await headers()).get("x-lang") === "ar";
    return <html lang={ar ? "ar" : "en"} dir={ar ? "rtl" : "ltr"} className={font.variable}><body>{children}</body></html>;
}
