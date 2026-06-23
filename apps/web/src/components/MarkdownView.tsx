import { extractWikiLinks } from "@worldbuilder/shared";

export function MarkdownView(props: { markdown?: string | null; worldId: string }) {
  const html = () => renderLinks(props.markdown ?? "", props.worldId);
  return <div class="prose" innerHTML={html()} />;
}

function escapeHtml(input: string) {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderLinks(markdown: string, worldId: string) {
  let escaped = escapeHtml(markdown);
  for (const link of extractWikiLinks(markdown)) {
    escaped = escaped.replace(
      escapeHtml(link.raw),
      `<a href="/w/${worldId}/nodes?search=${encodeURIComponent(link.target)}">${escapeHtml(link.display)}</a>`
    );
  }

  return escaped
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${paragraph.replaceAll("\n", "<br>")}</p>`)
    .join("");
}
