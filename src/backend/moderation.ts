// Rejects insults in Arabic, English and Franco-Arabic. Whole words only, to avoid false hits.
const AR = "كس(?:م|ام)(?:ك|كم)?|كس ?(?:امك|اختك|ام|اخت)|كسك|متناك[هة]?|منيوك[هة]?|(?:ه|ا|ب|ت|ي)نيك(?:ك|كم|ها)?|نيك|شرموط[هة]?|شراميط|قحب[هة]|(?:م)?عرص|خول|زب|زبي|زبك|طيز(?:ك|ي)?|لبو[هة]|ديوث|احا|ابن (?:ال)?(?:كلب|وسخ[هة]|حرام)";
const EN = "f+u+c+k[a-z]*|motherf[a-z]+|shit(?:ty)?|bitch(?:es)?|asshole|dick(?:head)?|pussy|cunt|bastard|whore|slut|ko?s ?om+[ae]?k|kos ?o?[mk]htak|sharmo+ta|metn[ae]+k[ae]?|a7a|5awal";
const W = "[\\p{L}\\p{N}_]";
const PATTERN = new RegExp(`(?<!${W})(?:(?:و|يا|ال|يابن ال|ياابن ال)? ?(?:${AR})|${EN})(?!${W})`, "u");
export function hasProfanity(input: string): boolean {
    const text = input.toLowerCase()
        .replace(/[\u064B-\u065F\u0640\u200C-\u200F]/g, "")
        .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي")
        .replace(/([\u0621-\u064A])\1+/g, "$1")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .replace(/(?<![\p{L}\p{N}])(?:[\p{L}\p{N}] )+[\p{L}\p{N}](?![\p{L}\p{N}])/gu, m => m.replace(/ /g, ""));
    return PATTERN.test(text);
}
