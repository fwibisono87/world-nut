import { extractWikiLinks } from "@worldbuilder/shared";

interface ResolvedLink {
  raw: string;
  target: string;
  display: string;
  slug: string;
  node: { id: string; name: string; slug: string } | null;
}

export function MarkdownView(props: {
  markdown?: string | null;
  worldId: string;
  mentionsResolved?: ResolvedLink[];
}) {
  const html = () => renderLinks(props.markdown ?? "", props.worldId, props.mentionsResolved);
  return <div class="prose" innerHTML={html()} />;
}

function escapeHtml(input: string) {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderLinks(markdown: string, worldId: string, resolved?: ResolvedLink[]) {
  let escaped = escapeHtml(markdown);

  const resolvedMap = new Map<string, ResolvedLink>();
  if (resolved) {
    for (const r of resolved) {
      resolvedMap.set(r.raw, r);
    }
  }

  for (const link of extractWikiLinks(markdown)) {
    const r = resolvedMap.get(link.raw);
    let replacement: string;

    if (r?.node) {
      replacement = `<a href="/w/${worldId}/nodes/${r.node.id}">${escapeHtml(link.display)}</a>`;
    } else {
      replacement = `<a href="/w/${worldId}/nodes?search=${encodeURIComponent(link.target)}" style="color:var(--cds-text-error,#da1e28);text-decoration:underline;text-decoration-style:dotted;" title="Unresolved link — click to search">${escapeHtml(link.display)}</a>`;
    }

    escaped = escaped.replaceAll(escapeHtml(link.raw), replacement);
  }

  return escaped
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${paragraph.replaceAll("\n", "<br>")}</p>`)
    .join("");
}
