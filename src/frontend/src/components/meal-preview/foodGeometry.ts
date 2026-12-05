import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Every food geometry carries a vertex color attribute; pieces tint it per instance

type Paint = string | ((x: number, y: number, z: number) => string);

export function noise3(x: number, y: number, z: number) {
    return (
        Math.sin(x * 1.7 + Math.sin(z * 1.3)) * Math.cos(y * 1.9 + Math.sin(x * 0.7)) * 0.6 +
        Math.sin(z * 2.3 + y * 1.1) * 0.3 +
        Math.sin((x - y + z) * 4.1) * 0.15
    );
}

// Drops seams so displacement and smooth normals stay watertight
function prep(geo: THREE.BufferGeometry) {
    geo.deleteAttribute("uv");
    geo.deleteAttribute("normal");
    const merged = mergeVertices(geo, 1e-4);
    geo.dispose();
    return merged;
}

const scratch = new THREE.Color();

function finish(geo: THREE.BufferGeometry, paint: Paint = "#ffffff") {
    geo.computeVertexNormals();
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
        scratch.set(typeof paint === "string" ? paint : paint(pos.getX(i), pos.getY(i), pos.getZ(i)));
        colors.set([scratch.r, scratch.g, scratch.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
}

function jitter(geo: THREE.BufferGeometry, amp: number, freq: number, seed: number) {
    geo.computeVertexNormals();
    const pos = geo.attributes.position;
    const normal = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const d = noise3(x * freq + seed, y * freq - seed, z * freq + seed * 0.5) * amp;
        pos.setXYZ(i, x + normal.getX(i) * d, y + normal.getY(i) * d, z + normal.getZ(i) * d);
    }
    return geo;
}

function blob(r: number, detail: number, amp: number, freq: number, scale: [number, number, number], seed: number) {
    const geo = prep(new THREE.IcosahedronGeometry(r, detail));
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).normalize();
        const d = noise3(v.x * freq + seed, v.y * freq + seed * 1.3, v.z * freq - seed) * amp;
        v.multiplyScalar(r + d).multiply(new THREE.Vector3(...scale));
        pos.setXYZ(i, v.x, v.y, v.z);
    }
    return geo;
}

// A box bowed along its length, for strips, slices and pepper pieces
function bentBox(w: number, h: number, d: number, segments: number, bend: number, amp: number, seed: number) {
    const geo = prep(new THREE.BoxGeometry(w, h, d, segments, 1, 2));
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const u = (2 * x) / w;
        pos.setY(i, pos.getY(i) + bend * (1 - u * u));
    }
    return jitter(geo, amp, 40, seed);
}

function tube(curve: THREE.Curve<THREE.Vector3>, segments: number, radius: number, radial: number, taper: (t: number) => number) {
    const geo = new THREE.TubeGeometry(curve, segments, radius, radial, false);
    const pos = geo.attributes.position;
    const p = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        curve.getPointAt(t, p);
        const s = taper(t);
        for (let j = 0; j <= radial; j++) {
            const index = i * (radial + 1) + j;
            v.fromBufferAttribute(pos, index).sub(p).multiplyScalar(s).add(p);
            pos.setXYZ(index, v.x, v.y, v.z);
        }
    }
    return prep(geo);
}

const closedEnds = (t: number) => Math.sqrt(Math.min(1, t / 0.05, (1 - t) / 0.05));

function noodle(seed: number) {
    const rand = mulberry(seed);
    const phase = rand() * 6;
    const amp = 0.025 + rand() * 0.03;
    const freq = 14 + rand() * 10;
    const points = Array.from({ length: 9 }, (_, i) => {
        const x = -0.17 + i * 0.0425;
        return new THREE.Vector3(x, Math.sin(x * 30 + phase) * 0.008, Math.sin(x * freq + phase) * amp);
    });
    return finish(tube(new THREE.CatmullRomCurve3(points), 56, 0.012, 5, closedEnds));
}

// A plump battered tempura shrimp, curved into a C and narrowing toward the tail
function shrimp() {
    const geo = prep(new THREE.IcosahedronGeometry(1, 4));
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i);
        const taper = 1 - 0.4 * ((u + 1) / 2);
        const x = u * 0.09;
        const y = pos.getY(i) * 0.046 * taper;
        const z = pos.getZ(i) * 0.054 * taper + x * x * 5 - 0.02;
        pos.setXYZ(i, x, y, z);
    }
    jitter(geo, 0.007, 45, 3);
    // Fried batter, not plain white, or it reads as a pale shard against the plate
    return finish(geo, (x, y, z) => {
        const n = noise3(x * 50, y * 50, z * 50);
        return n > 0.35 ? "#d9a860" : n < -0.45 ? "#f8efdb" : "#eacf9c";
    });
}

