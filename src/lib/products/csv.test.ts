import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";
import { parseProductCsv } from "./csv";
import { planSeed } from "./seed-plan";

describe("parseCsv", () => {
  it("handles BOM, CRLF, quotes and a missing final newline", () => {
    expect(parseCsv('\ufeffa,b\r\n"x, y","say ""hi"""\r\n\r\n1,2')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
      ["1", "2"],
    ]);
  });

  it("rejects an unclosed quote", () => {
    expect(() => parseCsv('a,"b')).toThrow(/kutip/);
  });
});

describe("parseProductCsv", () => {
  it("reads the owner's file (supabase/seed/products.csv)", () => {
    const text = readFileSync(path.resolve(__dirname, "../../../supabase/seed/products.csv"), "utf8");
    const { rows, errors } = parseProductCsv(text);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(12);
    expect(rows[0]).toEqual({ code: "N0001", name: "Napolly Polibox", model_type: "PB146-546" });
    expect(rows.at(-1)).toEqual({ code: "N0012", name: "Napolly Polly Cabine", model_type: "1125" });
  });

  it("reports every problem with its line number", () => {
    const { errors } = parseProductCsv(
      "code,name,model_type\nA1,Lemari,X\n,Tanpa kode,\nB1,,Y\na1,Ganda,Z\nC1,Kurang\n",
    );
    expect(errors).toEqual([
      "Baris 3: kode kosong.",
      "Baris 4: nama kosong.",
      "Baris 5: kode a1 sudah ada di baris 2.",
      "Baris 6: harus ada 3 kolom, ditemukan 2.",
    ]);
  });

  it("rejects a wrong header", () => {
    expect(parseProductCsv("kode,nama,tipe\nA,B,C").errors[0]).toMatch(/Baris judul/);
  });

  it("stores an empty model type as null", () => {
    expect(parseProductCsv("code,name,model_type\nA1,Lemari,\n").rows).toEqual([
      { code: "A1", name: "Lemari", model_type: null },
    ]);
  });
});

describe("planSeed", () => {
  const existing = [
    { id: "1", code: "N0001", name: "Napolly Polibox", model_type: "PB146-546", is_active: true },
    { id: "2", code: "N0002", name: "Nama lama", model_type: "400-K1", is_active: false },
  ];

  it("creates new codes, updates changed ones, keeps the rest", () => {
    const plan = planSeed(
      [
        { code: "N0001", name: "Napolly Polibox", model_type: "PB146-546" },
        { code: "n0002", name: "Napolly Contac", model_type: "400-K1" },
        { code: "N0003", name: "Napolly LBP", model_type: "1305 TP" },
      ],
      existing,
    );
    expect(plan.unchanged.map((r) => r.code)).toEqual(["N0001"]);
    expect(plan.update).toEqual([
      expect.objectContaining({ id: "2", is_active: false, to: expect.objectContaining({ name: "Napolly Contac" }) }),
    ]);
    expect(plan.create.map((r) => r.code)).toEqual(["N0003"]);
  });
});
