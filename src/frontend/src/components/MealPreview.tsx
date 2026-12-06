import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { hashString } from "../lib/foodColors";
import { createFoodGeometries } from "./meal-preview/foodGeometry";
import { recipeFor, type MatKey, type Part } from "./meal-preview/recipes";

export type PreviewItem = {
    name: string;
    type: string;
    pouring?: boolean;
    pourKey?: string;
    filled?: boolean;
};
export type PreviewMeal = {
    key: string;
    size: string | null;
    items: PreviewItem[];
    pourDrinks?: boolean;
};

type Container = "bowl" | "plate" | "bigPlate" | "small" | "tray";

const CONTAINERS: Record<string, Container> = {
    Bowl: "bowl",
    Plate: "plate",
    "Bigger Plate": "bigPlate",
    "Single Item": "small",
    "Drink/App": "tray",
};

const RADIUS: Record<Container, number> = {
    bowl: 1,
    plate: 1.35,
    bigPlate: 1.6,
    small: 0.75,
    tray: 1.35,
};

const BACKGROUND = "#f5f5f5";
// Darker than the UI's #da291c so that, once lit, it lands on the same red
const PANDA_RED = "#9e150b";
const CELL = 3.6;
const GRAVITY = 18;
const BOUNCE = 0.22;
const FOV = 35;
const VIEW_DIR = new THREE.Vector3(0, 0.66, 0.75).normalize();
const LOOK_AT = new THREE.Vector3(0, 0.2, 0);
const DEG = Math.PI / 180;
const DIVIDER = 0.05;
const FOOD_SCALE = 1.5;
const TRAY = { w: 2.6, d: 1.6, top: 0.076 };

// Inner surface profiles as [radius / R, height]; bowl heights also scale with R
const BOWL_PROFILE = [[0, 0.095], [0.42, 0.11], [0.68, 0.19], [0.86, 0.34], [0.95, 0.52]];
const PLATE_PROFILE = [[0, 0.05], [0.3, 0.056], [0.5, 0.075], [0.7, 0.12], [0.85, 0.185], [0.95, 0.25], [1, 0.28]];
const PLATE_RIM = 0.28;
// Dividers stand nearly as tall as the rim, like a compartment plate
const DIVIDER_TOP = 0.24;
// Highest a pile may rise above the plate, and how high a bowl may be heaped (times R)
const PLATE_PILE = 0.3;
const BOWL_HEAP = 0.72;
// How much of the way from the average ground under a piece up to its highest point it rests
const SETTLE = 0.45;
// Steepest ground a piece will lie along, as a gradient (about 40 degrees). Below the slope of
// the bowl wall, a piece stops following the surface and its downhill edge cuts through it.
const MAX_SLOPE = 0.85;
const UP = new THREE.Vector3(0, 1, 0);

type Region =
    | { kind: "sector"; a0: number; a1: number; r1: number }
    | { kind: "rect"; cx: number; cz: number; w: number; d: number };

type Floor = (x: number, z: number) => number;

// For each food geometry, the vertices that stick out furthest in each of 26 directions.
// Whichever way a piece is turned, its lowest point is one of these, so rotating them finds the
// real underside: a bounding box would hang a corner below a tapered piece and float it.
type Support = Record<string, THREE.Vector3[]>;

type Piece = {
    mesh: THREE.InstancedMesh;
    index: number;
    position: THREE.Vector3;
    targetY: number;
    startY: number;
    delay: number;
    startQ: THREE.Quaternion;
    endQ: THREE.Quaternion;
    scale: THREE.Vector3;
    landed: boolean;
};

type PourEffect = {
    stream: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshPhysicalMaterial>;
    liquid: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshPhysicalMaterial>;
    foam: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshPhysicalMaterial>;
    bubbles: THREE.Mesh<THREE.SphereGeometry, THREE.MeshPhysicalMaterial>[];
    lid: THREE.Group;
    lidParts: THREE.Mesh[];
    x: number;
    z: number;
    baseY: number;
    reduced: boolean;
    pouring: boolean;
    filled: boolean;
    startedAt: number;
};

type ItemNode = {
    group: THREE.Group;
    pieces: Piece[];
    meshes: THREE.InstancedMesh[];
    origin: THREE.Vector2;
    offset: THREE.Vector3;
    born: number;
    removeAt: number;
    pourEffect: PourEffect | null;
    pourKey: string | null;
};

type MealNode = {
    group: THREE.Group;
    container: Container | null;
    containerMesh: THREE.Object3D | null;
    items: Map<string, ItemNode>;
    // Bowl items share one pile so the entree lands on the side; order is the stacking order
    order: string[];
    dyingItems: ItemNode[];
    born: number;
    removeAt: number;
    target: THREE.Vector3;
};

function seeded(seed: number) {
    let a = seed;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const easeOutBack = (t: number) => {
    const c1 = 1.70158;
    return 1 + (c1 + 1) * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

const isBowl = (container: Container) => container === "bowl" || container === "small";

function profileY(points: number[][], r: number) {
    let i = 1;
    while (i < points.length - 1 && r > points[i][0]) i++;
    const [r0, y0] = points[i - 1];
    const [r1, y1] = points[i];
    return y0 + (y1 - y0) * THREE.MathUtils.clamp((r - r0) / (r1 - r0), 0, 1);
}

function floorFor(container: Container): Floor {
    if (container === "tray") return () => TRAY.top;
    const R = RADIUS[container];
    if (isBowl(container)) return (x, z) => profileY(BOWL_PROFILE, Math.hypot(x, z) / R) * R;
    return (x, z) => profileY(PLATE_PROFILE, Math.hypot(x, z) / R);
}

function ceilingFor(container: Container, floor: Floor): Floor {
    if (isBowl(container)) {
        const top = RADIUS[container] * BOWL_HEAP;
        return () => top;
    }
    return (x, z) => floor(x, z) + PLATE_PILE;
}

// A divider running from `from` to `to` along its length, its base following the plate's curve
function dividerGeometry(R: number, from: number, to: number) {
    const steps = 48;
    const base: THREE.Vector2[] = [];
    for (let i = 0; i <= steps; i++) {
        const x = from + ((to - from) * i) / steps;
        const y = profileY(PLATE_PROFILE, Math.abs(x) / R);
        if (y < DIVIDER_TOP - 0.004) base.push(new THREE.Vector2(x, y - 0.012));
    }
    const shape = new THREE.Shape();
    shape.moveTo(base[0].x, DIVIDER_TOP);
    base.forEach((point) => shape.lineTo(point.x, point.y));
    shape.lineTo(base[base.length - 1].x, DIVIDER_TOP);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: DIVIDER - 0.016,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 3,
        curveSegments: 4,
    });
    geo.translate(0, -0.008, -(DIVIDER - 0.016) / 2);
    return geo;
}

