export type MatKey = "food" | "glossy" | "matte" | "leaf" | "crisp";
export type Orient = "flat" | "tumble" | "upright";

export type Part = {
    geo: string | string[];
    mat: MatKey;
    colors: string[];
    count: number;
    // Pieces per unit of floor area; sides use it so a bigger compartment gets a bigger scoop
    perArea?: number;
    // Distance kept from the compartment walls, and stacking height
    foot: number;
    thick: number;
    orient: Orient;
    scale?: [number, number];
    center?: boolean;
    // Fill the whole compartment evenly instead of heaping toward the middle
    spread?: boolean;
    // Lay the pieces out in one parallel row, this far apart, instead of piling them up
    gap?: number;
    // How much of its thickness the piece adds to the pile once it has settled into the ones
    // below it (1 sits squarely on top, 0.2 weaves in). Default 0.7. A heap of long tangled
    // pieces compresses: without this, a bowl of noodles inflates far past the rim.
    pack?: number;
};

export type Recipe = { parts: Part[] };

const WHITE = ["#ffffff"];
const NOODLES = ["noodle0", "noodle1", "noodle2", "noodle3", "noodle4", "noodle5"];
const CHUNKS = ["chunk0", "chunk1", "chunk2"];
const STRIPS = ["strip0", "strip1"];
const FLORETS = ["floret0", "floret1"];

const part = (geo: string | string[], mat: MatKey, colors: string[], count: number, foot: number, thick: number, orient: Orient, scale?: [number, number]): Part =>
    ({ geo, mat, colors, count, foot, thick, orient, scale });

// A side ingredient scaled to the compartment, spread edge to edge
const fill = (geo: string | string[], mat: MatKey, colors: string[], perArea: number, foot: number, thick: number, orient: Orient, scale?: [number, number]): Part =>
    ({ ...part(geo, mat, colors, 0, foot, thick, orient, scale), perArea, spread: true });

const onion = (count: number) => part("onion", "food", ["#efe4cf", "#e8dcc2"], count, 0.045, 0.012, "flat");
const redPepper = (count: number) => part("pepperSquare", "glossy", ["#c42a1c", "#b52418"], count, 0.03, 0.012, "flat");
const greenPepper = (count: number) => part("pepperSquare", "glossy", ["#4f8a2e", "#447a26"], count, 0.03, 0.012, "flat");
const beans = (count: number) => part("bean", "food", ["#4f8a2e", "#5a9636", "#467d28"], count, 0.1, 0.022, "flat");
const zucchini = (count: number) => part("zucchini", "food", WHITE, count, 0.045, 0.022, "flat");
const celery = (count: number) => part("celery", "food", ["#8fbf5a", "#9fca6a"], count, 0.03, 0.016, "tumble");
const grains = (perArea: number, colors: string[]) => fill("grain", "food", colors, perArea, 0.014, 0.011, "flat", [0.85, 1.15]);

function side(name: string): Recipe {
    if (/chow mein|noodle|lo mein/.test(name)) {
        return {
            parts: [
                { ...fill(NOODLES, "food", ["#e3bb6b", "#d9ad5c", "#e8c47a"], 120, 0.18, 0.024, "flat", [0.8, 1.1]), pack: 0.22 },
                fill("cabbage", "leaf", ["#e3ecc0", "#d2e3a6"], 12, 0.05, 0.012, "flat", [0.6, 0.9]),
                fill("celery", "food", ["#8fbf5a", "#9fca6a"], 10, 0.03, 0.016, "tumble"),
                fill("onion", "food", ["#efe4cf", "#e8dcc2"], 7, 0.045, 0.012, "flat"),
            ],
        };
    }
    if (/fried rice/.test(name)) {
        return {
            parts: [
                grains(2000, ["#c9974e", "#bd8a45", "#d4a65c", "#b67f3d", "#cf9e55"]),
                fill("pea", "food", ["#6aa83a", "#5c9a32"], 22, 0.016, 0.03, "tumble"),
                fill("carrot", "food", ["#e8742c", "#f08236"], 20, 0.016, 0.02, "tumble"),
                fill("egg", "food", ["#f4d35e", "#f7e08a"], 18, 0.022, 0.014, "flat"),
                fill("scallion", "food", ["#7fb24a", "#8cc256"], 14, 0.012, 0.009, "flat"),
            ],
        };
    }
    if (/brown/.test(name)) {
        return { parts: [grains(2400, ["#a8794a", "#b58654", "#9c6d40", "#ad7f50"])] };
    }
    if (/greens|vegetable|broccoli/.test(name)) {
        return {
            parts: [
                fill("cabbage", "leaf", ["#d5e6a6", "#c4db8f", "#e1ecbc"], 24, 0.06, 0.014, "flat"),
                fill("kale", "leaf", ["#2f6b2a", "#3c7a2f", "#2a5f25"], 18, 0.06, 0.016, "flat"),
                fill(FLORETS, "food", WHITE, 14, 0.065, 0.09, "tumble", [1, 1.25]),
            ],
        };
    }
    return { parts: [grains(2400, ["#fbf9f3", "#f3efe4", "#f7f4ec", "#ece7da"])] };
}

// The default model: anything we have no recipe for — a newly added menu item, say — is plated
// as Orange Chicken rather than as featureless chunks
function orangeChicken(): Recipe {
    return { parts: [part(CHUNKS, "glossy", ["#e06f1c", "#d8641a", "#e87c28", "#cf5c16"], 32, 0.07, 0.07, "tumble", [0.85, 1.15])] };
}

