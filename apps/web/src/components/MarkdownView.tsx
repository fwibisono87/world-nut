import DOMPurify from "dompurify";
import { marked } from "marked";
import { extractWikiLinks } from "@worldbuilder/shared";

interface ResolvedLink {
  raw: string;
  target: string;
  display: string;
  slug: string;
  node: { id: string; name: string; slug: string } | null;
}

export function MarkdownView(props: { markdown?: string | null; worldId: string; mentionsResolved?: ResolvedLink[] }) {
  const html = () => renderMarkdown(props.markdown ?? "", props.worldId, props.mentionsResolved);
  return <div class="prose" innerHTML={html()} />;
}

function escapeMarkdownLabel(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("[", "\\[").replaceAll("]", "\\]");
}

export function renderMarkdown(markdown: string, worldId: string, resolved: ResolvedLink[] = []) {
  const resolvedMap = new Map(resolved.map((link) => [link.raw, link]));
  let withLinks = markdown;
  for (const link of extractWikiLinks(markdown)) {
    const match = resolvedMap.get(link.raw);
    const href = match?.node
      ? `/w/${encodeURIComponent(worldId)}/nodes/${encodeURIComponent(match.node.id)}`
      : `/w/${encodeURIComponent(worldId)}/nodes?search=${encodeURIComponent(link.target)}`;
    const title = match?.node ? "" : ' "Unresolved wiki link"';
    withLinks = withLinks.replaceAll(link.raw, `[${escapeMarkdownLabel(link.display)}](${href}${title})`);
  }
  const rendered = marked.parse(withLinks, { async: false }) as string;
  return DOMPurify.sanitize(rendered, { USE_PROFILES: { html: true } });
}
