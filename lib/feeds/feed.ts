const xmlEntities: Readonly<Record<string, string>> = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  quot: '"',
};

export function readXmlText(xml: string, tag: string) {
  const value = new RegExp(String.raw`<${tag}(?:\s[^>]*)?>([\s\S]*?)</${tag}>`)
    .exec(xml)?.[1]
    .trim();

  if (!value) return "";

  return value
    .replace(
      /<!\[CDATA\[([\s\S]*?)\]\]>|&(#x[\da-f]+|#\d+|amp|apos|gt|lt|quot);/gi,
      (match, cdata: string | undefined, entity: string | undefined) => {
        if (cdata !== undefined) return cdata;
        if (!entity) return match;
        if (!entity.startsWith("#")) return xmlEntities[entity] ?? match;

        const codePoint =
          entity[1].toLowerCase() === "x"
            ? Number.parseInt(entity.slice(2), 16)
            : Number(entity.slice(1));
        return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : match;
      }
    )
    .trim();
}

export function readXmlEntries(xml: string, tag: string) {
  const pattern = new RegExp(
    String.raw`<${tag}(?:\s[^>]*)?>([\s\S]*?)</${tag}>`,
    "g"
  );
  return Array.from(xml.matchAll(pattern), (match) => match[1]);
}

/** Lets the CDN answer for a feed that was read well. Failures are never kept. */
export const feedCache = {
  "Cache-Control":
    "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
};

export async function fetchFeed(url: string) {
  const response = await fetch(url, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}`);
  return response.text();
}
