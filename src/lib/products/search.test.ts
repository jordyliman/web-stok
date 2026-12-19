import { describe, expect, it } from "vitest";
import { filterProducts } from "./search";

const products = [
  { product_id: "1", code: "N0003", name: "Napolly LBP", model_type: "1305 TP", is_active: true, stock: 2 },
  { product_id: "2", code: "N0006", name: "Napolly LockerBox", model_type: "3309", is_active: true, stock: 0 },
  { product_id: "3", code: "N0009", name: "Napolly Polly Cabine", model_type: "3211", is_active: false, stock: 1 },
];

describe("filterProducts", () => {
  it("returns everything for an empty query", () => {
    expect(filterProducts(products, "  ")).toHaveLength(3);
  });
  it("matches code, name and model type, ignoring case", () => {
    expect(filterProducts(products, "n0006").map((p) => p.code)).toEqual(["N0006"]);
    expect(filterProducts(products, "cabine").map((p) => p.code)).toEqual(["N0009"]);
    expect(filterProducts(products, "1305").map((p) => p.code)).toEqual(["N0003"]);
  });
  it("requires every word to match", () => {
    expect(filterProducts(products, "lbp 1305").map((p) => p.code)).toEqual(["N0003"]);
    expect(filterProducts(products, "lbp 3309")).toEqual([]);
  });
});
