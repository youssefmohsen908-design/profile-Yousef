// Page content rendered on the server, so search engines receive the full text.
import { content } from "./api";
import seed from "./seed.json";

export async function initialContent() {
    try {
        return await content();
    }
    catch (e) {
        console.error(JSON.stringify({ event: "initial_content_failed", error: (e as Error).message }));
        let id = 0;
        const sections = Object.fromEntries(Object.entries(seed.sections).map(([k, items]) => [k, (items as object[]).map(item => ({ ...item, id: ++id }))]));
        return { profile: seed.profile, ...sections };
    }
}
