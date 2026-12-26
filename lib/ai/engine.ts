import { DEMO_START, EMPLOYEES, h, type Employee, type Segment } from "./cast";
import {
  SCRIPTED,
  severityRank,
  type Incident,
  type IncidentKind,
  type ScriptedKind,
  type Severity,
} from "./incidents";
import {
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
  "en-poste" | "en-route" | "en-mission" | "pause" | "absent" | "hors-zone";

type Task =
  | { kind: "respond"; incidentId: string }
  | { kind: "cover"; zoneId: ZoneId }
  | { kind: "breach" }
  | { kind: "return" }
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
};

const CLOCK_RATE = 5 / 60; // one real second = five simulated seconds, in minutes
const WALK = 3;
const RUN = 8;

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

export class Sim {
  workers: LiveWorker[] = [];
  incidents: Incident[] = [];
  clock = DEMO_START;
  night = false;
  swimmers: Record<PoolId, number> = {
    "grand-bassin": 58,
    toboggans: 26,
    "bassin-enfants": 34,
    riviere: 31,
  };

  private rand = rng(7);
  private listeners = new Set<() => void>();
  private last: number | null = null;
  private sinceRules = 0;
  private sincePublish = 0;
  private seq = 0;
  private ignored = new Set<string>();
  private timers: { at: number; run: () => void }[] = [];
  private elapsed = 0;
  private snapshot: Snapshot;

  constructor() {
    this.setup();
    this.snapshot = this.build();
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
    let dt = Math.min((nowMs - this.last) / 1000, 1.2);
    if (dt <= 0) return;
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
    for (const w of this.workers) this.move(w, dt);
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
    const incident = this.raise(kind, {
      title: def.title,
      detail: def.detail,
      advice: def.advice,
      severity: def.severity,
      zoneId: def.zoneId,
      spot: def.spot,
      confidence: def.confidence,
      jobs: def.jobs,
    });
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

  /** Presenter's cue: an employee leaves the zones they may enter (A and B are fine, C is not). */
  triggerBreach(workerId = "walid", zoneId: ZoneId = "technique") {
    const w = this.worker(workerId);
    if (!w || w.def.absent || w.task?.kind === "breach") return;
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
    this.send(w, incident.zoneId, this.beside(incident), RUN);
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
    this.send(w, zoneId, this.pick(ZONES[zoneId].spots), 6);
    this.publish();
  }

  recall(workerId: string) {
    const w = this.worker(workerId);
    if (!w) return;
    for (const i of this.incidents) {
      if (i.kind === "hors-zone" && i.subjectId === workerId && i.status !== "close") {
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
          !w.def.absent &&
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
    this.swimmers = { "grand-bassin": 58, toboggans: 26, "bassin-enfants": 34, riviere: 31 };
    const taken = new Map<ZoneId, number>();
    this.workers = EMPLOYEES.map((def) => {
      const n = taken.get(def.home) ?? 0;
      taken.set(def.home, n + 1);
      const spots = ZONES[def.home].spots;
      const spot = spots[n % spots.length]!;
      return {
        def,
        x: spot.x + (n >= spots.length ? 1.6 : 0),
        z: spot.z,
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
      };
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

  private after(seconds: number, run: () => void) {
    this.timers.push({ at: this.elapsed + seconds, run });
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rand() * list.length)]!;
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
    if (w.def.absent) return;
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
    if (w.moving || w.task?.kind === "respond" || w.task?.kind === "breach") return;
    if (this.onBreak(w)) return;
    w.wait -= dt;
    if (w.wait > 0) return;
    const rounds = w.post === w.def.home ? w.def.rounds : [w.post];
    w.round = (w.round + 1) % rounds.length;
    const zoneId = rounds[w.round]!;
    this.send(w, zoneId, this.pick(ZONES[zoneId].spots), WALK);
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
      if (w.def.absent) continue;
      const zoneId = zoneAt(w);
      const mission = w.task?.kind === "respond";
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
    if (this.night) return;
    const base: Record<PoolId, [number, number]> = {
      "grand-bassin": [52, 64],
      toboggans: [21, 29],
      "bassin-enfants": [30, 38],
      riviere: [27, 36],
    };
    for (const id of POOL_IDS) {
      if (this.rand() > 0.25) continue;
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
        (w) => w.def.job === "maitre-nageur" && !w.def.absent && zoneAt(w) === zoneId,
      ).length;
      const needed = Math.ceil(swimmers / ratio);
      const state = this.night
        ? "ferme"
        : guards === 0
          ? "vide"
          : guards < needed
            ? "manque"
            : "ok";
      return { zoneId, swimmers, guards, needed, ratio, state };
    });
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
      if (c.state !== "manque") continue;
      const zone = ZONES[c.zoneId];
      const coming = this.workers.some(
        (w) => w.def.job === "maitre-nageur" && w.post === c.zoneId && zoneAt(w) !== c.zoneId,
      );
      if (coming) continue;
      const spare = this.workers
        .filter((w) => {
          if (w.def.job !== "maitre-nageur" || w.task || w.breach || w.post === c.zoneId)
            return false;
          const own = coverage.find((o) => o.zoneId === w.post);
          return !own || own.guards > own.needed;
        })
        .sort(
          (a, b) =>
            pathLength(a, route(a, c.zoneId, zone.spots[0]!)) -
            pathLength(b, route(b, c.zoneId, zone.spots[0]!)),
        )[0];
      if (!spare) continue;
      out.push({
        id: `renfort-${c.zoneId}`,
        title: `Envoyer ${spare.def.name} ${zone.toName}`,
        why: `${c.swimmers} baigneurs pour ${c.guards} maître-nageur. Il en faut ${c.needed} avec votre règle d’un pour ${c.ratio}.`,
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
    if (w.def.absent) return "absent";
    if (w.breach) return "hors-zone";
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
          zoneId: w.def.absent ? null : w.zoneId,
          post: w.post,
          allowed: this.allowed(w),
          segments: w.segments.map((s) => ({ ...s })),
          score: w.def.score.punctuality + zoneScore + w.def.score.tasks,
          zoneScore,
        };
      }),
      incidents: this.incidents,
      coverage,
      suggestions: this.suggestions(coverage),
      visitors: POOL_IDS.reduce((n, id) => n + this.swimmers[id], 0) + (this.night ? 0 : 63),
    };
  }

  private publish() {
    this.sincePublish = 0;
    this.snapshot = this.build();
    for (const l of this.listeners) l();
  }
}

/** One simulation per browser tab: it survives moving between pages. */
export const sim = new Sim();
