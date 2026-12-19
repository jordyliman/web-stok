import { afterEach, describe, expect, it, vi } from "vitest";
import { getSupabaseEnv } from "./env";

describe("getSupabaseEnv", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns the public url and anon key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    expect(getSupabaseEnv()).toEqual({
      url: "http://127.0.0.1:54321",
      anonKey: "anon",
    });
  });

  it("throws a clear Indonesian message when a value is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    expect(() => getSupabaseEnv()).toThrow(/belum diisi/);
  });
});