function regionsFor(container: Container, items: PreviewItem[]): Region[] {
    const R = RADIUS[container];
    const full = (r: number): Region => ({ kind: "sector", a0: 0, a1: Math.PI * 2, r1: r });
    if (container === "tray") {
        const n = Math.max(items.length, 1);
        const cols = n <= 3 ? n : Math.ceil(n / 2);
        const rows = Math.ceil(n / cols);
        const w = (TRAY.w - 0.2) / cols;
        const d = (TRAY.d - 0.2) / rows;
        return items.map((_, i) => ({
            kind: "rect",
            cx: -(TRAY.w - 0.2) / 2 + w * ((i % cols) + 0.5),
            cz: -(TRAY.d - 0.2) / 2 + d * (Math.floor(i / cols) + 0.5),
            w: w * 0.92,
            d: d * 0.92,
        }));
    }
    if (container === "small") return items.map(() => full(R * 0.74));
    // The side fills the bowl and the entree is heaped in the middle on top of it
    if (container === "bowl") return items.map((item) => full(R * (item.type === "SIDE" ? 0.82 : 0.5)));
    const sideHalf: Region = { kind: "sector", a0: 90 * DEG, a1: 270 * DEG, r1: R * 0.86 };
    const sections = container === "bigPlate" ? [[-90, -30], [-30, 30], [30, 90]] : [[-90, 0], [0, 90]];
    let k = 0;
    return items.map((item) => {
        if (item.type === "SIDE") return sideHalf;
        const [a0, a1] = sections[Math.min(k++, sections.length - 1)];
        return { kind: "sector", a0: a0 * DEG, a1: a1 * DEG, r1: R * 0.86 };
    });
}

const fullCircle = (region: Region) => region.kind === "sector" && region.a1 - region.a0 >= Math.PI * 2 - 1e-6;

const regionArea = (region: Region) =>
    region.kind === "rect" ? region.w * region.d : ((region.a1 - region.a0) / 2) * region.r1 * region.r1;

// Largest circle that fits the region, used to center piles
function incircle(region: Region) {
    if (region.kind === "rect") return { x: region.cx, z: region.cz, r: Math.min(region.w, region.d) / 2 };
    if (fullCircle(region)) return { x: 0, z: 0, r: region.r1 };
    const half = (region.a1 - region.a0) / 2;
    const s = Math.sin(Math.min(half, Math.PI / 2));
    const r = (region.r1 * s) / (1 + s);
    const mid = region.a0 + half;
    const d = half >= Math.PI / 2 ? r : region.r1 / (1 + s);
    return { x: Math.cos(mid) * d, z: Math.sin(mid) * d, r };
}

