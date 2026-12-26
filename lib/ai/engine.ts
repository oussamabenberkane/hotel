import { DEMO_START, EMPLOYEES, h, type Employee, type Job, type Segment } from "./cast";
import { gapOf, type GapKind } from "./gaps";
import {
  DRILLS,
  SCRIPTED,
  severityRank,
  type DrillKind,
  type Incident,
  type IncidentKind,
  type ScriptedKind,
  type Severity,
} from "./incidents";
import {
  ASSEMBLY,
  evacuationRoute,
  pathLength,
  POOL_IDS,
  route,
  ZONES,
  zoneAt,
  type PoolId,
  type Vec,
  type ZoneId,
} from "./site-plan";

/**
 * The demo's "cameras". A small deterministic simulation: employees walk their rounds, and three
 * plain rules watch them (allowed zones, lifeguards per pool, breaks). The hazards themselves are
 * scripted and started from the presenter's panel. No AI model, no network, nothing is stored.
 */

export type WorkerStatus =
  "en-poste" | "en-route" | "en-mission" | "pause" | "absent" | "hors-zone" | "ecart";

type Task =
  | { kind: "respond"; incidentId: string }
  | { kind: "cover"; zoneId: ZoneId }
  | { kind: "breach" }
  | { kind: "return" }
  | { kind: "leave" }
  | null;

export type LiveWorker = {
  readonly def: Employee;
  x: number;
  z: number;
  heading: number;
  moving: boolean;
  path: Vec[];
  speed: number;
  wait: number;
  round: number;
  task: Task;
  zoneId: ZoneId | null;
  breach: ZoneId | null;
  /** A zone the owner opened to this person for the day. */
  granted: ZoneId[];
  /** Where they are posted now (changes when the owner approves a move). */
  post: ZoneId;
  segments: Segment[];
  penalty: number;
  /** Not on site: absent today, or taken off the team in the staffing test. */
  off: boolean;
  /** Added by the owner in the staffing test. */
  extra: boolean;
};

/** A guest leaving the hotel during an evacuation. */
export type Guest = {
  x: number;
  z: number;
  path: Vec[];
  speed: number;
  /** Seconds before they react. */
  wait: number;
  /** The door they must go through, one person at a time. */
  door: Vec;
  state: "dedans" | "dehors" | "sauf";
  /** Goes to the blocked exit first. */
  detour: boolean;
};

export type DrillStep = "debut" | "repere" | "alerte" | "arrivee" | "fin";
export type Drill = {
  kind: DrillKind;
  ai: boolean;
  /** Seconds since the danger began. */
  t: number;
  marks: Partial<Record<DrillStep, number>>;
  incidentId: string;
};

export type GapStep = "debut" | "alerte" | "decision" | "fin";
/** A staff scene being played: who it is about and what the owner decided. */
export type Gap = {
  kind: GapKind;
  workerId: string;
  /** Seconds since it began. */
  t: number;
  marks: Partial<Record<GapStep, number>>;
  incidentId: string | null;
  /** The employee is still in the situation (or on the way to it). */
  on: boolean;
  outcome: "rappel" | "remplace" | "autorise" | null;
  standInId: string | null;
};

export type WorkerView = {
  id: string;
  name: string;
  title: string;
  status: WorkerStatus;
  zoneId: ZoneId | null;
  post: ZoneId;
  allowed: ZoneId[];
  segments: Segment[];
  score: number;
  zoneScore: number;
  extra: boolean;
};

export type Coverage = {
  zoneId: PoolId;
  swimmers: number;
  guards: number;
  needed: number;
  ratio: number;
  state: "ok" | "manque" | "vide" | "ferme";
};

export type Suggestion = {
  id: string;
  title: string;
  why: string;
  action: string;
  severity: Severity;
  run:
    | { kind: "cover"; workerId: string; zoneId: ZoneId }
    | { kind: "recall"; workerId: string }
    | { kind: "respond"; incidentId: string; workerId: string };
};

export type Snapshot = {
  clock: number;
  night: boolean;
  workers: WorkerView[];
  incidents: Incident[];
  coverage: Coverage[];
  suggestions: Suggestion[];
  visitors: number;
  drill: Drill | null;
  gap: Gap | null;
  evacuation: { inside: number; walking: number; safe: number } | null;
};

/** Visitors on the decks, in the queues and on the promenade. */
const DRY_VISITORS = 63;
const CLOCK_RATE = 5 / 60; // one real second = five simulated seconds, in minutes
const WALK = 3;
const RUN = 8;
/** In the drills people run at a believable speed, so the times mean something. */
const REAL_RUN = 4;
/** Lifeguards the owner can add in the staffing test. */
export const MAX_EXTRA = 6;
const BASE_SWIMMERS: Record<PoolId, number> = {
  "grand-bassin": 58,
  toboggans: 26,
  "bassin-enfants": 34,
  riviere: 31,
};

/** Small seeded generator, so every presentation starts the same way. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const firstName = (name: string) => name.split(" ")[0] ?? name;

export function formatClock(minutes: number): string {
  const m = Math.floor(minutes) % (24 * 60);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}

/** An invented lifeguard called in for the day: may watch any pool. */
const reinforcement = (n: number, home: PoolId): Employee => ({
  id: `renfort-${n}`,
  name: `Renfort ${n}`,
  title: "Renfort, surveillance des bassins",
  job: "maitre-nageur",
  home,
  allowed: ["accueil-parc", ...POOL_IDS],
  rounds: [home],
  shift: { from: DEMO_START, to: h(18) },
  day: [],
  score: { punctuality: 40, zones: 30, tasks: 30 },
  output: "",
});

export class Sim {
  workers: LiveWorker[] = [];
  incidents: Incident[] = [];
  clock = DEMO_START;
  night = false;
  swimmers: Record<PoolId, number> = { ...BASE_SWIMMERS };
  guests: Guest[] = [];
  drill: Drill | null = null;
  gap: Gap | null = null;
  /** 0 pauses the simulation; more than 1 plays it faster. */
  speed = 1;

