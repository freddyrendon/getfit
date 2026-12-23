import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";

const dir = new URL("../../.github/workflows/", import.meta.url);
const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));

// A workflow that doesn't parse fails silently on its next scheduled run, not in CI.
describe("GitHub workflow files", () => {
	it.each(files)("%s is valid YAML with jobs", (file) => {
		const doc = parse(readFileSync(new URL(file, dir), "utf8"));
		expect(Object.keys(doc.jobs ?? {})).not.toHaveLength(0);
	});
});
