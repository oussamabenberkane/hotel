import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";

const isProduction = process.env.NODE_ENV === "production";

function createAuth() {
  const db = getDb();
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : [],
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
        rateLimit: schema.rateLimit,
      },
    }),
    // Owner only: the account is created by the seed. There is no sign-up and no staff account.
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      autoSignIn: false,
    },
    user: {
      additionalFields: {
        // Least privilege: a row created without a role gets a former value that cannot sign in.
        role: { type: "string", required: false, defaultValue: "receptionist", input: false },
        isActive: { type: "boolean", required: false, defaultValue: true, input: false },
        mustChangePassword: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    advanced: {
      useSecureCookies: isProduction,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: isProduction },
      ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for"] },
    },
    // Database storage: serverless instances share no memory.
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: { "/sign-in/email": { window: 15 * 60, max: 8 } },
    },
    databaseHooks: {
      session: {
        create: {
          // A deactivated account can no longer open a session.
          before: async (session) => {
            const [row] = await db
              .select({ isActive: schema.user.isActive })
              .from(schema.user)
              .where(eq(schema.user.id, session.userId));
            if (!row?.isActive) {
              throw new APIError("FORBIDDEN", { message: "Compte désactivé." });
            }
          },
        },
      },
    },
    plugins: [nextCookies()], // keep last
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { __aquaAuth?: Auth };

/** Lazy: importing this module must not need DATABASE_URL (next build). */
export function getAuth(): Auth {
  globalForAuth.__aquaAuth ??= createAuth();
  return globalForAuth.__aquaAuth;
}