  private rand = rng(7);
  private listeners = new Set<() => void>();
  private last: number | null = null;
  private sinceRules = 0;
  private sincePublish = 0;
  private seq = 0;
  private ignored = new Set<string>();
  private timers: { at: number; run: () => void }[] = [];
  private elapsed = 0;
  private targets: Partial<Record<PoolId, number>> = {};
  private flow = 0;
  private doorFree = new Map<number, number>();
  private runSpeed = RUN;
  /** The staffing test sets the number of swimmers itself. */
  private frozen = false;
  private snapshot: Snapshot;
  private staffing = false;
  /** Seconds the employee of a staff scene has spent on the spot. */
  private settled = 0;
  /** The state before anything moves: what the server renders. */
  readonly opening: Snapshot;

  constructor() {
    this.setup();
    this.snapshot = this.opening = this.build();
  }

  // --- reading ------------------------------------------------------------

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.snapshot;

  worker(id: string): LiveWorker | undefined {
    return this.workers.find((w) => w.def.id === id);
  }

  // --- time ---------------------------------------------------------------

  /** Safe to call from several places: only the time really elapsed is played. */
  advance(nowMs: number) {
    if (this.last === null) {
      this.last = nowMs;
      return;
    }
    let dt = Math.min((nowMs - this.last) / 1000, 1.2) * this.speed;
    this.last = nowMs;
    while (dt > 0) {
      const step = Math.min(dt, 0.1);
      this.step(step);
      dt -= step;
    }
  }

  step(dt: number) {
    this.elapsed += dt;
    this.clock += dt * CLOCK_RATE;
    if (this.drill && this.drill.marks.fin === undefined) this.drill.t += dt;
    for (const w of this.workers) this.move(w, dt);
    this.moveGuests(dt);
    this.movePools(dt);
    this.followDrill();
    this.followGap(dt);
    const due = this.timers.filter((t) => t.at <= this.elapsed);
    if (due.length > 0) {
      this.timers = this.timers.filter((t) => t.at > this.elapsed);
      for (const t of due) t.run();
    }
    this.sinceRules += dt;
    if (this.sinceRules >= 0.3) {
      this.sinceRules = 0;
      this.rules();
    }
    this.sincePublish += dt;
    if (this.sincePublish >= 1) {
      this.drift();
      this.publish();
    }
  }

  // --- what the owner can do -------------------------------------------------

  /** Presenter's cue: starts one scripted hazard. */
  trigger(kind: ScriptedKind) {
    const def = SCRIPTED[kind];
    if (this.incidents.some((i) => i.kind === kind && i.status !== "close")) return;
    if (kind === "apres-fermeture") this.setNight(true);
    const incident = this.raiseScripted(kind);
    // Seconds count for a critical alert: the closest qualified person is told straight away.
    if (def.severity === "critique") {
      this.after(2.5, () => {
        const live = this.incident(incident.id);
        const best = live?.status === "ouverte" ? this.nearest(live) : undefined;
        if (live && best) this.respond(live.id, best.def.id, true);
      });
    }
    this.publish();
  }

  /** Plays one danger from its first second, with or without the AI. Starts from a fresh day. */
  startDrill(kind: DrillKind, ai: boolean) {
    const def = DRILLS.find((d) => d.kind === kind)!;
    this.setup();
    this.runSpeed = REAL_RUN;
    this.frozen = true;
    this.incidents = [];
    const incident = this.raiseScripted(kind);
    const seen = ai ? def.sees : def.notices;
    const told = seen + (ai ? 1 : def.warns);
    this.drill = { kind, ai, t: 0, marks: { debut: 0 }, incidentId: incident.id };
    this.after(seen, () => this.mark("repere"));
    this.after(told, () => {
      const live = this.incident(incident.id);
      const best = live ? this.nearest(live) : undefined;
      if (live && best) this.respond(live.id, best.def.id, ai);
      this.mark("alerte");
    });
    this.publish();
  }

  /** Staffing test: who is on the team, and how many visitors come. */
  startStaffing() {
    this.setup();
    this.staffing = true;
    this.frozen = true;
    this.incidents = [];
    this.publish();
  }
  setPresent(workerId: string, present: boolean) {
    const w = this.worker(workerId);
    if (!w) return;
    w.off = !present;
    this.ignored.clear();
    this.publish();
  }
  /** Calls in one more lifeguard, at the pool that needs it most unless one is given. */
  addGuard(zoneId?: PoolId): boolean {
    const extras = this.workers.filter((w) => w.extra);
    if (!this.staffing || extras.length >= MAX_EXTRA) return false;
    const short = (c: Coverage) => c.needed - c.guards;
    const post = zoneId ?? this.coverage().sort((a, b) => short(b) - short(a))[0]!.zoneId;
    let n = 1;
    while (this.worker(`renfort-${n}`)) n++;
    const w = this.recruit(reinforcement(n, post), { x: 0, z: 0 });
    w.extra = true;
    Object.assign(w, this.spotIn(post, w));
    this.workers = [...this.workers, w];
    this.ignored.clear();
    this.publish();
    return true;
  }
  /** Only someone added by `addGuard`; the hotel's own team is ticked off instead. */
  removeGuard(workerId: string) {
    if (!this.worker(workerId)?.extra) return;
    this.workers = this.workers.filter((w) => w.def.id !== workerId);
    this.ignored.clear();
    this.publish();
  }
  setVisitors(total: number) {
    const base = POOL_IDS.reduce((n, id) => n + BASE_SWIMMERS[id], 0) + DRY_VISITORS;
    for (const id of POOL_IDS) this.swimmers[id] = Math.round((BASE_SWIMMERS[id] * total) / base);
    this.ignored.clear();
    this.publish();
  }

