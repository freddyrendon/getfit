import { REGIONS } from "./regions.js";

// The 17 muscles, alphabetically (same list as GET /api/exercises/filters).
export const FILTER_MUSCLES = [...new Set(REGIONS.map((r) => r.muscle))].sort();
