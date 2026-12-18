import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMessages, escapeHtml } from "@/lib/email/templates";
import { notify, safeNotify } from "@/lib/notify";
import { sendEmail } from "@/lib/email/send";
import { hasEmail, normalizeGuestEmail } from "@/lib/domain/email";
import { createStaffReservationSchema } from "@/lib/validation/admin";
import type { DayPassRequest, Reservation } from "@/lib/db/schema";

const config = { hotelEmail: "hotel@hotel.test", baseUrl: "https://hotel.test" };

const reservation = {
  id: "r1",
  reference: "AQH-2030-0001",
  status: "pending",
  source: "web",
  fullName: "Amine <b>Test</b>",
  email: "amine@guest.test",
  phone: "0555123456",
  checkIn: "2030-07-01",
  checkOut: "2030-07-04",
  adults: 2,
  children: 1,
  roomsCount: 1,
  quotedTotalDzd: 36000,
  message: "Lit bébé svp",
} as unknown as Reservation;

const dayPass = {
  id: "d1",
  reference: "AQP-2030-0001",
  fullName: "Sara",
  email: "sara@guest.test",
  phone: "0555123456",
  visitDate: "2030-07-10",
  adults: 2,
  children: 2,
  estimatedTotalDzd: 4500,
  message: null,
} as unknown as DayPassRequest;

describe("email templates", () => {
  it("new reservation: hotel gets details + admin link, guest gets a received notice", () => {
    const [hotel, guest] = buildMessages({ type: "reservation.created", reservation }, config);
    expect(hotel).toMatchObject({ to: "hotel@hotel.test" });
    expect(hotel!.subject).toContain("AQH-2030-0001");
    expect(hotel!.text).toContain("https://hotel.test/admin");
    expect(hotel!.text).toContain("Lit bébé svp");
    expect(guest).toMatchObject({ to: "amine@guest.test" });
    expect(guest!.subject).toContain("reçue");
  });

  it("staff-created reservations (phone / walk-in) do not send a 'received' mail", () => {
    const msgs = buildMessages(
      { type: "reservation.created", reservation: { ...reservation, source: "phone" } },
      config,
    );
    expect(msgs.map((m) => m.to)).toEqual(["hotel@hotel.test"]);
  });

  it.each([
    ["reservation.confirmed", "confirmée"],
    ["reservation.declined", "non retenue"],
    ["reservation.cancelled", "annulée"],
  ] as const)("%s mails only the guest", (type, word) => {
    const msgs = buildMessages({ type, reservation }, config);
    expect(msgs).toHaveLength(1);
    expect(msgs[0]!.to).toBe("amine@guest.test");
    expect(msgs[0]!.subject).toContain(word);
    expect(msgs[0]!.text).toContain("AQH-2030-0001");
  });

  it("day pass: hotel + guest on creation, guest on confirm/decline", () => {
    expect(buildMessages({ type: "day_pass.created", dayPass }, config).map((m) => m.to)).toEqual([
      "hotel@hotel.test",
      "sara@guest.test",
    ]);
    expect(buildMessages({ type: "day_pass.confirmed", dayPass }, config)).toHaveLength(1);
    expect(buildMessages({ type: "day_pass.declined", dayPass }, config)).toHaveLength(1);
  });

  it("escapes guest-supplied text in the HTML part", () => {
    const [hotel] = buildMessages({ type: "reservation.created", reservation }, config);
    expect(hotel!.html).not.toContain("<b>Test</b>");
    expect(hotel!.html).toContain("&lt;b&gt;Test&lt;/b&gt;");
    expect(escapeHtml(`"&'`)).toBe("&quot;&amp;&#39;");
  });
});