// Distance from (x, z) to the nearest region edge, or -1 when outside
function edgeDistance(region: Region, x: number, z: number, wall = 0) {
    if (region.kind === "rect") {
        return Math.min(x - (region.cx - region.w / 2), region.cx + region.w / 2 - x, z - (region.cz - region.d / 2), region.cz + region.d / 2 - z);
    }
    const r = Math.hypot(x, z);
    const outer = region.r1 - r;
    if (fullCircle(region)) return outer;
    const t = (((Math.atan2(z, x) - region.a0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const span = region.a1 - region.a0;
    if (t > span) return -1;
    const toRay = (angle: number) => (angle < Math.PI / 2 ? r * Math.sin(angle) : r) - wall;
    return Math.min(outer, toRay(t), toRay(span - t));
}

class HeightField {
    private cells: Float32Array;
    private nx: number;
    private nz: number;
    private minX: number;
    private minZ: number;
    private cell: number;
    private floor: Floor;
    private ceiling: Floor;

    constructor(minX: number, minZ: number, maxX: number, maxZ: number, cell: number, init: Floor, ceiling: Floor) {
        this.minX = minX;
        this.minZ = minZ;
        this.cell = cell;
        this.floor = init;
        this.ceiling = ceiling;
        this.nx = Math.ceil((maxX - minX) / cell) + 1;
        this.nz = Math.ceil((maxZ - minZ) / cell) + 1;
        this.cells = new Float32Array(this.nx * this.nz);
        for (let j = 0; j < this.nz; j++) {
            for (let i = 0; i < this.nx; i++) this.cells[j * this.nx + i] = init(minX + i * cell, minZ + j * cell);
        }
    }

    private each(x: number, z: number, radius: number, visit: (index: number) => void) {
        const r = Math.max(radius, this.cell * 0.5);
        const i0 = Math.max(0, Math.floor((x - r - this.minX) / this.cell));
        const i1 = Math.min(this.nx - 1, Math.ceil((x + r - this.minX) / this.cell));
        const j0 = Math.max(0, Math.floor((z - r - this.minZ) / this.cell));
        const j1 = Math.min(this.nz - 1, Math.ceil((z + r - this.minZ) / this.cell));
        for (let j = j0; j <= j1; j++) {
            for (let i = i0; i <= i1; i++) {
                const dx = this.minX + i * this.cell - x;
                const dz = this.minZ + j * this.cell - z;
                if (dx * dx + dz * dz <= r * r) visit(j * this.nx + i);
            }
        }
    }

    // The dish's own surface, which food may rest on but never sink into
    floorAt(x: number, z: number) {
        return this.floor(x, z);
    }

    // Average height over a small disc, for reading which way the ground falls away
    probe(x: number, z: number, radius: number) {
        let sum = 0;
        let seen = 0;
        this.each(x, z, radius, (index) => {
            sum += this.cells[index];
            seen++;
        });
        return seen ? sum / seen : this.floor(x, z);
    }

    // Reads and writes the whole footprint: a disc, or a line of discs for a long piece,
    // so a noodle rests on everything under its length instead of balancing on its middle.
    // Returns the height its underside rests at.
    place(x: number, z: number, radius: number, rise: number, span = 0, dirX = 0, dirZ = 0) {
        const steps = span > 0 ? Math.min(8, Math.ceil(span / Math.max(radius, this.cell))) : 0;
        const along = (visit: (px: number, pz: number) => void) => {
            for (let k = -steps; k <= steps; k++) {
                const t = steps === 0 ? 0 : (k / steps) * span;
                visit(x + dirX * t, z + dirZ * t);
            }
        };
        let peak = -Infinity;
        let sum = 0;
        let seen = 0;
        along((px, pz) =>
            this.each(px, pz, radius, (index) => {
                const h = this.cells[index];
                if (h > peak) peak = h;
                sum += h;
                seen++;
            }));
        if (!seen) peak = sum = 0;
        // Balancing on the highest crumb under a wide piece reads as floating, so it settles
        // part of the way down toward the average of the ground it covers
        let base = sum / Math.max(seen, 1) + (peak - sum / Math.max(seen, 1)) * SETTLE;
        base = THREE.MathUtils.clamp(base, this.floor(x, z), this.ceiling(x, z));
        // Pieces settle partly into the gaps of the layer below
        const top = base + rise;
        along((px, pz) => this.each(px, pz, radius * 0.8, (index) => (this.cells[index] = Math.max(this.cells[index], top))));
        return base;
    }
}

function fieldFor(container: Container, bounds: [number, number, number, number]) {
    const floor = floorFor(container);
    return new HeightField(bounds[0], bounds[1], bounds[2], bounds[3], 0.022, floor, ceilingFor(container, floor));
}

function regionBounds(region: Region): [number, number, number, number] {
    return region.kind === "rect"
        ? [region.cx - region.w / 2, region.cz - region.d / 2, region.cx + region.w / 2, region.cz + region.d / 2]
        : [-region.r1, -region.r1, region.r1, region.r1];
}

function sample(region: Region, margin: number, rand: () => number, pull: number): [number, number] {
    const center = incircle(region);
    for (let attempt = 0; attempt < 30; attempt++) {
        let x: number;
        let z: number;
        if (region.kind === "rect") {
            x = region.cx + (rand() - 0.5) * region.w;
            z = region.cz + (rand() - 0.5) * region.d;
        } else {
            const r = Math.sqrt(rand()) * region.r1;
            const a = region.a0 + rand() * (region.a1 - region.a0);
            x = Math.cos(a) * r;
            z = Math.sin(a) * r;
        }
        const k = pull * rand();
        x += (center.x - x) * k;
        z += (center.z - z) * k;
        if (edgeDistance(region, x, z, DIVIDER / 2) >= margin) return [x, z];
    }
    return [center.x, center.z];
}

function createAssets() {
    const food = createFoodGeometries();
    const probes: THREE.Vector3[] = [];
    for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
            for (let k = -1; k <= 1; k++) {
                if (i || j || k) probes.push(new THREE.Vector3(i, j, k).normalize());
            }
        }
    }
    const support: Support = {};
    for (const [key, geo] of Object.entries(food)) {
        const pos = geo.attributes.position;
        const picked = new Map<number, THREE.Vector3>();
        for (const dir of probes) {
            let best = Infinity;
            let at = 0;
            for (let i = 0; i < pos.count; i++) {
                const d = pos.getX(i) * dir.x + pos.getY(i) * dir.y + pos.getZ(i) * dir.z;
                if (d < best) {
                    best = d;
                    at = i;
                }
            }
            if (!picked.has(at)) picked.set(at, new THREE.Vector3(pos.getX(at), pos.getY(at), pos.getZ(at)));
        }
        support[key] = [...picked.values()];
    }
    const materials: Record<MatKey, THREE.Material> = {
        food: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
        glossy: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.35 }),
        matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
        leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
        crisp: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
    };
    const ceramic = new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        roughness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        side: THREE.DoubleSide,
    });
    // Tone mapping shifts saturated reds toward orange, so the brand red skips it
    const pandaRed = new THREE.MeshStandardMaterial({ color: PANDA_RED, roughness: 0.4, toneMapped: false });
    const paper = new THREE.MeshStandardMaterial({ color: "#f3e8d0", roughness: 0.95 });
    const containerGeos = new Map<string, THREE.BufferGeometry>();
    const cached = (key: string, build: () => THREE.BufferGeometry) => {
        let geo = containerGeos.get(key);
        if (!geo) {
            geo = build();
            containerGeos.set(key, geo);
        }
        return geo;
    };

    const lathe = (container: Container) =>
        cached(`lathe:${container}`, () => {
            const r = RADIUS[container];
            const points = isBowl(container)
                ? [...BOWL_PROFILE, [0.99, 0.56], [1.0, 0.53], [0.93, 0.36], [0.76, 0.18], [0.52, 0.05], [0.44, 0.03], [0.44, 0], [0, 0]]
                      .map(([x, y]) => new THREE.Vector2(x * r, y * r))
                : [...PLATE_PROFILE, [1.0, PLATE_RIM - 0.02], [0.92, 0.2], [0.75, 0.11], [0.55, 0.045], [0.45, 0.02], [0.44, 0], [0, 0]]
                      .map(([x, y]) => new THREE.Vector2(x * r, y));
            return new THREE.LatheGeometry(points, 96);
        });

    const add = (holder: THREE.Group, mesh: THREE.Mesh) => {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        holder.add(mesh);
        return mesh;
    };

    const containerMesh = (container: Container) => {
        const holder = new THREE.Group();
        const r = RADIUS[container];
        if (container === "tray") {
            const tray = add(holder, new THREE.Mesh(cached("tray", () => new RoundedBoxGeometry(TRAY.w, 0.07, TRAY.d, 3, 0.03)), pandaRed));
            tray.position.y = 0.035;
            const liner = add(holder, new THREE.Mesh(cached("liner", () => new THREE.BoxGeometry(TRAY.w - 0.2, 0.006, TRAY.d - 0.18)), paper));
            liner.position.y = 0.073;
            return holder;
        }
        add(holder, new THREE.Mesh(lathe(container), ceramic));
        const bowl = isBowl(container);
        const rim = add(holder, new THREE.Mesh(
            cached(`rim:${container}`, () => new THREE.TorusGeometry(bowl ? r * 0.985 : r, bowl ? 0.022 : 0.018, 10, 128)),
            pandaRed,
        ));
        rim.rotation.x = Math.PI / 2;
        rim.position.y = bowl ? r * 0.545 : PLATE_RIM - 0.005;
        if (!bowl) {
            // One wall splits the side from the entrees, then spokes give each entree its own section
            const across = add(holder, new THREE.Mesh(cached(`across:${container}`, () => dividerGeometry(r, -r, r)), ceramic));
            across.rotation.y = Math.PI / 2;
            const spokeGeo = cached(`spoke:${container}`, () => dividerGeometry(r, 0, r));
            for (const degrees of container === "bigPlate" ? [-30, 30] : [0]) {
                const spoke = add(holder, new THREE.Mesh(spokeGeo, ceramic));
                spoke.rotation.y = -degrees * DEG;
            }
        }
        return holder;
    };

    const dispose = () => {
        Object.values(food).forEach((geo) => geo.dispose());
        Object.values(materials).forEach((material) => material.dispose());
        containerGeos.forEach((geo) => geo.dispose());
        ceramic.dispose();
        pandaRed.dispose();
        paper.dispose();
    };

    return { food, support, materials, containerMesh, dispose };
}