  /** Plays one staff scene from its beginning. Starts from a fresh day. */
  startGap(kind: GapKind) {
    const def = gapOf(kind);
    this.setup();
    this.frozen = true;
    this.incidents = [];
    if (def.clock) this.clock = def.clock;
    const w = this.worker(def.workerId)!;
    const [start, ...path] = def.path;
    Object.assign(w, start);
    w.zoneId = zoneAt(w);
    w.path = path.map((p) => ({ ...p }));
    w.moving = path.length > 0;
    if (!def.alert) w.task = { kind: "breach" };
    this.gap = {
      kind,
      workerId: def.workerId,
      t: 0,
      marks: { debut: 0 },
      incidentId: null,
      on: true,
      outcome: null,
      standInId: null,
    };
    this.publish();
  }

  /** Who can take over the post in the staff scene without leaving another one empty. */
  standIn(): LiveWorker | undefined {
    const w = this.gap && this.worker(this.gap.workerId);
    return w ? this.spares(w.def.job, w.post, this.coverage())[0] : undefined;
  }

  /** The stand-in takes the post; the employee takes theirs, or goes home if they were leaving. */
  replaceStray() {
    const g = this.gap;
    const by = this.standIn();
    if (!g?.incidentId || g.outcome || !by) return;
    const w = this.worker(g.workerId)!;
    const freed = by.post;
    this.decide(g, "remplace");
    g.standInId = by.def.id;
    this.patch(g.incidentId, {
      status: "en-cours",
      note: `Vous avez envoyé ${by.def.name} ${ZONES[w.post].toName}`,
    });
    this.cover(by.def.id, w.post);
    if (g.kind === "depart") this.leaveSite(w);
    else {
      if (!this.allowed(w).includes(freed)) w.granted.push(freed);
      w.post = freed;
      w.task = { kind: "return" };
      this.send(w, freed, this.spotIn(freed, w), WALK);
    }
    this.publish();
  }

  /** The owner accepts the situation, when it can be accepted. */
  allowStray() {
    const g = this.gap;
    if (!g?.incidentId || g.outcome || !gapOf(g.kind).allow) return;
    const w = this.worker(g.workerId)!;
    this.decide(g, "autorise");
    g.marks.fin = g.t;
    if (g.kind === "zone" || g.kind === "interdit") {
      this.allowZone(g.incidentId);
      return;
    }
    const note =
      g.kind === "pause"
        ? `Vous avez accordé 15 min de pause de plus à ${w.def.name}`
        : g.kind === "telephone"
          ? `Vous avez autorisé l’appel de ${w.def.name}`
          : `Vous avez autorisé le départ de ${w.def.name}`;
    this.patch(g.incidentId, { status: "close", note });
    if (g.kind === "depart") this.leaveSite(w);
    else {
      g.on = true;
      if (g.kind === "telephone")
        this.after(15, () => {
          g.on = false;
          this.publish();
        });
    }
    this.publish();
  }

  /** The employee the staff scene is about, once the alert is given and until the owner decides. */
  strays(w: LiveWorker): boolean {
    const g = this.gap;
    return g?.workerId === w.def.id && g.incidentId !== null && g.outcome === null;
  }

  /** Presenter's cue: an employee leaves the zones they may enter (A and B are fine, C is not). */
  triggerBreach(workerId = "walid", zoneId: ZoneId = "technique") {
    const w = this.worker(workerId);
    if (!w || w.off || w.task?.kind === "breach") return;
    w.task = { kind: "breach" };
    this.send(w, zoneId, ZONES[zoneId].spots[0]!, 5.5);
    this.publish();
  }

  /** Presenter's cue: a break that goes on too long. */
  triggerLongBreak() {
    const w = this.worker("mehdi");
    if (!w || this.incidents.some((i) => i.kind === "pause-longue" && i.status !== "close")) return;
    this.clock = Math.max(this.clock, h(14, 52));
    this.raise("pause-longue", {
      title: "Pause qui se prolonge",
      detail: `${w.def.name} est en pause depuis 14 h 05. Sa pause devait finir à 14 h 35.`,
      advice:
        "L’appeler, puis confier le prochain passage du restaurant à quelqu’un d’autre si besoin.",
      severity: "surveiller",
      zoneId: "reception",
      spot: { x: w.x, z: w.z },
      confidence: null,
      jobs: [],
      subjectId: w.def.id,
    });
    this.publish();
  }

  respond(incidentId: string, workerId: string, auto = false) {
    const incident = this.incident(incidentId);
    const w = this.worker(workerId);
    if (!incident || !w || incident.status === "close" || incident.responderId) return;
    w.task = { kind: "respond", incidentId };
    w.breach = null;
    const def = this.scripted(incident);
    if (def?.meet) this.send(w, def.meet.zoneId, def.meet.spot, this.runSpeed);
    else this.send(w, incident.zoneId, this.beside(incident), this.runSpeed);
    for (const id of def?.clears ?? []) this.targets[id] = 0;
    if (incident.kind === "evacuation") this.evacuate(!this.drill || this.drill.ai);
    this.patch(incidentId, {
      status: "en-cours",
      responderId: workerId,
      note: auto
        ? `Alerte envoyée automatiquement à ${w.def.name}`
        : `Vous avez envoyé ${w.def.name}`,
    });
    this.publish();
  }

  /** Move someone to a pool for the day (and open that zone to them). */
  cover(workerId: string, zoneId: ZoneId) {
    const w = this.worker(workerId);
    if (!w) return;
    if (!this.allowed(w).includes(zoneId)) w.granted.push(zoneId);
    w.post = zoneId;
    w.task = { kind: "cover", zoneId };
    this.send(w, zoneId, this.spotIn(zoneId, w), 6);
    this.publish();
  }

