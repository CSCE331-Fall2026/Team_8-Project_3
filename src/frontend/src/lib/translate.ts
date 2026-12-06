import { API_URL } from "./api";

// The backend accepts at most 1,000 texts per request
const CHUNK_SIZE = 500;

// Placeholders ({{name}}) and the tags <Trans> uses (<strong>) must come back unchanged
const TOKEN = /(\{\{[^}]+\}\}|<\/?[a-zA-Z0-9]+>)/g;

export class TranslationError extends Error {
    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

const escapeHtml = (text: string) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// &amp; is decoded last so "&amp;lt;" becomes "&lt;", not "<"
const decodeHtml = (text: string) =>
    text
        .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
        .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&");

// The service is called in HTML mode, where <span translate="no"> is left untranslated
function toHtml(text: string) {
    return text
        .split(TOKEN)
        .map((part, index) => {
            // split() with a capture group puts the matched tokens at odd indexes
            if (index % 2 === 0) return escapeHtml(part);
            return part.startsWith("{{") ? `<span translate="no">${part}</span>` : part;
        })
        .join("");
}

function fromHtml(html: string, source: string) {
    let text = decodeHtml(html.replace(/<span translate=["']?no["']?>([\s\S]*?)<\/span>/g, "$1"));
    // The service sometimes ends a phrase with a period the English didn't have ("Add to cart.")
    if (text.endsWith(".") && !text.endsWith("...") && !source.trimEnd().endsWith(".")) {
        text = text.slice(0, -1);
    }
    return text;
}

// Translates English texts through the backend (which caches every result) and returns them in order
export async function translateTexts(target: string, texts: string[]): Promise<string[]> {
    const results: string[] = [];
    for (let start = 0; start < texts.length; start += CHUNK_SIZE) {
        const chunk = texts.slice(start, start + CHUNK_SIZE);
        const res = await fetch(`${API_URL}/translate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ target, texts: chunk.map(toHtml) }),
        });
        if (!res.ok) {
            throw new TranslationError(res.status, (await res.text()) || res.statusText);
        }
        const { translations }: { translations: string[] } = await res.json();
        results.push(...translations.map((html, index) => fromHtml(html, chunk[index])));
    }
    return results;
}