type Assets = ReturnType<typeof createAssets>;

type Spec = { geo: string; mat: MatKey; color: string; position: THREE.Vector3; quaternion: THREE.Quaternion; scale: THREE.Vector3 };

const tmpMatrix = new THREE.Matrix4();
const tmpQuat = new THREE.Quaternion();
const tmpColor = new THREE.Color();
const tmpVec = new THREE.Vector3();
const hidden = new THREE.Vector3(0, 0, 0);

function regionCenter(region: Region) {
    const { x, z } = incircle(region);
    return new THREE.Vector2(x, z);
}

// Lays out an item's pieces on the pile; deterministic, so replaying it rebuilds the same pile
function planItem(item: PreviewItem, region: Region, container: Container, field: HeightField, support: Support): Spec[] {
    const recipe = recipeFor(item.name, item.type);
    const rand = seeded(hashString(item.name));
    const center = incircle(region);
    const area = regionArea(region);
    const pull = isBowl(container) ? 0.15 : 0.35;
    const specs: Spec[] = [];
    const yaw = (heading: number, tilt: number) =>
        new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * tilt, heading, (rand() - 0.5) * tilt, "YXZ"));
    // The way the ground falls away under a piece, so it lies along a slope instead of bridging
    // it. Read before the piece is placed, or it would only find its own footprint.
    const groundNormal = (part: Part, s: number, x: number, z: number) => {
        const radius = Math.min(part.foot, 0.07) * s;
        const reach = Math.max(part.foot * s, radius);
        const fall = (ax: number, az: number) =>
            (field.probe(x + ax * reach, z + az * reach, radius) - field.probe(x - ax * reach, z - az * reach, radius)) / (2 * reach);
        const gx = fall(1, 0);
        const gz = fall(0, 1);
        const grade = Math.hypot(gx, gz);
        const ease = grade > MAX_SLOPE ? MAX_SLOPE / grade : 1;
        return new THREE.Vector3(-gx * ease, 1, -gz * ease).normalize();
    };
    // Drops a piece onto the pile and returns the height of its origin. How far the piece hangs
    // below that origin depends on how it is turned, so the rotation has to be settled first.
    const seat = (geo: string, part: Part, s: number, x: number, z: number, heading: number, quaternion: THREE.Quaternion) => {
        const radius = Math.min(part.foot, 0.07) * s;
        // Long flat pieces lie along their own x axis, so they read the ground the whole way
        const span = part.orient === "tumble" ? 0 : Math.max((part.foot - 0.05) * s, 0);
        const base = field.place(x, z, radius, part.thick * s * (part.pack ?? 0.7), span, Math.cos(heading), -Math.sin(heading));
        let drop = 0;
        for (const point of support[geo] ?? []) {
            drop = Math.max(drop, -tmpVec.copy(point).applyQuaternion(quaternion).y * s);
        }
        // A piece settles into the food under it, but never into the dish itself
        const sink = Math.min(drop * 0.15, Math.max(base - field.floorAt(x, z), 0));
        return base + drop - sink;
    };

    for (const part of recipe.parts) {
        const count = part.perArea ? Math.round(part.perArea * area) : part.count;
        // A serving of rolls or dumplings sits in the middle of its compartment, in one parallel row
        if (part.gap !== undefined) {
            const full = (part.scale ? THREE.MathUtils.lerp(part.scale[0], part.scale[1], rand()) : 1) * FOOD_SCALE;
            const want = ((count - 1) / 2) * part.gap * full;
            // A row too long for the compartment shrinks whole, so the pieces never overlap
            const squeeze = THREE.MathUtils.clamp(center.r / (want + part.foot * full), 0.55, 1);
            const s = full * squeeze;
            const half = want * squeeze;
            const reach = Math.max(center.r - part.foot * s, 0);
            // Nudged off center by whatever room is left over, so a serving never looks placed on a grid
            const drift = Math.max(reach - half, 0) * 0.35;
            const wander = rand() * Math.PI * 2;
            const cx = center.x + Math.cos(wander) * drift;
            const cz = center.z + Math.sin(wander) * drift;
            // One shared heading, so the pieces stay parallel and spread across their long axis
            const heading = rand() * Math.PI * 2;
            const step = new THREE.Vector2(Math.sin(heading), Math.cos(heading)).multiplyScalar(2 * half);
            for (let n = 0; n < count; n++) {
                const geo = Array.isArray(part.geo) ? part.geo[Math.floor(rand() * part.geo.length)] : part.geo;
                const t = count > 1 ? n / (count - 1) - 0.5 : 0;
                const x = cx + step.x * t;
                const z = cz + step.y * t;
                const quaternion = new THREE.Quaternion().setFromEuler(
                    new THREE.Euler((rand() - 0.5) * 0.12, heading, (rand() - 0.5) * 0.12, "YXZ"),
                );
                quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(UP, groundNormal(part, s, x, z)));
                const y = seat(geo, part, s, x, z, heading, quaternion);
                specs.push({
                    geo,
                    mat: part.mat,
                    color: part.colors[Math.floor(rand() * part.colors.length)],
                    position: new THREE.Vector3(x, y, z),
                    quaternion,
                    scale: new THREE.Vector3(s, s, s),
                });
            }
            continue;
        }
        for (let n = 0; n < count; n++) {
            const geo = Array.isArray(part.geo) ? part.geo[Math.floor(rand() * part.geo.length)] : part.geo;
            const s = (part.scale ? THREE.MathUtils.lerp(part.scale[0], part.scale[1], rand()) : 1) * (part.center ? 1 : FOOD_SCALE);
            const [x, z] = part.center ? [center.x, center.z] : sample(region, part.foot * s, rand, part.spread ? 0 : pull);
            const heading = rand() * Math.PI * 2;
            const quaternion =
                part.orient === "upright" ? yaw(heading, 0.15)
                : part.orient === "flat" ? yaw(heading, 0.45)
                : new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6.3, heading, rand() * 6.3, "YXZ"));
            if (!part.center && part.orient !== "tumble") {
                quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(UP, groundNormal(part, s, x, z)));
            }
            const y = seat(geo, part, s, x, z, heading, quaternion);
            specs.push({
                geo,
                mat: part.mat,
                color: part.colors[Math.floor(rand() * part.colors.length)],
                position: new THREE.Vector3(x, y, z),
                quaternion,
                scale: new THREE.Vector3(s, s, s),
            });
        }
    }
    return specs;
}