  recall(workerId: string) {
    const w = this.worker(workerId);
    if (!w) return;
    const g = this.gap;
    const staged = g?.workerId === workerId && g.incidentId && !g.outcome ? g : null;
    if (staged) this.decide(staged, "rappel");
    for (const i of this.incidents) {
      const own = i.kind === "hors-zone" || i.id === staged?.incidentId;
      if (own && i.subjectId === workerId && i.status !== "close") {
        this.patch(i.id, { status: "en-cours", note: `Vous avez rappelé ${w.def.name}` });
      }
    }
    w.task = { kind: "return" };
    this.send(w, w.post, this.pick(ZONES[w.post].spots), 6);
    this.publish();
  }

  /** Accept the breach: this zone is now allowed for this person. */
  allowZone(incidentId: string) {
    const incident = this.incident(incidentId);
    const w = incident?.subjectId ? this.worker(incident.subjectId) : undefined;
    if (!incident || !w) return;
    w.granted.push(incident.zoneId);
    w.breach = null;
    w.task = null;
    w.wait = 12;
    this.patch(incidentId, {
      status: "close",
      note: `Vous avez autorisé ${ZONES[incident.zoneId].inName} pour ${w.def.name} aujourd’hui`,
    });
    this.publish();
  }

  close(incidentId: string, falseAlarm = false) {
    const incident = this.incident(incidentId);
    if (!incident || incident.status === "close") return;
    this.patch(incidentId, {
      status: "close",
      falseAlarm,
      note: falseAlarm ? "Classée en fausse alerte" : "Clôturée par vous",
    });
    const responder = incident.responderId ? this.worker(incident.responderId) : undefined;
    if (responder) {
      responder.task = { kind: "return" };
      this.send(responder, responder.post, this.pick(ZONES[responder.post].spots), WALK);
    }
    for (const id of this.scripted(incident)?.clears ?? []) this.targets[id] = BASE_SWIMMERS[id];
    if (incident.kind === "evacuation") this.endEvacuation();
    if (incident.kind === "apres-fermeture") this.setNight(false);
    this.publish();
  }

  apply(s: Suggestion) {
    if (s.run.kind === "cover") this.cover(s.run.workerId, s.run.zoneId);
    else if (s.run.kind === "recall") this.recall(s.run.workerId);
    else this.respond(s.run.incidentId, s.run.workerId);
  }

  ignore(suggestionId: string) {
    this.ignored.add(suggestionId);
    this.publish();
  }

  reset() {
    this.setup();
    this.publish();
  }

  /** Qualified people for an alert, closest first. */
  candidates(incident: Incident): { worker: LiveWorker; metres: number }[] {
    return this.workers
      .filter(
        (w) =>
          incident.jobs.includes(w.def.job) &&
          !w.off &&
          w.def.id !== incident.subjectId &&
          w.task?.kind !== "respond" &&
          w.task?.kind !== "breach" &&
          w.breach === null &&
          !this.onBreak(w),
      )
      .map((worker) => ({
        worker,
        metres: Math.round(pathLength(worker, route(worker, incident.zoneId, incident.spot))),
      }))
      .sort((a, b) => a.metres - b.metres);
  }

  // --- internals ------------------------------------------------------------

  private setup() {
    this.rand = rng(7);
    this.clock = DEMO_START;
    this.night = false;
    this.elapsed = 0;
    this.timers = [];
    this.ignored.clear();
    this.seq = 0;
    this.swimmers = { ...BASE_SWIMMERS };
    this.targets = {};
    this.flow = 0;
    this.guests = [];
    this.doorFree.clear();
    this.drill = null;
    this.gap = null;
    this.settled = 0;
    this.runSpeed = RUN;
    this.frozen = false;
    this.staffing = false;
    const taken = new Map<ZoneId, number>();
    this.workers = EMPLOYEES.map((def) => {
      const n = taken.get(def.home) ?? 0;
      taken.set(def.home, n + 1);
      const spots = ZONES[def.home].spots;
      const spot = spots[n % spots.length]!;
      return this.recruit(def, { x: spot.x + (n >= spots.length ? 1.6 : 0), z: spot.z });
    });
    this.incidents = [];
    const absent = this.workers.find((w) => w.def.absent);
    if (absent) {
      this.raise("absence", {
        title: "Employé absent",
        detail: `${absent.def.name} devait commencer à 14 h et n’a été vu nulle part.`,
        advice: "L’appeler. Rania Khelifi peut tenir la salle seule jusqu’à 19 h.",
        severity: "surveiller",
        zoneId: absent.def.home,
        spot: ZONES[absent.def.home].spots[2]!,
        confidence: null,
        jobs: [],
        subjectId: absent.def.id,
        at: h(14, 15),
      });
    }
  }

  private recruit(def: Employee, at: Vec): LiveWorker {
    return {
      def,
      x: at.x,
      z: at.z,
      heading: 0,
      moving: false,
      path: [],
      speed: WALK,
      wait: 4 + this.rand() * 14,
      round: 0,
      task: null,
      zoneId: def.home,
      breach: null,
      granted: [],
      post: def.home,
      segments: def.day.map((s) => ({ ...s })),
      penalty: 0,
      off: def.absent === true,
      extra: false,
    };
  }

