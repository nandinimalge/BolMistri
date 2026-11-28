import { describe, expect, it } from "vitest";
import { defaultRates, estimateLink, parseRepair, totalPrice } from "@/lib/garage";

describe("Garage defaults", () => {
  const expected = [350, 320, 450, 220, 280, 180, 150, 799, 200, 160, 100, 400];
  expected.forEach((price, index) =>
    it(`uses default rate ${index + 1}: ${price}`, () => {
      expect(defaultRates[index]?.price).toBe(price);
    }),
  );
});
describe("Voice repair commands", () => {
  it("adds front brake pad and engine oil for Activa", () => {
    const result = parseRepair(
      "Activa ka front brake pad aur engine oil change karo",
      defaultRates,
    );
    expect(result.matches.map((item) => item.id)).toEqual(["brake-pad", "oil"]);
    expect(totalPrice(result.matches)).toBe(800);
  });
  it("adds clutch and chain for Splendor", () => {
    expect(
      parseRepair(
        "Splendor ka clutch wire replace aur chain lubing karni hai",
        defaultRates,
      ).matches.map((item) => item.id),
    ).toEqual(["clutch", "chain"]);
  });
  it("adds filter and plug for Swift", () => {
    expect(
      parseRepair("Swift ka air filter aur spark plug badalna hai", defaultRates).matches.map(
        (item) => item.id,
      ),
    ).toEqual(["filter", "plug"]);
  });
  it("recognizes Hinglish variations", () => {
    expect(
      parseRepair("brek paid clutch taar", defaultRates).matches.map((item) => item.id),
    ).toEqual(["brake-pad", "clutch"]);
  });
  it("recognizes Hindi speech", () => {
    expect(
      parseRepair("ब्रेक पैड और इंजन ऑयल बदलो", defaultRates).matches.map((item) => item.id),
    ).toEqual(["brake-pad", "oil"]);
  });
  it("clears card", () => expect(parseRepair("clear card", defaultRates).command).toBe("clear"));
  it("removes last item", () =>
    expect(parseRepair("remove last", defaultRates).command).toBe("remove"));
  it("uses edited rates", () => {
    const edited = defaultRates.map((item) => (item.id === "oil" ? { ...item, price: 500 } : item));
    expect(totalPrice(parseRepair("oil", edited).matches)).toBe(500);
  });
  it("does not match oil inside unrelated words", () =>
    expect(parseRepair("spoiler", defaultRates).matches).toEqual([]));
  it("includes customer, vehicle, prices and total in Indian WhatsApp link", () => {
    const link = estimateLink(
      "Honda Activa 6G",
      "Rahul Sharma",
      "9876543210",
      defaultRates.slice(0, 1),
    );
    expect(link.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    const text = decodeURIComponent(link.split("?text=")[1] ?? "");
    expect(text).toContain("Honda Activa 6G");
    expect(text).toContain("Rahul Sharma");
    expect(text).toContain("Front Brake Pad (Part) — ₹350");
    expect(text).toContain("Grand Total: ₹350");
  });
});