function createItem(item: PreviewItem, region: Region, container: Container, assets: Assets, now: number, reduced: boolean, shared?: HeightField): ItemNode {
    const field = shared ?? fieldFor(container, regionBounds(region));
    const specs = planItem(item, region, container, field, assets.support).sort((a, b) => a.position.y - b.position.y);
    const pour = Math.min(1, 0.3 + specs.length * 0.0003);
    const group = new THREE.Group();
    const batches = new Map<string, Spec[]>();
    for (const spec of specs) {
        const key = `${spec.geo}|${spec.mat}`;
        const list = batches.get(key) ?? [];
        list.push(spec);
        batches.set(key, list);
    }
    const order = new Map(specs.map((spec, i) => [spec, i]));
    const pieces: Piece[] = [];
    const meshes: THREE.InstancedMesh[] = [];
    for (const list of batches.values()) {
        const mesh = new THREE.InstancedMesh(assets.food[list[0].geo], assets.materials[list[0].mat], list.length);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        list.forEach((spec, index) => {
            mesh.setColorAt(index, tmpColor.set(spec.color));
            const startY = spec.position.y + 1 + Math.random() * 0.6;
            const startQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
            tmpMatrix.compose(spec.position, spec.quaternion, reduced ? spec.scale : hidden);
            mesh.setMatrixAt(index, tmpMatrix);
            pieces.push({
                mesh,
                index,
                position: spec.position.clone(),
                targetY: spec.position.y,
                startY,
                delay: ((order.get(spec) ?? 0) / specs.length) * pour + Math.random() * 0.05,
                startQ,
                endQ: spec.quaternion,
                scale: spec.scale,
                landed: reduced,
            });
        });
        meshes.push(mesh);
        group.add(mesh);
    }
    let pourEffect: PourEffect | null = null;
    if (item.type === "DRINK" && specs.length > 0) {
        const cup = specs[0].position;
        const streamMaterial = new THREE.MeshPhysicalMaterial({
            color: "#7a3518",
            roughness: 0.16,
            clearcoat: 0.8,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
        });
        const stream = new THREE.Mesh(
            new THREE.CylinderGeometry(0.018, 0.03, 0.66, 12),
            streamMaterial,
        );
        stream.position.set(cup.x, cup.y + 0.88, cup.z);
        stream.visible = false;
        stream.castShadow = false;
        group.add(stream);

        const liquidMaterial = new THREE.MeshPhysicalMaterial({
            color: "#71320f",
            roughness: 0.14,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
        });
        const liquid = new THREE.Mesh(
            new THREE.CylinderGeometry(0.135, 0.135, 0.012, 32),
            liquidMaterial,
        );
        const pouring = item.pouring === true;
        const filled = item.filled === true || (reduced && pouring);
        liquid.position.set(cup.x, cup.y + (filled ? 0.46 : 0.1), cup.z);
        liquid.castShadow = false;
        group.add(liquid);

        const foam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.09, 0.09, 0.004, 32),
            new THREE.MeshPhysicalMaterial({
                color: "#d8b27b",
                roughness: 0.32,
                clearcoat: 0.5,
                transparent: true,
                opacity: 0.82,
            }),
        );
        foam.position.set(cup.x, cup.y + (filled ? 0.469 : 0.109), cup.z);
        foam.visible = filled;
        group.add(foam);

        const bubbles = [-0.045, 0, 0.05].map((x, index) => {
            const bubble = new THREE.Mesh(
                new THREE.SphereGeometry(0.012, 10, 8),
                new THREE.MeshPhysicalMaterial({
                    color: "#f0d7a8",
                    roughness: 0.12,
                    clearcoat: 1,
                    transparent: true,
                    opacity: 0.72,
                }),
            );
            bubble.position.set(cup.x + x, cup.y + 0.14 + index * 0.06, cup.z + (index - 1) * 0.025);
            bubble.visible = false;
            group.add(bubble);
            return bubble;
        });

        const lid = new THREE.Group();
        const lidMaterial = new THREE.MeshPhysicalMaterial({
            color: "#f5f4f0",
            roughness: 0.22,
            clearcoat: 0.8,
        });
        const lidDisk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.212, 0.205, 0.035, 32),
            lidMaterial,
        );
        lidDisk.position.y = 0.565;
        const lidDome = new THREE.Mesh(
            new THREE.SphereGeometry(0.19, 28, 6, 0, Math.PI * 2, 0, Math.PI / 2),
            lidMaterial,
        );
        lidDome.scale.y = 0.18;
        lidDome.position.y = 0.58;
        const straw = new THREE.Mesh(
            new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8, 12),
            new THREE.MeshStandardMaterial({ color: "#da291c", roughness: 0.3 }),
        );
        straw.rotation.z = 0.12;
        straw.position.set(0.04, 0.74, 0);
        const lidParts = [lidDisk, lidDome, straw];
        lidParts.forEach((part) => {
            part.castShadow = true;
            part.receiveShadow = true;
            lid.add(part);
        });
        lid.position.set(cup.x, cup.y, cup.z);
        group.add(lid);
        pourEffect = {
            stream,
            liquid,
            foam,
            bubbles,
            lid,
            lidParts,
            x: cup.x,
            z: cup.z,
            baseY: cup.y,
            reduced,
            pouring,
            filled,
            startedAt: now,
        };
    }
    return {
        group,
        pieces,
        meshes,
        origin: regionCenter(region),
        offset: new THREE.Vector3(),
        born: now,
        removeAt: -1,
        pourEffect,
        pourKey: item.pourKey ?? null,
    };
}

