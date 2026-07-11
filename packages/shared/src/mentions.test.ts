import { describe, expect, test } from "bun:test";
import { extractWikiLinks } from "./mentions";

describe("extractWikiLinks", () => {
  test("extracts name links and slug display links", () => {
    expect(extractWikiLinks("Met [[Red Moon]] near [[iron-city|Iron City]].")).toEqual([
      {
        raw: "[[Red Moon]]",
        target: "Red Moon",
        display: "Red Moon",
        slug: "red-moon",
      },
      {
        raw: "[[iron-city|Iron City]]",
        target: "iron-city",
        display: "Iron City",
        slug: "iron-city",
      },
    ]);
  });
});
