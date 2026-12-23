import type { MetadataRoute } from "next";
import { SITE } from "@/shared/seo";

export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
    const languages = { en: SITE, ar: SITE + "/ar" };
    const images = [1, 3].map(n => `${SITE}/images/profile/profile-${n}.jpg`);
    return [SITE, SITE + "/ar"].map(url => ({ url, alternates: { languages }, images }));
}
