import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { ExportBundleSchema } from "./export";

describe("ExportBundleSchema", () => {
  test("rejects legacy version-1 exports", () => {
    expect(Value.Check(ExportBundleSchema, { version: 1 })).toBe(false);
  });
});