// Positions come straight from elapsed time, so a throttled tab never leaves pieces hanging mid-air
function updateItem(node: ItemNode, dt: number, now: number) {
    node.group.position.lerp(node.offset, 1 - Math.exp(-dt * 8));
    const age = now - node.born;
    if (node.pourEffect) {
        const { stream, liquid, foam, bubbles, lid, x, z, baseY, reduced, pouring, filled, startedAt } = node.pourEffect;
        const pourAge = now - startedAt;
        const progress = pouring
            ? reduced
                ? 1
                : THREE.MathUtils.clamp((pourAge - 0.25) / 1.05, 0, 1)
            : filled
              ? 1
              : 0;
        const surfaceY = baseY + THREE.MathUtils.lerp(0.1, 0.46, progress);
        liquid.position.y = surfaceY;
        foam.position.set(x, surfaceY + 0.009, z);
        foam.visible = progress > 0.8;
        stream.visible = pouring && !reduced && pourAge >= 0.25 && pourAge < 1.3;
        if (stream.visible) {
            stream.material.opacity = 0.66 + Math.sin(pourAge * 24) * 0.1;
        }
        bubbles.forEach((bubble, index) => {
            bubble.visible = pouring && !reduced && pourAge >= 0.25 && pourAge < 1.3;
            const rise = (pourAge * 0.28 + index * 0.11) % 0.27;
            bubble.position.set(x + (index - 1) * 0.045, baseY + 0.14 + rise, z + (index - 1) * 0.025);
        });
        const open = pouring && !reduced ? THREE.MathUtils.clamp(pourAge / 0.25, 0, 1) : 0;
        const close = pouring && !reduced
            ? THREE.MathUtils.clamp((pourAge - 1.3) / 0.35, 0, 1)
            : 1;
        const easedClose = close * close * (3 - 2 * close);
        const lidOffset = open < 1 ? open * 0.45 : (1 - easedClose) * 0.45;
        lid.position.y = baseY + lidOffset;
    }
    const dirty = new Set<THREE.InstancedMesh>();
    for (const piece of node.pieces) {
        if (piece.landed) continue;
        const t = age - piece.delay;
        if (t < 0) continue;
        const drop = Math.max(piece.startY - piece.targetY, 0.01);
        const fall = Math.sqrt((2 * drop) / GRAVITY);
        let progress = 1;
        if (t < fall) {
            piece.position.y = piece.startY - 0.5 * GRAVITY * t * t;
            progress = (t / fall) ** 2;
        } else {
            const v = GRAVITY * fall * BOUNCE;
            const tb = t - fall;
            if (tb >= (2 * v) / GRAVITY) {
                piece.position.y = piece.targetY;
                piece.landed = true;
            } else {
                piece.position.y = piece.targetY + v * tb - 0.5 * GRAVITY * tb * tb;
            }
        }
        tmpQuat.slerpQuaternions(piece.startQ, piece.endQ, 1 - (1 - progress) ** 3);
        tmpMatrix.compose(piece.position, tmpQuat, piece.scale);
        piece.mesh.setMatrixAt(piece.index, tmpMatrix);
        dirty.add(piece.mesh);
    }
    dirty.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
}

function disposeItem(node: ItemNode) {
    node.meshes.forEach((mesh) => mesh.dispose());
    if (node.pourEffect) {
        const { stream, liquid, foam, bubbles, lidParts } = node.pourEffect;
        [stream, liquid, foam, ...bubbles, ...lidParts].forEach(disposeMesh);
    }
}

function disposeMesh(mesh: THREE.Mesh) {
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => material.dispose());
}

// Fades out a removed node; returns false once it is fully gone
function shrinkOut(object: THREE.Object3D, removeAt: number, now: number) {
    const t = (now - removeAt) / 0.28;
    if (t >= 1) {
        object.parent?.remove(object);
        return false;
    }
    object.scale.setScalar(Math.max(0.001, 1 - t * t));
    return true;
}

function supportsWebGL() {
    try {
        const canvas = document.createElement("canvas");
        return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    } catch {
        return false;
    }
}

// Screen reader description; meal.size and item names stay English in the data and are translated here
function describeMeals(
    meals: PreviewMeal[],
    t: TFunction,
    sizeName: (size: string) => string,
    itemName: (name: string) => string,
): string {
    if (meals.length === 0) {
        return t("preview.empty");
    }
    const descriptions = meals.map((meal) => {
        const containerName = meal.size ? sizeName(meal.size) : t("preview.meal");
        if (meal.items.length === 0) {
            if (meal.size === "Drink") return t("preview.drinkCup");
            return t("preview.emptyContainer", { container: containerName });
        }
        return t("preview.containerWith", {
            container: containerName,
            items: meal.items.map((item) => itemName(item.name)).join(", "),
        });
    });
    return t("preview.description", { meals: descriptions.join("; ") });
}

