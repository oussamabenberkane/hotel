/**
 * Refuses to run (throws at import) unless the test database is unmistakably
 * a throwaway one: it must differ from every real connection string
 * (DATABASE_URL, DATABASE_URL_UNPOOLED, POSTGRES_URL*), and its database name
 * must contain "test". Tests TRUNCATE every table.
 */
export function assertSafeTestDatabase(
  testUrl: string,
  env: Record<string, string | undefined> = process.env,
) {
  const strip = (url: string) => {
    try {
      const u = new URL(url);
      u.search = "";
      return `${u.username}@${u.host}${u.pathname}`.toLowerCase();
    } catch {
      return url;
    }
  };
  const real = [
    "DATABASE_URL",
    "DATABASE_URL_UNPOOLED",
    "POSTGRES_URL",
    "POSTGRES_URL_NON_POOLING",
  ].flatMap((key) => (env[key] ? [[key, env[key] as string] as const] : []));
  for (const [key, value] of real) {
    if (value === testUrl || strip(value) === strip(testUrl)) {
      throw new Error(`DATABASE_URL_TEST must differ from ${key}. Refusing to run.`);
    }
  }
  let dbName = "";
  try {
    dbName = decodeURIComponent(new URL(testUrl).pathname.replace(/^\//, ""));
  } catch {
    throw new Error("DATABASE_URL_TEST is not a valid URL. Refusing to run.");
  }
  if (!/test/i.test(dbName)) {
    throw new Error(
      `DATABASE_URL_TEST points at database "${dbName}": its name must contain "test". Refusing to run.`,
    );
  }
}
