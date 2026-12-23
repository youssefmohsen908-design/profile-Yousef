export const SITE = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const NAMES = ["يوسف محسن", "المهندس يوسف محسن", "كابتن يوسف محسن", "يوسف محسن يحي", "youssefmohsen", "Youssef Mohsen", "Youssef Mohsen Yahia", "Youssef Mohsen Yehia"];
export const PAGES = {
    en: {
        path: "/", locale: "en_US",
        title: "Youssef Mohsen (يوسف محسن) | Software & AI Engineer",
        description: "Official website of Youssef Mohsen Yahia (youssefmohsen), an Egyptian software and AI engineer. Projects, services, experience, media and contact.",
    },
    ar: {
        path: "/ar", locale: "ar_EG",
        title: "المهندس يوسف محسن | مهندس برمجيات وذكاء اصطناعي",
        description: "الموقع الرسمي للمهندس يوسف محسن يحي (كابتن يوسف محسن سابقاً)، مهندس برمجيات وذكاء اصطناعي مصري. المشاريع والخدمات والخبرات والإعلام والتواصل.",
    },
};
export function pageMetadata(lang: keyof typeof PAGES) {
    const p = PAGES[lang];
    return {
        title: p.title, description: p.description, keywords: NAMES,
        authors: [{ name: "Youssef Mohsen Yahia", url: SITE }],
        alternates: { canonical: p.path, languages: { en: "/", ar: "/ar", "x-default": "/" } },
        openGraph: { title: p.title, description: p.description, type: "profile" as const, locale: p.locale, url: p.path, siteName: "Youssef Mohsen | يوسف محسن", images: ["/images/profile/profile-1.jpg"] },
        twitter: { card: "summary_large_image" as const, title: p.title, description: p.description, images: ["/images/profile/profile-1.jpg"] },
        robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" as const } },
    };
}
export function jsonLd(lang: keyof typeof PAGES, socials: { url?: string }[]) {
    const p = PAGES[lang], person = SITE + "/#person";
    return JSON.stringify({
        "@context": "https://schema.org", "@graph": [
            { "@type": "WebSite", "@id": SITE + "/#website", url: SITE, name: "Youssef Mohsen", alternateName: NAMES, publisher: { "@id": person } },
            { "@type": "ProfilePage", url: SITE + (p.path === "/" ? "" : p.path), name: p.title, inLanguage: lang, mainEntity: { "@id": person } },
            { "@type": "Person", "@id": person, name: "Youssef Mohsen", givenName: "Youssef", familyName: "Mohsen", alternateName: NAMES, url: SITE,
                image: SITE + "/images/profile/profile-1.jpg", jobTitle: "Software and AI Engineer", nationality: { "@type": "Country", name: "Egypt" },
                description: p.description, sameAs: socials.map(s => s.url).filter(u => /^https:\/\//.test(u || "")) },
        ],
    }).replace(/</g, "\\u003c");
}