describe("notify", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("skips quietly without a key outside production", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(notify({ type: "day_pass.created", dayPass })).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws without a key in production (so the failure is recorded)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    await expect(notify({ type: "day_pass.created", dayPass })).rejects.toThrow(/RESEND_API_KEY/);
  });

  it("posts one Resend request per message, with the key in the header only", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("MAIL_FROM", "Hotel <noreply@hotel.test>");
    vi.stubEnv("NOTIFY_EMAIL", "front@hotel.test");
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await notify({ type: "day_pass.created", dayPass });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test_key");
    expect(JSON.parse(init.body as string).to).toEqual(["front@hotel.test"]);
  });

  it("a Resend error throws from notify() but never from safeNotify()", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("MAIL_FROM", "Hotel <noreply@hotel.test>");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("no", { status: 403 })),
    );
    await expect(notify({ type: "day_pass.created", dayPass })).rejects.toThrow(/403/);
    await expect(
      safeNotify({ type: "day_pass.created", dayPass }, notify),
    ).resolves.toBeUndefined();
  });
});

describe("guests without an e-mail (stored as an empty string)", () => {
  const noEmail = { ...reservation, email: "", source: "phone" } as unknown as Reservation;
  const blank = { ...reservation, email: "   ", source: "phone" } as unknown as Reservation;
  const noEmailPass = { ...dayPass, email: "" } as unknown as DayPassRequest;

  it.each([
    ["reservation.confirmed"],
    ["reservation.declined"],
    ["reservation.cancelled"],
  ] as const)("%s builds no message for \"\" or whitespace", (type) => {
    expect(buildMessages({ type, reservation: noEmail }, config)).toEqual([]);
    expect(buildMessages({ type, reservation: blank }, config)).toEqual([]);
  });

  it("a web reservation with an empty e-mail still notifies the hotel, without a dangling comma", () => {
    const web = { ...noEmail, source: "web" } as unknown as Reservation;
    const msgs = buildMessages({ type: "reservation.created", reservation: web }, config);
    expect(msgs.map((m) => m.to)).toEqual(["hotel@hotel.test"]);
    expect(msgs[0]!.text).toContain("(0555123456)");
    expect(msgs[0]!.text).not.toContain(", )");
  });

  it("day pass: only the hotel is told when the visitor left no e-mail", () => {
    expect(
      buildMessages({ type: "day_pass.created", dayPass: noEmailPass }, config).map((m) => m.to),
    ).toEqual(["hotel@hotel.test"]);
    expect(buildMessages({ type: "day_pass.confirmed", dayPass: noEmailPass }, config)).toEqual([]);
    expect(buildMessages({ type: "day_pass.declined", dayPass: noEmailPass }, config)).toEqual([]);
  });

  it("notify() never calls Resend for an empty address and does not throw", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("MAIL_FROM", "Hotel <noreply@hotel.test>");
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      notify({ type: "reservation.confirmed", reservation: noEmail }),
    ).resolves.toBeUndefined();
    await expect(
      notify({ type: "day_pass.declined", dayPass: noEmailPass }),
    ).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    // The creation notice still reaches the hotel only.
    await notify({ type: "day_pass.created", dayPass: noEmailPass });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sendEmail refuses an empty recipient instead of calling Resend", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      sendEmail({ to: " ", subject: "s", text: "t", html: "h" }, "key", "from@x.test"),
    ).rejects.toThrow(/No recipient/);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("normalizeGuestEmail / hasEmail treat '', whitespace, null and undefined as no e-mail", () => {
    for (const v of ["", "  ", null, undefined]) {
      expect(hasEmail(v)).toBe(false);
      expect(normalizeGuestEmail(v)).toBe("");
    }
    expect(normalizeGuestEmail("  a@b.dz ")).toBe("a@b.dz");
    expect(hasEmail("a@b.dz")).toBe(true);
  });

  it("the staff form schema accepts empty and whitespace-only e-mails, rejects garbage", () => {
    const base = {
      source: "phone",
      status: "pending",
      fullName: "Sans Email",
      phone: "0555123456",
      checkIn: "2030-07-01",
      checkOut: "2030-07-02",
      adults: 2,
    };
    expect(createStaffReservationSchema.parse(base).email).toBe("");
    expect(createStaffReservationSchema.parse({ ...base, email: "" }).email).toBe("");
    expect(createStaffReservationSchema.parse({ ...base, email: "   " }).email).toBe("");
    expect(createStaffReservationSchema.parse({ ...base, email: " a@b.dz " }).email).toBe("a@b.dz");
    expect(createStaffReservationSchema.safeParse({ ...base, email: "pas-un-email" }).success).toBe(
      false,
    );
  });
});