export default function MealPreview({ meals }: { meals: PreviewMeal[] }) {
    const hostRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const stageRef = useRef<THREE.Group | null>(null);
    const syncRef = useRef<((meals: PreviewMeal[]) => void) | null>(null);
    const pausedRef = useRef(false);
    const [supported] = useState(supportsWebGL);
    const [autoRotatePaused, setAutoRotatePaused] = useState(() =>
        typeof window !== "undefined"
            ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
            : false,
    );

    const { t } = useTranslation();
    const { sizeName, itemName } = useMenuText();
    const previewDescription = describeMeals(meals, t, sizeName, itemName);

    useEffect(() => {
        pausedRef.current = autoRotatePaused;
    }, [autoRotatePaused]);

    const rotateBy = (radians: number) => {
        if (stageRef.current) {
            stageRef.current.rotation.y += radians;
        }
    };

    useEffect(() => {
        const host = hostRef.current;
        if (!host || !supported) return;

        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({ antialias: true });
        } catch (error) {
            console.error("WebGL unavailable:", error);
            return;
        }

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        // Neutral keeps food hues; ACES bleaches warm browns toward cream
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.toneMappingExposure = 0.9;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.style.touchAction = "pan-y";
        renderer.domElement.style.cursor = "grab";
        renderer.domElement.setAttribute("role", "img");
        renderer.domElement.setAttribute("aria-label", i18n.t("preview.canvasLabel"));
        canvasRef.current = renderer.domElement;
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(BACKGROUND);
        const pmrem = new THREE.PMREMGenerator(renderer);
        const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = environment;
        scene.environmentIntensity = 0.75;

        const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

        scene.add(new THREE.HemisphereLight("#ffffff", "#e7e5e4", 0.45));
        const sun = new THREE.DirectionalLight("#fff8ef", 2.3);
        sun.position.set(4, 8, 3);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.left = -8;
        sun.shadow.camera.right = 8;
        sun.shadow.camera.top = 8;
        sun.shadow.camera.bottom = -8;
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 30;
        sun.shadow.bias = -0.0004;
        sun.shadow.normalBias = 0.015;
        sun.shadow.radius = 3;
        scene.add(sun);
        const fill = new THREE.DirectionalLight("#eef3ff", 0.6);
        fill.position.set(-5, 4, -2);
        scene.add(fill);

        const groundGeo = new THREE.PlaneGeometry(60, 60);
        const groundMat = new THREE.ShadowMaterial({ opacity: 0.12 });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        scene.add(ground);

        const stage = new THREE.Group();
        scene.add(stage);
        stageRef.current = stage;

        const assets = createAssets();
        const mealNodes = new Map<string, MealNode>();
        let dyingMeals: MealNode[] = [];
        let distance = 6;
        let targetDistance = 6;
        let extent = 2.8;
        const seconds = () => performance.now() / 1000;

        const frame = () => {
            const aspect = camera.aspect || 1;
            const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
            targetDistance = Math.max(
                4.6,
                (extent * 1.1) / (2 * tanHalf * aspect),
                (extent * 0.85) / (2 * tanHalf),
            );
        };

        const retire = (node: MealNode, item: ItemNode, now: number) => {
            item.removeAt = now;
            node.dyingItems.push(item);
        };

        const addItem = (node: MealNode, item: PreviewItem, region: Region, container: Container, now: number, field?: HeightField) => {
            const created = createItem(item, region, container, assets, now, reduced, field);
            node.group.add(created.group);
            node.items.set(item.name, created);
        };

        // Items stack in order (sides first). Anything above a changed item is re-dropped onto the new pile.
        const syncBowl = (node: MealNode, items: PreviewItem[], regions: Region[], container: Container, now: number) => {
            const ordered = items
                .map((item, i) => ({ item, region: regions[i] }))
                .sort((a, b) => Number(b.item.type === "SIDE") - Number(a.item.type === "SIDE"));
            const previous = node.order;
            const names = new Set(items.map((item) => item.name));
            let cutoff = Infinity;
            for (const [name, itemNode] of node.items) {
                if (names.has(name)) continue;
                cutoff = Math.min(cutoff, previous.indexOf(name));
                retire(node, itemNode, now);
                node.items.delete(name);
            }
            const R = RADIUS[container];
            const field = fieldFor(container, [-R, -R, R, R]);
            let changed = false;
            for (const { item, region } of ordered) {
                const existing = node.items.get(item.name);
                if (existing && !changed && previous.indexOf(item.name) < cutoff) {
                    planItem(item, region, container, field, assets.support);
                    continue;
                }
                if (existing) {
                    retire(node, existing, now);
                    node.items.delete(item.name);
                }
                addItem(node, item, region, container, now, field);
                changed = true;
            }
            node.order = ordered.map(({ item }) => item.name);
        };

        const syncSections = (node: MealNode, items: PreviewItem[], regions: Region[], container: Container, now: number) => {
            const names = new Set(items.map((item) => item.name));
            for (const [name, itemNode] of node.items) {
                if (!names.has(name)) {
                    retire(node, itemNode, now);
                    node.items.delete(name);
                }
            }
            items.forEach((item, i) => {
                const existing = node.items.get(item.name);
                if (!existing) return addItem(node, item, regions[i], container, now);
                const nextPourKey = item.pourKey ?? null;
                if (item.type === "DRINK" && existing.pourEffect) {
                    if (item.pouring && existing.pourKey !== nextPourKey) {
                        existing.pourEffect.pouring = true;
                        existing.pourEffect.filled = false;
                        existing.pourEffect.startedAt = now;
                    } else if (!item.pouring && !nextPourKey && existing.pourKey) {
                        existing.pourEffect.pouring = false;
                        existing.pourEffect.filled = false;
                    } else if (item.filled) {
                        existing.pourEffect.pouring = false;
                        existing.pourEffect.filled = true;
                    }
                    existing.pourKey = nextPourKey;
                }
                const center = regionCenter(regions[i]);
                existing.offset.set(center.x - existing.origin.x, 0, center.y - existing.origin.y);
            });
        };

        syncRef.current = (next) => {
            const now = seconds();
            const keys = new Set(next.map((meal) => meal.key));
            for (const [key, node] of mealNodes) {
                if (!keys.has(key)) {
                    node.removeAt = now;
                    mealNodes.delete(key);
                    dyingMeals.push(node);
                }
            }

            const cols = Math.max(1, Math.ceil(Math.sqrt(next.length)));
            const rows = Math.max(1, Math.ceil(next.length / cols));
            next.forEach((meal, index) => {
                const isDrink = meal.size === "Drink";
                const container = meal.size && !isDrink ? (CONTAINERS[meal.size] ?? "plate") : null;
                const items = isDrink
                    ? meal.items.length === 0
                        ? [{ name: "Drink cup 1", type: "DRINK", filled: false }]
                        : meal.items.map((item, drinkIndex) => ({
                              name: `Drink cup ${drinkIndex + 1}`,
                              type: "DRINK",
                              pouring: meal.pourDrinks === true,
                              pourKey: item.name,
                              filled: meal.pourDrinks !== true,
                          }))
                    : meal.items;
                const target = new THREE.Vector3(
                    ((index % cols) - (cols - 1) / 2) * CELL,
                    0,
                    (Math.floor(index / cols) - (rows - 1) / 2) * CELL * 0.85,
                );
                let node = mealNodes.get(meal.key);
                if (!node) {
                    node = {
                        group: new THREE.Group(),
                        container: null,
                        containerMesh: null,
                        items: new Map(),
                        order: [],
                        dyingItems: [],
                        born: now,
                        removeAt: -1,
                        target,
                    };
                    node.group.position.copy(target);
                    stage.add(node.group);
                    mealNodes.set(meal.key, node);
                }
                node.target = target;

                if (node.container !== container) {
                    if (node.containerMesh) node.group.remove(node.containerMesh);
                    node.containerMesh = container ? assets.containerMesh(container) : null;
                    if (node.containerMesh) node.group.add(node.containerMesh);
                    node.container = container;
                    node.born = now;
                    // Piles are shaped to their compartment, so a new container rebuilds them
                    for (const item of node.items.values()) retire(node, item, now);
                    node.items.clear();
                    node.order = [];
                }

                const layout = container ?? (isDrink ? "tray" : "plate");
                const regions = regionsFor(layout, items);
                if (isBowl(layout)) syncBowl(node, items, regions, layout, now);
                else syncSections(node, items, regions, layout, now);
            });

            if (next.length <= 1) {
                const size = next[0]?.size;
                const radius =
                    size === "Drink" ? 0.75 : RADIUS[(size && CONTAINERS[size]) || "plate"];
                extent = radius * 2 + 0.6;
            } else {
                extent = Math.max(cols, rows * 0.85) * CELL;
            }
            frame();
        };

        const resize = () => {
            const { clientWidth, clientHeight } = host;
            if (!clientWidth || !clientHeight) return;
            renderer.setSize(clientWidth, clientHeight);
            camera.aspect = clientWidth / clientHeight;
            camera.updateProjectionMatrix();
            frame();
        };
        const observer = new ResizeObserver(resize);
        observer.observe(host);
        resize();

        let dragging = false;
        let lastX = 0;
        const onDown = (event: PointerEvent) => {
            dragging = true;
            lastX = event.clientX;
            renderer.domElement.style.cursor = "grabbing";
            renderer.domElement.setPointerCapture(event.pointerId);
        };
        const onMove = (event: PointerEvent) => {
            if (!dragging) return;
            stage.rotation.y += (event.clientX - lastX) * 0.008;
            lastX = event.clientX;
        };
        const onUp = () => {
            dragging = false;
            renderer.domElement.style.cursor = "grab";
        };
        renderer.domElement.addEventListener("pointerdown", onDown);
        renderer.domElement.addEventListener("pointermove", onMove);
        renderer.domElement.addEventListener("pointerup", onUp);
        renderer.domElement.addEventListener("pointercancel", onUp);

        const updateMeal = (node: MealNode, dt: number, now: number) => {
            node.group.position.lerp(node.target, 1 - Math.exp(-dt * 6));
            if (node.containerMesh) {
                const t = Math.min(1, (now - node.born) / 0.45);
                node.containerMesh.scale.setScalar(reduced ? 1 : Math.max(0.001, easeOutBack(t)));
            }
            node.items.forEach((item) => updateItem(item, dt, now));
            node.dyingItems = node.dyingItems.filter((item) => {
                updateItem(item, dt, now);
                if (shrinkOut(item.group, item.removeAt, now)) return true;
                disposeItem(item);
                return false;
            });
        };

        const disposeMeal = (node: MealNode) => {
            node.items.forEach(disposeItem);
            node.dyingItems.forEach(disposeItem);
        };

        let last = seconds();
        let raf = 0;
        const tick = () => {
            const now = seconds();
            const dt = Math.min(now - last, 0.05);
            last = now;
            if (!dragging && !reduced && !pausedRef.current) stage.rotation.y += dt * 0.18;
            mealNodes.forEach((node) => updateMeal(node, dt, now));
            dyingMeals = dyingMeals.filter((node) => {
                updateMeal(node, dt, now);
                if (shrinkOut(node.group, node.removeAt, now)) return true;
                disposeMeal(node);
                return false;
            });
            distance += (targetDistance - distance) * (1 - Math.exp(-dt * 4));
            camera.position.copy(VIEW_DIR).multiplyScalar(distance).add(LOOK_AT);
            camera.lookAt(LOOK_AT);
            renderer.render(scene, camera);
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(raf);
            observer.disconnect();
            syncRef.current = null;
            stageRef.current = null;
            canvasRef.current = null;
            renderer.domElement.removeEventListener("pointerdown", onDown);
            renderer.domElement.removeEventListener("pointermove", onMove);
            renderer.domElement.removeEventListener("pointerup", onUp);
            renderer.domElement.removeEventListener("pointercancel", onUp);
            mealNodes.forEach(disposeMeal);
            dyingMeals.forEach(disposeMeal);
            assets.dispose();
            groundGeo.dispose();
            groundMat.dispose();
            environment.dispose();
            pmrem.dispose();
            renderer.dispose();
            renderer.domElement.remove();
        };
    }, [supported]);

    useEffect(() => {
        syncRef.current?.(meals);
        canvasRef.current?.setAttribute("aria-label", previewDescription);
    }, [meals, previewDescription]);

    return (
        <div
            className="absolute inset-0 focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-ring"
            tabIndex={supported ? 0 : undefined}
            role="region"
            aria-label={previewDescription}
            onKeyDown={(event) => {
                if (event.key === "ArrowLeft") {
                    event.preventDefault();
                    rotateBy(-0.4);
                } else if (event.key === "ArrowRight") {
                    event.preventDefault();
                    rotateBy(0.4);
                } else if (event.key === " " || event.key.toLowerCase() === "p") {
                    event.preventDefault();
                    setAutoRotatePaused((prev) => !prev);
                }
            }}
        >
            <div ref={hostRef} className="absolute inset-0">
                {!supported && (
                    <p className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">
                        {previewDescription}
                    </p>
                )}
            </div>
            {supported && meals.length > 0 && (
                <div
                    role="group"
                    aria-label={t("preview.controls")}
                    className="absolute right-4 bottom-4 z-10 flex items-center gap-1.5 rounded-lg border border-input bg-background/95 p-1 shadow-sm"
                >
                    <button
                        type="button"
                        aria-label={t("preview.rotateLeft")}
                        onClick={() => rotateBy(-0.5)}
                        className="inline-flex size-9 items-center justify-center rounded-md text-foreground hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                        <RotateCcw className="size-4" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        aria-pressed={autoRotatePaused}
                        aria-label={
                            autoRotatePaused
                                ? t("preview.resume")
                                : t("preview.pause")
                        }
                        onClick={() => setAutoRotatePaused((prev) => !prev)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                        {autoRotatePaused ? (
                            <>
                                <Play className="size-4" aria-hidden="true" />
                                {t("preview.playButton")}
                            </>
                        ) : (
                            <>
                                <Pause className="size-4" aria-hidden="true" />
                                {t("preview.pauseButton")}
                            </>
                        )}
                    </button>
                    <button
                        type="button"
                        aria-label={t("preview.rotateRight")}
                        onClick={() => rotateBy(0.5)}
                        className="inline-flex size-9 items-center justify-center rounded-md text-foreground hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                        <RotateCw className="size-4" aria-hidden="true" />
                    </button>
                </div>
            )}
        </div>
    );
}
