import { slugify } from "./domain";

export type WikiLink = {
  raw: string;
  target: string;
  display: string;
  slug: string;
};

const wikiLinkPattern = /\[\[([^\]]+)\]\]/g;

export function extractWikiLinks(markdown: string | null | undefined): WikiLink[] {
  if (!markdown) return [];

  return [...markdown.matchAll(wikiLinkPattern)].map((match) => {
    const raw = match[0];
    const [targetPart, displayPart] = match[1].split("|");
    const target = targetPart.trim();
    const display = (displayPart ?? targetPart).trim();

    return {
      raw,
      target,
      display,
      slug: slugify(target),
    };
  });
}
