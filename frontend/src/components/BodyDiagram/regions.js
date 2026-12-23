// A simple stylized figure (viewBox 0 0 200 420), drawn once for the front and once
// for the back. Each muscle region is a rounded shape; left/right sides are mirrored.

const round = (x, y, w, h, r = Math.min(w, h) / 2.2) =>
	`M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${w - 2 * r}a${r},${r} 0 0 1 -${r},-${r}v-${h - 2 * r}a${r},${r} 0 0 1 ${r},-${r}z`;

const oval = (cx, cy, rx, ry) => `M${cx - rx},${cy}a${rx},${ry} 0 1 0 ${2 * rx},0a${rx},${ry} 0 1 0 -${2 * rx},0z`;

const CENTER = 100;
const mirror = (x, w) => 2 * CENTER - x - w;

// One shape on each side of the body.
const pair = (view, muscle, x, y, w, h, r) => [
	{ view, muscle, d: round(x, y, w, h, r) },
	{ view, muscle, d: round(mirror(x, w), y, w, h, r) },
];
const pairOval = (view, muscle, cx, cy, rx, ry) => [
	{ view, muscle, d: oval(cx, cy, rx, ry) },
	{ view, muscle, d: oval(2 * CENTER - cx, cy, rx, ry) },
];

export const REGIONS = [
	// Front
	{ view: "front", muscle: "neck", d: round(90, 58, 20, 16, 5) },
	...pairOval("front", "shoulders", 63, 90, 15, 14),
	...pair("front", "chest", 73, 80, 26, 40, 10),
	...pair("front", "biceps", 42, 106, 16, 44),
	...pair("front", "forearms", 34, 156, 17, 56),
	{ view: "front", muscle: "abdominals", d: round(83, 124, 34, 68, 10) },
	...pair("front", "abductors", 65, 192, 12, 34),
	...pair("front", "quadriceps", 74, 206, 22, 94),
	...pair("front", "adductors", 92, 214, 7, 48, 3),
	...pair("front", "calves", 77, 316, 17, 70),

	// Back
	{ view: "back", muscle: "traps", d: "M100,56L124,86L112,104H88L76,86Z" },
	...pairOval("back", "shoulders", 63, 90, 15, 14),
	...pair("back", "lats", 68, 104, 21, 58, 9),
	{ view: "back", muscle: "middle back", d: round(90, 106, 20, 40, 6) },
	{ view: "back", muscle: "lower back", d: round(84, 150, 32, 38, 10) },
	...pair("back", "triceps", 42, 106, 16, 44),
	...pair("back", "forearms", 34, 156, 17, 56),
	...pair("back", "glutes", 73, 192, 26, 44, 12),
	...pair("back", "hamstrings", 74, 242, 22, 64),
	...pair("back", "calves", 77, 316, 17, 70),
];

// Unclickable outline drawn behind the muscles.
export const SILHOUETTE = [
	oval(100, 34, 20, 24),
	round(66, 74, 68, 124, 24),
	round(36, 88, 26, 128, 12),
	round(138, 88, 26, 128, 12),
	round(70, 190, 29, 210, 12),
	round(101, 190, 29, 210, 12),
];
