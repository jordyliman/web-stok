import { describe, expect, it, vi } from "vitest";
import { dbErrorMessage } from "./db-errors";

describe("dbErrorMessage", () => {
  it("passes through the database's own Indonesian messages", () => {
    const message = "Stok N0001 pada 5 Des 2026 akan menjadi -8. Transaksi ditolak.";
    expect(dbErrorMessage({ code: "SK001", message })).toBe(message);
    expect(dbErrorMessage({ code: "SK002", message: "Kode barang wajib diisi." })).toBe(
      "Kode barang wajib diisi.",
    );
  });

  it("explains an expired session", () => {
    expect(dbErrorMessage({ code: "42501", message: "Anda harus login." })).toMatch(/login lagi/);
  });

  it("explains an unreachable database", () => {
    expect(dbErrorMessage({ code: "", message: "TypeError: fetch failed" })).toMatch(/Tidak bisa terhubung/);
  });

  it("hides unexpected technical errors", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(dbErrorMessage({ code: "23505", message: "duplicate key value" })).toBe(
      "Terjadi kesalahan saat menyimpan. Coba lagi.",
    );
    spy.mockRestore();
  });
});