// Thin flank steak slices, wavy and streaked with grain
function beefSlice(seed: number) {
    const geo = prep(new THREE.BoxGeometry(0.19, 0.014, 0.11, 12, 1, 8));
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const ragged = 1 + 0.08 * noise3(x * 25 + seed, 0, z * 25);
        pos.setXYZ(i, x * ragged, pos.getY(i) + 0.014 * Math.sin(x * 30 + seed) + 0.01 * Math.sin(z * 40 - seed), z * ragged);
    }
    jitter(geo, 0.002, 60, seed);
    return finish(geo, (x, _y, z) =>
        (Math.sin(x * 90 + z * 25 + seed) + noise3(x * 40, seed, z * 40) > 1.1
            ? "#55301a"
            : noise3(x * 30, seed, z * 30) > 0.25
              ? "#6b3d20"
              : "#7a4827"));
}

// Bite-size grilled thigh pieces with charred edges
function grilledChicken(seed: number) {
    const geo = jitter(prep(new RoundedBoxGeometry(0.13, 0.045, 0.075, 5, 0.018)), 0.009, 48, seed);
    return finish(geo, (x, y, z) => {
        const n = noise3(x * 38 + seed, y * 16, z * 38);
        // Grill marks along the piece, char on whatever faced the heat
        if (Math.sin(x * 70 + seed) > 0.72) return "#361707";
        if (y > 0.004 && n > 0.15) return "#5b2a0d";
        return n > -0.15 ? "#8c4b1d" : "#b0692c";
    });
}

function floret(seed: number) {
    const stem = prep(new THREE.CylinderGeometry(0.02, 0.028, 0.1, 7, 2));
    stem.translate(0, 0.05, 0);
    finish(stem, "#a9cf78");
    const heads = Array.from({ length: 8 }, (_, k) => {
        const head = blob(0.032, 1, 0.009, 22, [1, 0.85, 1], seed + k);
        const a = (k / 7) * Math.PI * 2;
        const ring = k === 0 ? 0 : 0.036;
        head.translate(Math.cos(a) * ring, k === 0 ? 0.125 : 0.105, Math.sin(a) * ring);
        return finish(head, k % 3 === 0 ? "#3d8a34" : "#2c6e29");
    });
    return mergeGeometries([stem, ...heads]);
}

function leaf(crinkle: number, seed: number) {
    const geo = new THREE.PlaneGeometry(0.13, 0.1, 10, 8);
    geo.rotateX(-Math.PI / 2);
    const merged = prep(geo);
    const pos = merged.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const curl = 0.025 * (x / 0.065) ** 2;
        pos.setY(i, curl + noise3(x * 70 + seed, 0, z * 70) * crinkle);
    }
    return finish(merged);
}

function mushroomSlice() {
    const shape = new THREE.Shape();
    shape.moveTo(-0.046, 0);
    shape.bezierCurveTo(-0.05, 0.045, 0.05, 0.045, 0.046, 0);
    shape.lineTo(0.015, 0);
    shape.lineTo(0.012, -0.032);
    shape.lineTo(-0.012, -0.032);
    shape.lineTo(-0.015, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 1,
        curveSegments: 10,
    });
    geo.rotateX(-Math.PI / 2);
    geo.center();
    // Cut faces are pale; the outline of cap and stem is the browned skin
    return finish(prep(geo), (_x, y) => (Math.abs(y) > 0.006 ? "#dcc7a5" : "#7a5a3c"));
}

function zucchini() {
    const flesh = prep(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 16, 1, false, 0, Math.PI));
    finish(flesh, (x, y, z) => (noise3(x * 90, y * 90, z * 90) > 0.5 ? "#c9d79a" : "#e3eac0"));
    const skin = prep(new THREE.CylinderGeometry(0.043, 0.043, 0.021, 16, 1, true, 0, Math.PI));
    finish(skin, "#2f5a20");
    return mergeGeometries([flesh, skin]);
}

