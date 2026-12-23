import { describe, expect, it } from "vitest";
import { colourOptions, normaliseHex, resolveColour } from "../src/lib/colour";

describe("colour swatches", () => {
  it.each([["Black", "#000000"], ["White", "#FFFFFF"], ["Red", "#FF0000"], ["Blue", "#0000FF"], ["Navy Blue", "#000080"], ["off-white", "#FAF9F6"]])("maps %s", (name, hex) => {
    expect(resolveColour(name)).toBe(hex);
  });
  it("prefers the saved HEX and expands short HEX", () => {
    expect(resolveColour("Black", "#111111")).toBe("#111111");
    expect(resolveColour("#f00")).toBe("#FF0000");
  });
  it("never turns invalid or unknown values into a real colour", () => {
    expect(resolveColour("Sunset Dream", "nonsense")).toBeNull();
    expect(resolveColour(null, null)).toBeNull();
    expect(normaliseHex("#12345")).toBeNull();
  });
  it("gives each colour its own value", () => {
    expect(colourOptions([{ colour: "Black" }, { colour: "Black", colourHex: "#0A0A0A" }, { colour: "Red" }]))
      .toEqual([{ name: "Black", value: "#0A0A0A" }, { name: "Red", value: "#FF0000" }]);
  });
});
