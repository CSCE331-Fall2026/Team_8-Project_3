// Entrees that mix meat and vegetables use the meat color; the 3D preview adds the vegetables
const COLOR_HINTS: [RegExp, string][] = [
    [/broccoli beef/i, "#6b3a22"],
    [/string bean/i, "#d8b48a"],
    [/orange/i, "#e8711c"],
    [/sirloin|angus|steak/i, "#5a2f1c"],
    [/beijing/i, "#6d2412"],
    [/black pepper/i, "#c69a64"],
    [/teriyaki/i, "#8b4a1e"],
    [/kung pao/i, "#b06a3a"],
    [/shrimp/i, "#efdcb2"],
    [/sweetfire|sweet fire/i, "#e9a43a"],
    [/honey|sesame/i, "#d99a3a"],
    [/mushroom/i, "#c8a27c"],
    [/fried rice/i, "#d8b26a"],
    [/brown/i, "#a07246"],
    [/rice/i, "#efe7d6"],
    [/chow mein|noodle|lo mein/i, "#d9a65e"],
    [/broccoli|string bean|green|vegetable/i, "#4e9a3a"],
    [/egg roll|spring roll/i, "#d9a043"],
    [/rangoon/i, "#e7c27d"],
    [/potsticker|dumpling/i, "#e6d3ac"],
    [/apple/i, "#c98a3a"],
];

const FOOD_PALETTE = ["#e8711c", "#c2410c", "#d99a3a", "#8b4a1e", "#b8431f", "#e0b25c"];
// No reds, so cups stand out on the Panda red tray
const DRINK_PALETTE = ["#1f1f1f", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#0ea5e9"];

export function hashString(value: string): number {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

export function itemColor(name: string, type: string): string {
    if (type === "DRINK") {
        return DRINK_PALETTE[hashString(name) % DRINK_PALETTE.length];
    }
    for (const [pattern, color] of COLOR_HINTS) {
        if (pattern.test(name)) return color;
    }
    return FOOD_PALETTE[hashString(name) % FOOD_PALETTE.length];
}