// Half-moon dumpling: seared flat bottom, pleated crest along the top
function potsticker() {
    const geo = prep(new THREE.SphereGeometry(1, 32, 18));
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) * 0.11;
        let y = pos.getY(i) * 0.05;
        let z = pos.getZ(i) * 0.05;
        if (y < 0) y *= 0.3;
        // The two sides pinch together into a frilled ridge
        if (y > 0) {
            const crest = (y / 0.05) ** 2;
            z *= 1 - 0.75 * crest;
            y += crest * 0.012 * Math.max(0, Math.sin(x * 120));
        }
        z += x * x * 3;
        pos.setXYZ(i, x, y, z);
    }
    return finish(geo, (x, y, z) => {
        if (y < 0.004) return noise3(x * 60, 0, z * 60) > 0 ? "#8a5424" : "#a8692e";
        if (y > 0.045) return "#c99a5a";
        return noise3(x * 90, y * 90, z * 90) > 0.4 ? "#d9b878" : "#e8cf9a";
    });
}

// Fried roll with a blistered wrapper and folded, rounded ends
function roll(radius: number, length: number, flatten: number, base: string, dark: string, light: string, seed: number) {
    const geo = prep(new THREE.CapsuleGeometry(radius, length, 8, 24, 24));
    geo.rotateZ(Math.PI / 2);
    geo.scale(1, flatten, 1);
    jitter(geo, radius * 0.06, 14, seed);
    jitter(geo, radius * 0.05, 60, seed + 1);
    return finish(geo, (x, y, z) => {
        const n = noise3(x * 55 + seed, y * 55, z * 55);
        return n > 0.4 ? dark : n < -0.45 ? light : base;
    });
}

// A pinched crab rangoon: a puffed cream cheese pouch with four fried petals leaning out of the pinch
function rangoon() {
    const puff = blob(0.062, 2, 0.007, 13, [1, 0.55, 1], 31);
    puff.translate(0, 0.026, 0);
    finish(puff, (x, y, z) => (noise3(x * 60, y * 60, z * 60) > 0.35 ? "#d49a46" : "#eac174"));
    const petals = [0, 1, 2, 3].map((k) => {
        const shape = new THREE.Shape();
        shape.moveTo(-0.046, 0);
        shape.quadraticCurveTo(-0.032, 0.056, 0, 0.088);
        shape.quadraticCurveTo(0.032, 0.056, 0.046, 0);
        shape.quadraticCurveTo(0, 0.018, -0.046, 0);
        shape.closePath();
        const geo = prep(new THREE.ExtrudeGeometry(shape, {
            depth: 0.005,
            bevelEnabled: true,
            bevelThickness: 0.0025,
            bevelSize: 0.0025,
            bevelSegments: 1,
            curveSegments: 10,
        }));
        // Crinkle the wrapper, lean it out of the pinch, then set it against the pouch
        jitter(geo, 0.004, 55, k * 3 + 1);
        geo.translate(0, 0, -0.0025);
        geo.rotateX(0.62);
        geo.translate(0, 0.03, 0.022);
        geo.rotateY((k * Math.PI) / 2 + Math.PI / 4);
        return finish(geo, (x, y, z) =>
            y > 0.078 ? "#a9671f" : noise3(x * 70, y * 70, z * 70) > 0.2 ? "#c9893a" : "#dfae5c");
    });
    // Built small for the pinch detail, then grown to sit alongside a potsticker
    return mergeGeometries([puff, ...petals]).scale(1.3, 1.3, 1.3);
}

// Rectangular fried turnover: crowned in the middle, pinched flat at the sealed ends
function pieRoll() {
    const geo = prep(new RoundedBoxGeometry(0.3, 0.07, 0.115, 10, 0.03));
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const u = x / 0.15;
        const w = z / 0.0575;
        const dome = (1 - 0.8 * u * u) * (1 - 0.3 * w * w);
        pos.setXYZ(i, x, pos.getY(i) * (0.72 + 0.55 * dome), z);
    }
    jitter(geo, 0.02, 24, 23);
    jitter(geo, 0.008, 52, 24);
    // Coarser than the mesh, or the blisters average out to flat color
    return finish(geo, (x, y, z) => {
        const n = noise3(x * 40, y * 13, z * 46);
        return n > 0.32 ? "#f0dec0" : n < -0.25 ? "#99601f" : "#c4852f";
    });
}

function cup() {
    const body = prep(new THREE.CylinderGeometry(0.2, 0.155, 0.55, 32, 12));
    body.translate(0, 0.275, 0);
    finish(body, (_x, y) => (y > 0.2 && y < 0.36 ? "#b3170e" : "#ffffff"));
    const lid = prep(new THREE.CylinderGeometry(0.212, 0.205, 0.035, 32));
    lid.translate(0, 0.565, 0);
    finish(lid, "#f4f4f4");
    const dome = prep(new THREE.SphereGeometry(0.19, 28, 6, 0, Math.PI * 2, 0, Math.PI / 2));
    dome.scale(1, 0.18, 1);
    dome.translate(0, 0.58, 0);
    finish(dome, "#f4f4f4");
    const straw = prep(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8, 12));
    straw.rotateZ(0.12);
    straw.translate(0.04, 0.74, 0);
    finish(straw, (_x, y) => (Math.sin(y * 70) > 0.3 ? "#da291c" : "#ffffff"));
    return mergeGeometries([body, lid, dome, straw]);
}

