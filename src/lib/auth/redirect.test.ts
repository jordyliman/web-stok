import { describe, expect, it } from "vitest";
import { authRedirect, safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it.each([
    ["/transaksi", "/transaksi"],
    ["/barang/abc?x=1", "/barang/abc?x=1"],
    [null, "/"],
    ["", "/"],
    ["transaksi", "/"],
    ["//evil.test", "/"],
    ["/\\evil.test", "/"],
    ["https://evil.test", "/"],
    ["/login", "/"],
    ["/login?next=/x", "/"],
  ])("%s -> %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});

describe("authRedirect", () => {
  it("sends signed-out users to /login and remembers where they were going", () => {
    expect(authRedirect("/", "", false)).toBe("/login");
    expect(authRedirect("/transaksi", "?jenis=masuk", false)).toBe(
      "/login?next=%2Ftransaksi%3Fjenis%3Dmasuk",
    );
  });

  it("lets signed-out users open /login", () => {
    expect(authRedirect("/login", "", false)).toBeNull();
  });

  it("sends signed-in users away from /login", () => {
    expect(authRedirect("/login", "?next=/barang", true)).toBe("/");
  });

  it("lets signed-in users through", () => {
    expect(authRedirect("/transaksi", "", true)).toBeNull();
  });
});
