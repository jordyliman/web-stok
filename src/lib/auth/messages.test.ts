import { describe, expect, it } from "vitest";
import { loginErrorMessage } from "./messages";

describe("loginErrorMessage", () => {
  it("explains wrong credentials", () => {
    expect(loginErrorMessage({ code: "invalid_credentials", status: 400 })).toBe(
      "Email atau password salah.",
    );
  });

  it("explains a network failure", () => {
    expect(loginErrorMessage({ name: "AuthRetryableFetchError", status: 0 })).toMatch(
      /Tidak bisa terhubung/,
    );
  });

  it("falls back to a generic message", () => {
    expect(loginErrorMessage({ code: "unexpected_failure", status: 500 })).toBe(
      "Login gagal. Coba lagi.",
    );
  });
});
