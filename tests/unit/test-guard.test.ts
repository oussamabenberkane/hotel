import { describe, expect, it } from "vitest";
import { assertSafeTestDatabase } from "../test-guard";

const base = "postgresql://u:p@ep-main-pooler.neon.tech/neondb?sslmode=verify-full";

describe("assertSafeTestDatabase", () => {
  it("accepts a distinct database whose name contains 'test'", () => {
    expect(() =>
      assertSafeTestDatabase("postgresql://u:p@ep-test.neon.tech/aqua_test", {
        DATABASE_URL: base,
      }),
    ).not.toThrow();
  });
  it("refuses when equal to DATABASE_URL", () => {
    const url = "postgresql://u:p@host/app_test";
    expect(() => assertSafeTestDatabase(url, { DATABASE_URL: url })).toThrow(/DATABASE_URL/);
  });
  it("refuses when equal to DATABASE_URL_UNPOOLED, ignoring query params", () => {
    expect(() =>
      assertSafeTestDatabase("postgresql://u:p@host/app_test?sslmode=require", {
        DATABASE_URL_UNPOOLED: "postgresql://u:p@host/app_test?sslmode=verify-full",
      }),
    ).toThrow(/UNPOOLED/);
  });
  it("refuses a database name without 'test'", () => {
    expect(() => assertSafeTestDatabase("postgresql://u:p@other/neondb", {})).toThrow(/test/);
  });
  it("refuses an invalid URL", () => {
    expect(() => assertSafeTestDatabase("nonsense", {})).toThrow();
  });
});
