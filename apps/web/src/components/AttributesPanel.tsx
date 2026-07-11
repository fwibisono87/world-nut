import { For, Show } from "solid-js";
import { A } from "@solidjs/router";
import { attributeFieldSpecs, type NodeKind } from "@worldbuilder/shared";

interface AttributesPanelProps {
  kind: NodeKind;
  attributes: Record<string, unknown>;
  worldId: string;
}

export function AttributesPanel(props: AttributesPanelProps) {
  const specs = () => attributeFieldSpecs[props.kind] ?? [];
  const knownKeys = () => new Set(specs().map((s) => s.key));
  const extraKeys = () =>
    Object.keys(props.attributes).filter((k) => !knownKeys().has(k) && props.attributes[k] != null);

  const hasContent = () => specs().some((s) => props.attributes[s.key] != null) || extraKeys().length > 0;

  return (
    <Show when={hasContent()} fallback={<p class="muted">No attributes set.</p>}>
      <dl style={{ display: "grid", gap: "0.5rem", margin: "0" }}>
        <For each={specs().filter((s) => props.attributes[s.key] != null)}>
          {(spec) => (
            <div style={{ display: "grid", gap: "0.125rem" }}>
              <dt
                style={{
                  "font-size": "0.75rem",
                  "font-weight": "600",
                  color: "var(--cds-text-secondary,#525252)",
                  "text-transform": "uppercase",
                  "letter-spacing": "0.16px",
                }}
              >
                {spec.label}
              </dt>
              <dd style={{ margin: "0" }}>
                <AttributeValue type={spec.type} value={props.attributes[spec.key]} worldId={props.worldId} />
              </dd>
            </div>
          )}
        </For>
        <Show when={extraKeys().length > 0}>
          <For each={extraKeys()}>
            {(key) => (
              <div style={{ display: "grid", gap: "0.125rem" }}>
                <dt
                  style={{
                    "font-size": "0.75rem",
                    "font-weight": "600",
                    color: "var(--cds-text-secondary,#525252)",
                    "text-transform": "uppercase",
                    "letter-spacing": "0.16px",
                  }}
                >
                  {key}
                </dt>
                <dd style={{ margin: "0" }}>
                  <span>{JSON.stringify(props.attributes[key])}</span>
                </dd>
              </div>
            )}
          </For>
        </Show>
      </dl>
    </Show>
  );
}

function AttributeValue(props: { type: string; value: unknown; worldId: string }) {
  if (props.type === "stringArray" && Array.isArray(props.value)) {
    return (
      <ul style={{ margin: "0", padding: "0 0 0 1.25rem", "list-style": "disc" }}>
        <For each={props.value as string[]}>{(item) => <li>{item}</li>}</For>
      </ul>
    );
  }

  if (props.type === "nodeRef" && typeof props.value === "string") {
    return (
      <A
        href={`/w/${props.worldId}/nodes/${props.value}`}
        style={{ "font-family": "IBM Plex Mono, monospace", "font-size": "0.8125rem" }}
      >
        {props.value}
      </A>
    );
  }

  return <span>{String(props.value)}</span>;
}