function entree(name: string): Recipe {
    if (/orange/.test(name)) {
        return orangeChicken();
    }
    if (/beijing/.test(name)) {
        return {
            parts: [
                part(STRIPS, "glossy", ["#7a2a14", "#6a2310", "#86321a"], 29, 0.09, 0.05, "flat", [0.85, 1.1]),
                part("pepperStrip", "glossy", ["#c42a1c", "#b52418"], 12, 0.08, 0.012, "flat"),
                onion(12),
            ],
        };
    }
    if (/broccoli/.test(name)) {
        return {
            parts: [
                part(["beef0", "beef1"], "glossy", WHITE, 23, 0.1, 0.022, "flat", [0.9, 1.1]),
                part(FLORETS, "food", ["#ffffff", "#e8f0e0"], 14, 0.07, 0.1, "tumble", [1, 1.2]),
            ],
        };
    }
    if (/kung pao/.test(name)) {
        return {
            parts: [
                part("dice", "glossy", ["#b06a3a", "#a35f33", "#ba7342"], 23, 0.055, 0.08, "tumble", [0.85, 1.1]),
                part("peanut", "food", ["#c89058", "#d29c63"], 20, 0.03, 0.035, "tumble"),
                part("chili", "glossy", ["#8f1a10", "#a3200f"], 13, 0.04, 0.024, "flat"),
                zucchini(13),
                redPepper(9),
            ],
        };
    }
    if (/shrimp/.test(name)) {
        return {
            parts: [
                part("shrimp", "glossy", WHITE, 17, 0.1, 0.075, "flat", [1, 1.2]),
                part("walnut", "glossy", WHITE, 20, 0.035, 0.04, "tumble", [0.9, 1.1]),
            ],
        };
    }
    if (/string bean/.test(name)) {
        return {
            parts: [
                part("slice", "glossy", ["#dcbc8c", "#d2b080"], 20, 0.11, 0.025, "flat", [0.7, 0.9]),
                beans(23),
                onion(12),
            ],
        };
    }
    if (/teriyaki/.test(name)) {
        return { parts: [part(["teriyaki0", "teriyaki1"], "glossy", WHITE, 29, 0.1, 0.045, "flat", [0.9, 1.1])] };
    }
    if (/sirloin|steak|angus/.test(name)) {
        return {
            parts: [
                part("dice", "glossy", ["#6b3b22", "#5c3119", "#7a4629"], 22, 0.055, 0.08, "tumble", [0.85, 1.1]),
                part("mushroom", "food", WHITE, 9, 0.05, 0.016, "flat"),
                onion(9),
                greenPepper(7),
                redPepper(7),
            ],
        };
    }
    if (/black pepper/.test(name)) {
        return {
            parts: [
                part("dice", "glossy", ["#c69a64", "#b88a55", "#d0a56f"], 23, 0.055, 0.08, "tumble", [0.85, 1.1]),
                celery(14),
                onion(12),
                part("pepperSpeck", "matte", ["#2a2420"], 58, 0.006, 0.006, "tumble"),
            ],
        };
    }
    if (/mushroom/.test(name)) {
        return {
            parts: [
                part("dice", "glossy", ["#c99a62", "#b8864f", "#d4a873"], 26, 0.05, 0.07, "tumble", [0.8, 1]),
                part("mushroom", "food", WHITE, 22, 0.05, 0.016, "flat", [1, 1.2]),
                zucchini(18),
            ],
        };
    }
    if (/sesame|honey/.test(name)) {
        return {
            parts: [
                part(STRIPS, "glossy", ["#d99a3a", "#cf8e30", "#e2a648"], 23, 0.09, 0.05, "flat", [0.7, 0.9]),
                part("pepperStrip", "glossy", ["#f2c230", "#e8b622"], 9, 0.08, 0.012, "flat"),
                beans(12),
                part("sesame", "food", ["#f6eed6"], 58, 0.006, 0.005, "flat"),
            ],
        };
    }
    if (/sweetfire|sweet fire/.test(name)) {
        return {
            parts: [
                part(CHUNKS, "glossy", ["#e9a43a", "#e09a33", "#eeb04a"], 23, 0.07, 0.07, "tumble", [0.8, 1]),
                redPepper(10),
                onion(10),
                part("pineapple", "glossy", ["#f2c94c", "#f5d15e"], 12, 0.03, 0.04, "tumble"),
            ],
        };
    }
    return orangeChicken();
}

function appetizer(name: string): Recipe {
    // gap lines the pieces up side by side so a serving reads as several rolls, not one blob
    const serving = (geo: string, mat: MatKey, count: number, foot: number, thick: number, gap = 0): Recipe =>
        ({ parts: [{ ...part(geo, mat, WHITE, count, foot, thick, "upright"), spread: true, gap }] });
    if (/spring roll/.test(name)) return serving("springRoll", "food", 2, 0.16, 0.085, 0.13);
    if (/rangoon/.test(name)) return serving("rangoon", "crisp", 3, 0.13, 0.04, 0.26);
    if (/potsticker|dumpling/.test(name)) return serving("potsticker", "food", 3, 0.1, 0.03, 0.14);
    if (/apple/.test(name)) return serving("applePie", "food", 1, 0.17, 0.085);
    return serving("eggRoll", "food", 1, 0.2, 0.12);
}

export function recipeFor(name: string, type: string): Recipe {
    const lower = name.toLowerCase();
    if (type === "DRINK") {
        return { parts: [{ ...part("cupOpen", "food", WHITE, 1, 0.2, 0, "upright"), center: true }] };
    }
    if (type === "SIDE") return side(lower);
    if (type === "APPETIZER") return appetizer(lower);
    return entree(lower);
}
