import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

const root = path.resolve(__dirname, "../..");

/**
 * DB_TEST_BOOTSTRAP=1: build a fresh database named web_stok_test on the
 * server in DATABASE_URL, from the Supabase shim plus every migration, and
 * point the tests at it. Use this on a plain Postgres.
 *
 * Without it, DATABASE_URL must already have the migrations applied
 * (for example local Supabase after `npx supabase db reset`).
 */
export default async function setup(project: TestProject) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL belum diisi. Lihat README bagian test database.");
  }
  if (process.env.DB_TEST_BOOTSTRAP !== "1") {
    project.provide("databaseUrl", url);
    return;
  }

  const dbName = "web_stok_test";
  const admin = new Client({ connectionString: url });
  await admin.connect();
  await admin.query(`drop database if exists ${dbName} with (force)`);
  await admin.query(`create database ${dbName}`);
  await admin.end();

  const testUrl = new URL(url);
  testUrl.pathname = `/${dbName}`;
  project.provide("databaseUrl", testUrl.toString());

  const db = new Client({ connectionString: testUrl.toString() });
  await db.connect();
  try {
    await db.query(readFileSync(path.join(__dirname, "supabase-shim.sql"), "utf8"));
    const dir = path.join(root, "supabase/migrations");
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      try {
        await db.query(readFileSync(path.join(dir, file), "utf8"));
      } catch (error) {
        throw new Error(`Migrasi ${file} gagal: ${(error as Error).message}`);
      }
    }
  } finally {
    await db.end();
  }
}
