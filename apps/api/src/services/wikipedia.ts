import { attributeFieldSpecs, type NodeKind } from "@worldbuilder/shared";

export type WikiContext = {
  node: {
    name: string;
    kind: string;
    summary: string | null;
    bodyMarkdown: string | null;
    attributes: Record<string, unknown>;
  };
  tags: { name: string }[];
  relationships: { label: string; targetName: string }[];
  placements: { timelineName: string; formattedDate: string }[];
};

export function buildWikipediaTemplate(ctx: WikiContext): string {
  const { node, tags, relationships, placements } = ctx;
  let md = `# ${node.name}\n\n`;

  // Infobox table
  md += `| ${node.name} | |\n| --- | --- |\n`;
  md += `| Type | ${node.kind} |\n`;

  const specs = attributeFieldSpecs[node.kind as NodeKind] ?? [];
  for (const spec of specs) {
    const val = node.attributes[spec.key];
    if (val === undefined || val === null || val === "") continue;
    const display = Array.isArray(val) ? val.join(", ") : String(val);
    md += `| ${spec.label} | ${display} |\n`;
  }

  if (tags.length > 0) {
    md += `| Tags | ${tags.map((t) => t.name).join(", ")} |\n`;
  }

  if (placements.length > 0) {
    md += `| First appears | ${placements[0].timelineName} · ${placements[0].formattedDate} |\n`;
  }

  md += "\n";

  // Lead paragraph
  if (node.summary) {
    md += `${node.summary}\n\n`;
  } else {
    md += `_${node.name} is a ${node.kind} in this world._\n\n`;
  }

  // Standard sections
  md += `## History\n\n_Describe the origins and history of ${node.name}._\n\n`;
  md += `## Characteristics\n\n_Describe notable characteristics._\n\n`;

  md += `## Relationships\n\n`;
  if (relationships.length > 0) {
    for (const rel of relationships) {
      md += `- ${rel.label}: ${rel.targetName}\n`;
    }
    md += "\n";
  } else {
    md += `_No documented relationships yet._\n\n`;
  }

  md += `## See also\n\n`;
  const seeAlso = [...relationships.map((r) => r.targetName), ...tags.map((t) => t.name)];
  if (seeAlso.length > 0) {
    for (const name of seeAlso) {
      md += `- ${name}\n`;
    }
    md += "\n";
  } else {
    md += `_No related items yet._\n\n`;
  }

  md += `## References\n\n_Add references and citations._\n\n`;

  if (node.bodyMarkdown) {
    md += `## Notes\n\n${node.bodyMarkdown}\n`;
  }

  return md;
}

export function articleSystemPrompt(): string {
  return "You are an expert encyclopedia editor. Write a neutral, well-structured Wikipedia-style article in Markdown for a fictional worldbuilding subject. Keep the provided heading structure and the infobox table. Fill placeholder italic prompts with plausible prose consistent with the supplied facts; do not invent contradicting facts. Output only Markdown, no code fences.";
}

export function articleUserPrompt(ctx: WikiContext, template: string): string {
  const facts = {
    name: ctx.node.name,
    kind: ctx.node.kind,
    summary: ctx.node.summary,
    attributes: ctx.node.attributes,
    tags: ctx.tags.map((t) => t.name),
    relationships: ctx.relationships,
    placements: ctx.placements,
  };
  return `Known facts:\n${JSON.stringify(facts, null, 2)}\n\nHere is the template to expand:\n\n${template}`;
}