function mulberry(seed: number) {
    let a = seed;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function createFoodGeometries() {
    const geos: Record<string, THREE.BufferGeometry> = {
        grain: finish(prep(new THREE.SphereGeometry(1, 6, 4)).scale(0.026, 0.0105, 0.011)),
        pea: finish(prep(new THREE.SphereGeometry(0.016, 8, 6))),
        carrot: finish(prep(new THREE.BoxGeometry(0.028, 0.02, 0.028))),
        egg: finish(blob(0.02, 1, 0.006, 20, [1.2, 0.6, 1], 2)),
        scallion: finish(prep(new THREE.TorusGeometry(0.011, 0.0045, 6, 12).rotateX(Math.PI / 2))),
        cabbage: leaf(0.006, 1),
        kale: leaf(0.016, 4),
        celery: finish(bentBox(0.055, 0.016, 0.022, 4, 0.01, 0.002, 5)),
        onion: finish(bentBox(0.085, 0.008, 0.034, 6, 0.02, 0.002, 6)),
        pepperStrip: finish(bentBox(0.14, 0.01, 0.026, 10, 0.018, 0.003, 8)),
        pepperSquare: finish(bentBox(0.05, 0.009, 0.045, 3, 0.006, 0.002, 9)),
        peanut: finish(blob(0.03, 1, 0.003, 10, [1, 0.62, 0.68], 3)),
        chili: finish(prep(new THREE.CapsuleGeometry(0.012, 0.07, 3, 6).rotateZ(Math.PI / 2))),
        pineapple: finish(prep(new RoundedBoxGeometry(0.045, 0.04, 0.045, 2, 0.008))),
        sesame: finish(prep(new THREE.SphereGeometry(0.006, 5, 3)).scale(1, 0.45, 0.7)),
        pepperSpeck: finish(prep(new THREE.SphereGeometry(0.005, 4, 3))),
        walnut: finish(blob(0.036, 2, 0.014, 16, [1.15, 0.7, 1], 11),
            (x, y, z) => (noise3(x * 70, y * 70, z * 70) > 0.2 ? "#7c4818" : "#b0732f")),
        bean: finish(tube(new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.11, 0, 0), new THREE.Vector3(0, 0.008, 0.012), new THREE.Vector3(0.11, 0, 0),
        ]), 16, 0.018, 6, closedEnds)),
        // Enough segments that the noise can round off the corners, or the piece stays a cube
        dice: finish(jitter(prep(new RoundedBoxGeometry(0.095, 0.08, 0.095, 5, 0.026)), 0.016, 70, 12)),
        slice: finish(blob(0.09, 2, 0.014, 7, [1.6, 0.17, 1.1], 13)),
        strip0: finish(bentBox(0.17, 0.055, 0.075, 8, 0.015, 0.016, 14)),
        strip1: finish(bentBox(0.15, 0.05, 0.07, 8, -0.012, 0.016, 15)),
        chunk0: finish(blob(0.072, 2, 0.02, 9, [1.15, 0.82, 1], 16)),
        chunk1: finish(blob(0.068, 2, 0.022, 10, [1, 0.85, 1.2], 17)),
        chunk2: finish(blob(0.075, 2, 0.018, 8, [1.25, 0.78, 0.95], 18)),
        floret0: floret(20),
        floret1: floret(30),
        shrimp: shrimp(),
        mushroom: mushroomSlice(),
        zucchini: zucchini(),
        teriyaki0: grilledChicken(7),
        teriyaki1: grilledChicken(19),
        beef0: beefSlice(3),
        beef1: beefSlice(9),
        eggRoll: roll(0.07, 0.3, 0.85, "#c8862f", "#9a5f1e", "#e3aa55", 21),
        springRoll: roll(0.048, 0.26, 0.95, "#e2ad5a", "#c48a3a", "#f0c47a", 22),
        applePie: pieRoll(),
        rangoon: rangoon(),
        potsticker: potsticker(),
        cup: cup(),
    };
    for (let i = 0; i < 6; i++) geos[`noodle${i}`] = noodle(100 + i);
    return geos;
}
