import { describe, expect, it } from "vitest";
import { digitsOnly, groupDigits } from "./money-input";

describe("money input", () => {
  it("strips separators and spaces", () => {
    expect(digitsOnly("1.500.000")).toBe("1500000");
    expect(digitsOnly("Rp 1,500,000")).toBe("1500000");
    expect(digitsOnly("")).toBe("");
  });

  it("groups digits by thousands", () => {
    expect(groupDigits("1500000")).toBe("1.500.000");
    expect(groupDigits("999")).toBe("999");
    expect(groupDigits("1000")).toBe("1.000");
    expect(groupDigits("0")).toBe("0");
    expect(groupDigits("0050")).toBe("50");
    expect(groupDigits("")).toBe("");
  });
});
