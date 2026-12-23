import HomePage from "@/frontend/HomePage";
import { initialContent } from "@/backend/initial";
import { jsonLd, pageMetadata } from "@/shared/seo";

export const dynamic = "force-dynamic";
export const metadata = pageMetadata("ar");

export default async function Page() {
    const data: any = await initialContent();
    return <>
        <HomePage initial={data} startArabic />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd("ar", data.socials || []) }} />
    </>;
}
