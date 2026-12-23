import type { MetadataRoute } from "next";
import { SITE } from "@/shared/seo";

export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
    // Uploaded pictures stay crawlable; the rest of the API and the admin area do not.
    return { rules: { userAgent: "*", allow: ["/", "/api/v1/public/files/"], disallow: ["/admin/", "/api/"] }, sitemap: SITE + "/sitemap.xml" };
}
