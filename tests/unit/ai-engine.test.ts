import { describe, expect, it } from "vitest";
import { answer } from "@/lib/ai/assistant";
import { Sim } from "@/lib/ai/engine";

const run = (sim: Sim, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) sim.step(0.1);
};
const open = (sim: Sim, kind: string) =>
  sim.getSnapshot().incidents.find((i) => i.kind === kind && i.status !== "close");

describe("AI showcase simulation", () => {
  it("raises no zone alert while everyone stays in their own zones", () => {
    const sim = new Sim();
    run(sim, 240);
    expect(sim.getSnapshot().incidents.filter((i) => i.kind === "hors-zone")).toEqual([]);
  });

  it("alerts when an employee enters a forbidden zone, and closes when they are called back", () => {
    const sim = new Sim();
    sim.triggerBreach("walid", "technique");
    run(sim, 20);
    const alert = open(sim, "hors-zone");
    expect(alert).toMatchObject({ zoneId: "technique", subjectId: "walid" });
    expect(open(sim, "couverture")).toMatchObject({ zoneId: "riviere" });
    sim.recall("walid");
    run(sim, 20);
    expect(open(sim, "hors-zone")).toBeUndefined();
    expect(open(sim, "couverture")).toBeUndefined();
  });

  it("sends the closest lifeguard to a child in trouble without waiting", () => {
    const sim = new Sim();
    sim.trigger("enfant-eau");
    run(sim, 30);
    expect(open(sim, "enfant-eau")).toMatchObject({ status: "sur-place", responderId: "ines" });
  });

  it("proposes a reinforcement for the children's pool, and approving it fixes the cover", () => {
    const sim = new Sim();
    const offer = sim.getSnapshot().suggestions.find((s) => s.id === "renfort-bassin-enfants");
    expect(offer).toBeDefined();
    sim.apply(offer!);
    run(sim, 20);
    const pool = sim.getSnapshot().coverage.find((c) => c.zoneId === "bassin-enfants");
    expect(pool?.state).toBe("ok");
  });

  it("answers where an employee is", () => {
    const reply = answer("Où est Walid ?", new Sim().getSnapshot());
    expect(reply.text).toContain("piscine à courant");
  });
});
