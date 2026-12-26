import * as THREE from "three";
import type { Gap } from "@/lib/ai/engine";
import { gapOf, type GapKind } from "@/lib/ai/gaps";
import type { Place } from "./dangers";
import { Human, type Wardrobe } from "./people";
import { ACTS, CLIPS, JOINT, type Pose } from "./pose";
import { FLOOR } from "./site";

type Spot3 = readonly [number, number, number];
type Staging = {
  heading: number;
  pose: (t: number) => Pose;
  camera: { from: Spot3; to: Spot3; fov: number };
};

/** How each staff scene looks: posture, direction and camera. The place itself is in lib/ai/gaps. */
const STAGING: Record<GapKind, Staging> = {
  zone: {
    heading: 0.9,
    pose: (t) => CLIPS.wait(t * 0.12),
    camera: { from: [-32, 3.9, 5.8], to: [-36.2, 0.9, 10.2], fov: 38 },
  },
  interdit: {
    heading: Math.PI / 2,
    pose: ACTS.inspect,
    camera: { from: [52, 4, 5.2], to: [57, 0.9, 8.7], fov: 38 },
  },
  bassin: {
    heading: Math.PI / 2,
    pose: (t) => CLIPS.talk(t * 0.22),
    // From the far side of the pool: the children in front, the lifeguard away behind them.
    camera: { from: [10, 7.5, 20], to: [13.4, 0, 6.5], fov: 36 },
  },
  pause: {
    heading: -Math.PI / 2,
    pose: ACTS.coffee,
    camera: { from: [-50.6, 3.5, 11.6], to: [-46.7, 0.8, 7.9], fov: 38 },
  },
  telephone: {
    heading: 0,
    pose: ACTS.texting,
    camera: { from: [9.8, 3.9, -0.8], to: [6.6, 0.9, -7.6], fov: 36 },
  },
  depart: {
    heading: -Math.PI / 2,
    pose: (t) => CLIPS.stand(t * 0.12),
    camera: { from: [-53.2, 4.2, 3.4], to: [-59.3, 1, 0.6], fov: 36 },
  },
};

/** Props and posture for the staff scene under way. The employee is the plan's own figure. */
export class Lapse {
  readonly group = new THREE.Group();
  readonly camera: Staging["camera"];
  private readonly staging: Staging;
  private readonly friend: Human | null = null;
  private readonly prop: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null;

  constructor(
    readonly gap: Gap,
    private readonly subject: Human,
    people: Wardrobe,
  ) {
    this.staging = STAGING[gap.kind];
    this.camera = this.staging.camera;
    this.prop = this.makeProp();
    if (gap.kind === "bassin") {
      const at = gapOf(gap.kind).path.at(-1)!;
      this.friend = new Human(people.Male_Adult_01, {
        avatar: "Male_Adult_01",
        top: "#8fb8cf",
        bottom: "#3b3b46",
      });
      this.friend.group.position.set(at.x + 1.15, FLOOR, at.z);
      this.friend.group.rotation.y = -Math.PI / 2;
      this.group.add(this.friend.group);
    }
  }

  private makeProp() {
    const make = (g: THREE.BufferGeometry, color: string, joint: number, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
      mesh.castShadow = true;
      this.subject.hold(mesh, joint, new THREE.Matrix4().makeTranslation(x, y, z));
      return mesh;
    };
    switch (this.gap.kind) {
      case "telephone":
        return make(
          new THREE.BoxGeometry(0.085, 0.17, 0.014),
          "#11161a",
          JOINT.handR,
          0,
          -0.08,
          0.05,
        );
      case "pause":
        return make(
          new THREE.CylinderGeometry(0.045, 0.035, 0.11, 14),
          "#f4f1ea",
          JOINT.handR,
          0,
          -0.08,
          0.05,
        );
      case "depart":
        return make(
          new THREE.CapsuleGeometry(0.16, 0.24, 4, 12),
          "#1d3a48",
          JOINT.chest,
          0,
          -0.08,
          -0.22,
        );
      default:
        return null;
    }
  }

  /** What the employee does on the spot; null when they are walking or back at work. */
  update(t: number, dt: number, gap: Gap): Place | null {
    this.friend?.update(gap.on ? CLIPS.talk(t * 0.2 + 0.5) : CLIPS.stand(t * 0.1), dt || 1 / 60);
    if (this.prop && gap.kind !== "depart") this.prop.visible = gap.on;
    if (!gap.on) return null;
    const at = gapOf(gap.kind).path.at(-1)!;
    return {
      x: at.x,
      y: FLOOR,
      z: at.z,
      heading: this.staging.heading,
      pose: this.staging.pose(t),
    };
  }

  dispose() {
    this.friend?.dispose();
    if (this.prop) {
      this.subject.release(this.prop);
      this.prop.geometry.dispose();
      this.prop.material.dispose();
    }
    this.group.removeFromParent();
  }
}
