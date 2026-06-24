import { For, Show } from "solid-js";
import { attributeFieldSpecs, type NodeKind } from "@worldbuilder/shared";

interface AttributesFormProps {
  kind: NodeKind;
  attributes: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
}

export function AttributesForm(props: AttributesFormProps) {
  const specs = () => attributeFieldSpecs[props.kind] ?? [];
  const knownKeys = () => new Set(specs().map((s) => s.key));
  const extraKeys = () =>
    Object.keys(props.attributes).filter((k) => !knownKeys().has(k) && k !== "");

  function updateExtra(json: string) {
    try {
      const parsed = JSON.parse(json);
      for (const key of extraKeys()) {
        props.onChange(key, undefined);
      }
      for (const [k, v] of Object.entries(parsed)) {
        props.onChange(k, v);
      }
    } catch {
      // ignore parse errors while typing
    }
  }

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <For each={specs()}>
        {(spec) => (
          <div class="field">
            <label>{spec.label}</label>
            <Show
              when={spec.type === "select"}
              fallback={
                <Show
                  when={spec.type === "stringArray"}
                  fallback={
                    <input
                      value={String(props.attributes[spec.key] ?? "")}
                      onInput={(e) =>
                        props.onChange(spec.key, e.currentTarget.value || undefined)
                      }
                      placeholder={spec.type === "nodeRef" ? "Node UUID" : ""}
                    />
                  }
                >
                  <StringArrayField
                    label={spec.label}
                    values={(props.attributes[spec.key] as string[]) ?? []}
                    onChange={(v) => props.onChange(spec.key, v)}
                  />
                </Show>
              }
            >
              <select
                value={String(props.attributes[spec.key] ?? "")}
                onChange={(e) =>
                  props.onChange(
                    spec.key,
                    e.currentTarget.value || undefined
                  )
                }
              >
                <option value="">—</option>
                <For each={spec.options ?? []}>
                  {(opt) => <option value={opt}>{opt}</option>}
                </For>
              </select>
            </Show>
          </div>
        )}
      </For>
      <Show when={extraKeys().length > 0}>
        <div class="field">
          <label>Extra attributes (JSON)</label>
          <textarea
            value={JSON.stringify(
              Object.fromEntries(extraKeys().map((k) => [k, props.attributes[k]])),
              null,
              2
            )}
            onInput={(e) => updateExtra(e.currentTarget.value)}
            style={{ "min-height": "6rem" }}
          />
        </div>
      </Show>
    </div>
  );
}

function StringArrayField(props: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  function add() {
    props.onChange([...props.values, ""]);
  }
  function remove(index: number) {
    props.onChange(props.values.filter((_, i) => i !== index));
  }
  function update(index: number, value: string) {
    const next = [...props.values];
    next[index] = value;
    props.onChange(next);
  }

  return (
    <div style={{ display: "grid", gap: "0.375rem" }}>
      <For each={props.values}>
        {(val, i) => (
          <div style={{ display: "flex", gap: "0.375rem", "align-items": "center" }}>
            <input
              value={val}
              onInput={(e) => update(i(), e.currentTarget.value)}
              style={{ flex: "1" }}
            />
            <button
              type="button"
              class="button-ghost"
              onClick={() => remove(i())}
              style={{ "min-width": "2rem", padding: "0.25rem", color: "var(--cds-text-error,#da1e28)" }}
            >
              ✕
            </button>
          </div>
        )}
      </For>
      <button type="button" class="button-ghost" onClick={add} style={{ "justify-self": "start" }}>
        + Add {props.label.toLowerCase().replace(/s$/, "")}
      </button>
    </div>
  );
}