  private after(seconds: number, run: () => void) {
    this.timers.push({ at: this.elapsed + seconds, run });
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rand() * list.length)]!;
  }

  /** Somewhere to stand in a zone. In the staffing test, never where someone else already is. */
  private spotIn(zoneId: ZoneId, self: LiveWorker): Vec {
    const { spots, pool } = ZONES[zoneId];
    if (!this.staffing) return this.pick(spots);
    const taken = this.workers
      .filter((w) => w !== self && !w.off)
      .map((w): Vec => w.path.at(-1) ?? w);
    const dry = (p: Vec) =>
      !pool ||
      p.x < pool.rect.x0 - 0.6 ||
      p.x > pool.rect.x1 + 0.6 ||
      p.z < pool.rect.z0 - 0.6 ||
      p.z > pool.rect.z1 + 0.6;
    const free = (list: readonly Vec[]) =>
      list.filter(
        (p) =>
          zoneAt(p) === zoneId &&
          dry(p) &&
          taken.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 1.3),
      );
    const usual = free(spots);
    if (usual.length > 0) return this.pick(usual);
    const beside = free(
      [1.6, -1.6, 3.2, -3.2].flatMap((d) =>
        spots.flatMap((s) => [
          { x: s.x + d, z: s.z },
          { x: s.x, z: s.z + d },
        ]),
      ),
    );
    return beside[0] ?? this.pick(spots);
  }

  private incident(id: string) {
    return this.incidents.find((i) => i.id === id);
  }

  private allowed(w: LiveWorker): ZoneId[] {
    return [...w.def.allowed, ...w.granted];
  }

  private onBreak(w: LiveWorker): boolean {
    return (
      w.def.onBreakUntil !== undefined && w.task === null && w.segments.at(-1)?.kind === "pause"
    );
  }

  private nearest(incident: Incident): LiveWorker | undefined {
    return this.candidates(incident)[0]?.worker;
  }

  /** Next to the scene of the alert, on the side of the walking lane. */
  private beside(incident: Incident): Vec {
    const lane = ZONES[incident.zoneId].lane;
    const dz = lane > incident.spot.z ? 1.4 : -1.4;
    return { x: incident.spot.x + 1.3, z: incident.spot.z + dz };
  }

  private setNight(night: boolean) {
    this.night = night;
    this.targets = {};
    this.clock = night ? h(20, 12) : h(15);
    this.swimmers = night
      ? { "grand-bassin": 0, toboggans: 0, "bassin-enfants": 0, riviere: 0 }
      : { "grand-bassin": 55, toboggans: 24, "bassin-enfants": 33, riviere: 30 };
  }

  private raise(
    kind: IncidentKind,
    data: Omit<Incident, "id" | "kind" | "status" | "log" | "at"> & { at?: number },
  ): Incident {
    const at = data.at ?? this.clock;
    const incident: Incident = {
      ...data,
      id: `a${++this.seq}`,
      kind,
      at,
      status: "ouverte",
      log: [
        {
          at,
          text:
            data.confidence === null
              ? "Règle déclenchée"
              : `Repéré par ${ZONES[data.zoneId].camera}`,
        },
      ],
    };
    this.incidents = [incident, ...this.incidents];
    return incident;
  }

  private scripted(incident: Incident) {
    return incident.kind in SCRIPTED ? SCRIPTED[incident.kind as ScriptedKind] : undefined;
  }

  private raiseScripted(kind: ScriptedKind): Incident {
    const { title, detail, advice, severity, zoneId, spot, confidence, jobs, trace } =
      SCRIPTED[kind];
    const incident = this.raise(kind, {
      title,
      detail,
      advice,
      severity,
      zoneId,
      spot,
      confidence,
      jobs,
    });
    if (!trace) return incident;
    const seen = trace.map((t) => ({
      at: incident.at - t.ago,
      text: `${ZONES[t.zoneId].camera} : ${t.text}`,
    }));
    this.incidents = this.incidents.map((i) =>
      i.id === incident.id ? { ...i, log: [...seen, ...i.log] } : i,
    );
    return incident;
  }

  /** Zones in red on the plan: closed by an alert or, in the staffing test, under-staffed. */
  flaggedZones(): ZoneId[] {
    if (this.staffing) {
      return this.coverage()
        .filter((c) => c.state === "manque" || c.state === "vide")
        .map((c) => c.zoneId);
    }
    if (this.gap) {
      if (this.gap.incidentId === null) return [];
      const empty = this.coverage().filter((c) => c.state === "vide");
      return empty.map((c) => c.zoneId);
    }
    if (this.drill && this.drill.marks.alerte === undefined) return [];
    return this.incidents
      .filter((i) => i.status !== "close" && i.status !== "ouverte")
      .flatMap((i) => this.scripted(i)?.closes ?? []);
  }

  // --- pools, evacuation, drills ---------------------------------------------

  /** Pools empty (or fill up again) a few people at a time. */
  private movePools(dt: number) {
    this.flow += dt * 1.6;
    const n = Math.floor(this.flow);
    if (n === 0) return;
    this.flow -= n;
    for (const id of POOL_IDS) {
      const target = this.targets[id];
      if (target === undefined) continue;
      const now = this.swimmers[id];
      this.swimmers[id] = now > target ? Math.max(target, now - n) : Math.min(target, now + n);
      if (target > 0 && this.swimmers[id] === target) delete this.targets[id];
    }
  }

  private evacuate(guided: boolean) {
    const crowd: [ZoneId, number][] = [
      ["restaurant", 36],
      ["chambres", 14],
      ["reception", 10],
      ["spa", 8],
    ];
    const lawn = () => ({
      x: ASSEMBLY.x0 + this.rand() * (ASSEMBLY.x1 - ASSEMBLY.x0),
      z: ASSEMBLY.z0 + this.rand() * (ASSEMBLY.z1 - ASSEMBLY.z0),
    });
    this.guests = crowd.flatMap(([zoneId, count]) => {
      const { rect, door } = ZONES[zoneId];
      return Array.from({ length: count }, (_, i): Guest => {
        const corridor = zoneId === "chambres";
        const x = corridor
          ? door.x + (this.rand() - 0.5) * 3
          : rect.x0 + 1.5 + this.rand() * (rect.x1 - rect.x0 - 3);
        const z = rect.z0 + 1.5 + this.rand() * (rect.z1 - rect.z0 - 3);
        // Nobody tells them the emergency exit is blocked: some walk there first, then turn back.
        const detour = !guided && zoneId === "restaurant" && i < 14;
        const out = evacuationRoute({ x, z }, lawn());
        return {
          x,
          z,
          path: detour ? [{ x: -19.6, z: -10 }, ...out] : out,
          speed: 1.4 + this.rand() * 0.5,
          wait: this.rand() * (guided ? 5 : 16),
          door,
          state: "dedans",
          detour,
        };
      });
    });
    for (const w of this.workers) {
      if (w.off || w.task?.kind === "respond" || !w.zoneId || ZONES[w.zoneId].side !== "hotel")
        continue;
      w.task = { kind: "leave" };
      w.path = evacuationRoute(w, lawn());
      w.speed = 2.2;
      w.moving = true;
    }
  }

  private endEvacuation() {
    this.guests = [];
    for (const w of this.workers) {
      if (w.task?.kind !== "leave") continue;
      w.task = { kind: "return" };
      this.send(w, w.post, this.pick(ZONES[w.post].spots), WALK);
    }
  }

  private moveGuests(dt: number) {
    for (const g of this.guests) {
      if (g.state === "sauf") continue;
      if (g.wait > 0) {
        g.wait -= dt;
        continue;
      }
      const next = g.path[0];
      if (!next) {
        g.state = "sauf";
        continue;
      }
      const dx = next.x - g.x;
      const dz = next.z - g.z;
      const dist = Math.hypot(dx, dz);
      const step = g.speed * dt;
      if (dist > step) {
        g.x += (dx / dist) * step;
        g.z += (dz / dist) * step;
        continue;
      }
      if (next === g.path[0] && next.x === g.door.x && next.z === g.door.z) {
        // A door lets one person through at a time.
        const free = this.doorFree.get(g.door.x) ?? 0;
        if (this.elapsed < free) continue;
        this.doorFree.set(g.door.x, this.elapsed + 0.75);
        g.state = "dehors";
      }
      g.x = next.x;
      g.z = next.z;
      g.path.shift();
      if (g.detour) {
        g.detour = false;
        g.wait = 7; // finds the boxes in front of the exit
      }
    }
  }

  private mark(step: DrillStep) {
    if (!this.drill || this.drill.marks[step] !== undefined) return;
    this.drill.marks[step] = this.drill.t;
    this.publish();
  }

  /** Watches a drill until everyone is safe. */
  private followDrill() {
    const { drill } = this;
    if (!drill || drill.marks.alerte === undefined || drill.marks.fin !== undefined) return;
    if (drill.kind === "evacuation") {
      if (this.guests.length === 0) return;
      if (this.guests.every((g) => g.state !== "dedans")) this.mark("arrivee");
      if (this.guests.every((g) => g.state === "sauf")) this.mark("fin");
      return;
    }
    const incident = this.incident(drill.incidentId);
    if (incident?.status === "sur-place") this.mark("arrivee");
    const arrived = drill.marks.arrivee;
    const emptied = (SCRIPTED[drill.kind].clears ?? []).every((id) => this.swimmers[id] === 0);
    if (arrived !== undefined && drill.t >= arrived + 8 && emptied) this.mark("fin");
  }

  // --- staff scenes ----------------------------------------------------------

  private decide(g: Gap, outcome: NonNullable<Gap["outcome"]>) {
    g.outcome = outcome;
    g.marks.decision = g.t;
    g.on = false;
  }

  private leaveSite(w: LiveWorker) {
    w.task = { kind: "leave" };
    w.path = [{ x: -66, z: w.z }];
    w.speed = WALK;
    w.moving = true;
  }

  /** Raises the alert of a staff scene, then watches it until the post is held again. */
  private followGap(dt: number) {
    const g = this.gap;
    if (!g) return;
    const w = this.worker(g.workerId)!;
    if (w.task?.kind === "leave" && w.path.length === 0 && !w.off) {
      w.off = true;
      this.publish();
    }
    if (g.marks.fin !== undefined) return;
    g.t += dt;
    if (g.incidentId === null) {
      const { alert, severity } = gapOf(g.kind);
      let raised = this.incidents.find((i) => i.subjectId === g.workerId);
      if (alert && w.path.length === 0) {
        this.settled += dt;
        if (this.settled >= alert.after) {
          const { kind, title, detail, advice, zoneId, spot, confidence } = alert;
          raised = this.raise(kind, {
            title,
            detail,
            advice,
            severity,
            zoneId,
            spot,
            confidence,
            jobs: [],
            subjectId: g.workerId,
          });
        }
      }
      if (!raised) return;
      g.incidentId = raised.id;
      g.marks.alerte = g.t;
      this.publish();
      return;
    }
    if (!g.outcome) return;
    const awaited = g.outcome === "remplace" ? this.worker(g.standInId!)! : w;
    if (awaited.task !== null) return;
    g.marks.fin = g.t;
    this.patch(g.incidentId, {
      status: "close",
      note:
        g.outcome === "remplace"
          ? `${awaited.def.name} a pris la relève`
          : `${w.def.name} a repris son poste`,
    });
    this.publish();
  }

  private patch(id: string, change: Partial<Incident> & { note?: string }) {
    const { note, ...rest } = change;
    this.incidents = this.incidents.map((i) =>
      i.id === id
        ? { ...i, ...rest, log: note ? [...i.log, { at: this.clock, text: note }] : i.log }
        : i,
    );
  }

  private send(w: LiveWorker, zoneId: ZoneId, spot: Vec, speed: number) {
    w.path = route(w, zoneId, spot);
    w.speed = speed;
    w.wait = 0;
    w.moving = true;
  }

  private move(w: LiveWorker, dt: number) {
    if (w.off) return;
    let budget = w.speed * dt;
    while (budget > 0 && w.path.length > 0) {
      const next = w.path[0]!;
      const dx = next.x - w.x;
      const dz = next.z - w.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.01) w.heading = Math.atan2(dx, dz);
      if (dist <= budget) {
        w.x = next.x;
        w.z = next.z;
        w.path.shift();
        budget -= dist;
        if (w.path.length === 0) this.arrived(w);
      } else {
        w.x += (dx / dist) * budget;
        w.z += (dz / dist) * budget;
        budget = 0;
      }
    }
    w.moving = w.path.length > 0;
    if (
      w.moving ||
      w.task?.kind === "respond" ||
      w.task?.kind === "breach" ||
      w.task?.kind === "leave" ||
      (this.gap?.on && this.gap.workerId === w.def.id)
    )
      return;
    if (this.onBreak(w)) return;
    w.wait -= dt;
    if (w.wait > 0) return;
    const rounds = w.post === w.def.home ? w.def.rounds : [w.post];
    w.round = (w.round + 1) % rounds.length;
    const zoneId = rounds[w.round]!;
    this.send(w, zoneId, this.spotIn(zoneId, w), WALK);
  }

  private arrived(w: LiveWorker) {
    w.wait = 8 + this.rand() * 16;
    const task = w.task;
    if (task?.kind === "respond") {
      this.patch(task.incidentId, { status: "sur-place", note: `${w.def.name} est sur place` });
      this.after(6, () => {
        const live = this.incident(task.incidentId);
        if (live?.status === "sur-place") {
          this.patch(task.incidentId, { note: "Situation maîtrisée, vous pouvez clôturer" });
          this.publish();
        }
      });
      this.publish();
      return;
    }
    if (task?.kind === "cover" || task?.kind === "return") w.task = null;
  }

  private rules() {
    let changed = false;
    for (const w of this.workers) {
      if (w.off) continue;
      const zoneId = zoneAt(w);
      const mission = w.task?.kind === "respond" || w.task?.kind === "leave";
      const forbidden = zoneId !== null && !mission && !this.allowed(w).includes(zoneId);
      if (forbidden && w.breach !== zoneId && w.task?.kind !== "return") {
        w.breach = zoneId;
        w.penalty += 6;
        const zone = ZONES[zoneId];
        const names = w.def.allowed.map((id) => ZONES[id].name.toLowerCase());
        this.raise("hors-zone", {
          title: "Employé hors de sa zone",
          detail: `${w.def.name} se trouve dans une zone non autorisée : ${zone.name.toLowerCase()}. Zones autorisées : ${names.join(", ")}.`,
          advice: zone.restricted
            ? "Rappeler cette personne : cette zone contient des produits dangereux."
            : "Rappeler cette personne à son poste, ou autoriser la zone pour aujourd’hui.",
          severity: zone.restricted ? "urgent" : "surveiller",
          zoneId,
          spot: ZONES[zoneId].spots[0]!,
          confidence: 96,
          jobs: [],
          subjectId: w.def.id,
        });
        changed = true;
      }
      if (w.breach && zoneId !== w.breach) {
        w.breach = null;
        for (const i of this.incidents) {
          if (i.kind === "hors-zone" && i.subjectId === w.def.id && i.status !== "close") {
            this.patch(i.id, { status: "close", note: `${w.def.name} a quitté la zone` });
          }
        }
        changed = true;
      }
      if (zoneId !== w.zoneId) {
        w.zoneId = zoneId;
        changed = true;
      }
      this.log(w);
    }
    for (const c of this.coverage()) {
      const open = this.incidents.find(
        (i) => i.kind === "couverture" && i.zoneId === c.zoneId && i.status !== "close",
      );
      const leftByOne = this.workers.some(
        (w) => w.def.job === "maitre-nageur" && w.post === c.zoneId && w.breach !== null,
      );
      if (c.state === "vide" && !open && leftByOne) {
        const zone = ZONES[c.zoneId];
        this.raise("couverture", {
          title: "Bassin sans maître-nageur",
          detail: `${zone.name} : ${c.swimmers} baigneurs et plus personne pour les surveiller.`,
          advice: "Envoyer un maître-nageur tout de suite, ou faire sortir les baigneurs.",
          severity: "critique",
          zoneId: c.zoneId,
          spot: zone.spots[2] ?? zone.spots[0]!,
          confidence: null,
          jobs: ["maitre-nageur"],
        });
        changed = true;
      } else if (open && c.guards > 0) {
        this.patch(open.id, {
          status: "close",
          note: "Un maître-nageur surveille de nouveau le bassin",
        });
        const responder = open.responderId ? this.worker(open.responderId) : undefined;
        if (responder?.task?.kind === "respond") {
          responder.task = null;
          responder.post = c.zoneId;
          if (!this.allowed(responder).includes(c.zoneId)) responder.granted.push(c.zoneId);
        }
        changed = true;
      }
    }
    if (changed) this.publish();
  }

  /** Keeps the day's timeline up to date. */
  private log(w: LiveWorker) {
    const last = w.segments.at(-1);
    if (!last) return;
    const kind: Segment["kind"] = this.onBreak(w)
      ? "pause"
      : w.breach
        ? "hors-zone"
        : w.task?.kind === "respond"
          ? "mission"
          : "poste";
    if (last.kind === kind) last.to = Math.max(last.to, this.clock);
    else
      w.segments.push({
        from: last.to,
        to: Math.max(last.to, this.clock),
        kind,
        zoneId: w.zoneId ?? w.post,
      });
  }

  /** Swimmers come and go a little, so the numbers breathe. */
  private drift() {
    if (this.night || this.frozen) return;
    const base: Record<PoolId, [number, number]> = {
      "grand-bassin": [52, 64],
      toboggans: [21, 29],
      "bassin-enfants": [30, 38],
      riviere: [27, 36],
    };
    for (const id of POOL_IDS) {
      if (this.targets[id] !== undefined || this.rand() > 0.25) continue;
      const [min, max] = base[id];
      const next = this.swimmers[id] + (this.rand() > 0.5 ? 1 : -1);
      this.swimmers[id] = Math.min(max, Math.max(min, next));
    }
  }

  private coverage(): Coverage[] {
    return POOL_IDS.map((zoneId) => {
      const zone = ZONES[zoneId];
      const swimmers = this.swimmers[zoneId];
      const ratio = zone.pool!.ratio;
      const guards = this.workers.filter(
        (w) => w.def.job === "maitre-nageur" && !w.off && zoneAt(w) === zoneId,
      ).length;
      const needed = Math.ceil(swimmers / ratio);
      const state =
        this.night || swimmers === 0
          ? "ferme"
          : guards === 0
            ? "vide"
            : guards < needed
              ? "manque"
              : "ok";
      return { zoneId, swimmers, guards, needed, ratio, state };
    });
  }

  /** People of a trade who can leave their own post for another one, closest first. */
  private spares(job: Job, zoneId: ZoneId, coverage: Coverage[]): LiveWorker[] {
    const metres = (w: LiveWorker) => pathLength(w, route(w, zoneId, ZONES[zoneId].spots[0]!));
    return this.workers
      .filter((w) => {
        if (w.def.job !== job || w.off || w.task || w.breach || w.post === zoneId) return false;
        const own = coverage.find((o) => o.zoneId === w.post);
        return !own || own.guards > own.needed;
      })
      .sort((a, b) => metres(a) - metres(b));
  }

  private suggestions(coverage: Coverage[]): Suggestion[] {
    const out: Suggestion[] = [];
    for (const i of this.incidents) {
      if (i.status !== "ouverte") continue;
      if (i.kind === "hors-zone" && i.subjectId) {
        const w = this.worker(i.subjectId)!;
        out.push({
          id: `rappel-${i.id}`,
          title: `Rappeler ${w.def.name} ${ZONES[w.post].toName}`,
          why: `Cette personne se trouve dans une zone non autorisée : ${ZONES[i.zoneId].name.toLowerCase()}.`,
          action: "Rappeler",
          severity: i.severity,
          run: { kind: "recall", workerId: w.def.id },
        });
      } else if (i.jobs.length > 0) {
        const best = this.candidates(i)[0];
        if (best) {
          out.push({
            id: `envoi-${i.id}`,
            title: `Envoyer ${best.worker.def.name} ${ZONES[i.zoneId].toName}`,
            why: `${i.title}. C’est la personne qualifiée la plus proche, à ${best.metres} m.`,
            action: "Envoyer",
            severity: i.severity,
            run: { kind: "respond", incidentId: i.id, workerId: best.worker.def.id },
          });
        }
      }
    }
    for (const c of coverage) {
      if (c.state !== "manque" && c.state !== "vide") continue;
      // An open alert already asks for someone here.
      if (
        this.incidents.some(
          (i) => i.kind === "couverture" && i.zoneId === c.zoneId && i.status !== "close",
        )
      )
        continue;
      const zone = ZONES[c.zoneId];
      const coming = this.workers.some(
        (w) =>
          w.def.job === "maitre-nageur" && !w.off && w.post === c.zoneId && zoneAt(w) !== c.zoneId,
      );
      if (coming) continue;
      const spare = this.spares("maitre-nageur", c.zoneId, coverage)[0];
      if (!spare) continue;
      out.push({
        id: `renfort-${c.zoneId}`,
        title: `Envoyer ${spare.def.name} ${zone.toName}`,
        why: `${c.swimmers} baigneurs pour ${c.guards} maître${c.guards > 1 ? "s" : ""}-nageur${c.guards > 1 ? "s" : ""}. Il en faut ${c.needed} avec votre règle d’un pour ${c.ratio}.`,
        action: "Envoyer",
        severity: "urgent",
        run: { kind: "cover", workerId: spare.def.id, zoneId: c.zoneId },
      });
    }
    return out
      .filter((s) => !this.ignored.has(s.id))
      .sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
  }

  private status(w: LiveWorker): WorkerStatus {
    if (w.off) return "absent";
    if (w.breach) return "hors-zone";
    if (this.strays(w)) return "ecart";
    if (w.task?.kind === "respond") return "en-mission";
    if (this.onBreak(w)) return "pause";
    if (w.zoneId === null || w.task?.kind === "cover" || w.task?.kind === "return")
      return "en-route";
    return "en-poste";
  }

  private build(): Snapshot {
    const coverage = this.coverage();
    return {
      clock: this.clock,
      night: this.night,
      workers: this.workers.map((w) => {
        const zoneScore = Math.max(0, w.def.score.zones - w.penalty);
        return {
          id: w.def.id,
          name: w.def.name,
          title: w.def.title,
          status: this.status(w),
          zoneId: w.off ? null : w.zoneId,
          post: w.post,
          allowed: this.allowed(w),
          segments: w.segments.map((s) => ({ ...s })),
          score: w.def.score.punctuality + zoneScore + w.def.score.tasks,
          zoneScore,
          extra: w.extra,
        };
      }),
      incidents: this.incidents,
      coverage,
      suggestions: this.suggestions(coverage),
      visitors:
        POOL_IDS.reduce((n, id) => n + this.swimmers[id], 0) + (this.night ? 0 : DRY_VISITORS),
      drill: this.drill ? { ...this.drill, marks: { ...this.drill.marks } } : null,
      gap: this.gap ? { ...this.gap, marks: { ...this.gap.marks } } : null,
      evacuation:
        this.guests.length === 0
          ? null
          : {
              inside: this.guests.filter((g) => g.state === "dedans").length,
              walking: this.guests.filter((g) => g.state === "dehors").length,
              safe: this.guests.filter((g) => g.state === "sauf").length,
            },
    };
  }

  private publish() {
    this.sincePublish = 0;
    this.snapshot = this.build();
    for (const l of this.listeners) l();
  }
}

/** How long a drill takes, computed by playing it at full speed out of sight. */
export function drillTimes(kind: DrillKind, ai: boolean): Drill["marks"] {
  const s = new Sim();
  s.startDrill(kind, ai);
  for (let i = 0; i < 12_000 && s.drill?.marks.fin === undefined; i++) s.step(0.1);
  return s.drill?.marks ?? {};
}

/** One simulation per browser tab: it survives moving between pages. */
export const sim = new Sim();
