import { describe, it, expect, beforeEach } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../../.github/scripts/prepare-videos-branch.sh", import.meta.url));
const FILE = "server/data/videos.json";
const video = (id) => ({ youtubeId: id, title: id, channel: "c" });

// Like a GitHub runner: no global git identity.
const bareEnv = (home) => ({ PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" });
const setupIdentity = ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "init.defaultBranch=main"];

describe("prepare-videos-branch.sh", () => {
	let root, home, git, write, read;

	beforeEach(() => {
		root = mkdtempSync(join(tmpdir(), "videos-branch-"));
		home = mkdtempSync(join(tmpdir(), "home-"));
		const run = (cwd, args) => execFileSync("git", [...setupIdentity, ...args], { cwd, env: bareEnv(home), encoding: "utf8" });
		const origin = join(root, "origin.git");
		const seed = join(root, "seed");
		run(root, ["init", "--quiet", "--bare", origin]);
		run(root, ["clone", "--quiet", origin, seed]);
		write = (dir, obj) => {
			mkdirSync(join(dir, "server/data"), { recursive: true });
			writeFileSync(join(dir, FILE), JSON.stringify(obj, null, 2) + "\n");
		};
		read = (dir) => JSON.parse(readFileSync(join(dir, FILE), "utf8"));
		git = (dir, ...args) => run(dir, args);
		write(seed, { A: video("a") });
		git(seed, "add", ".");
		git(seed, "commit", "--quiet", "-m", "init");
		git(seed, "push", "--quiet", "origin", "HEAD:main");
		// The open videos PR branch found B and C.
		git(seed, "checkout", "--quiet", "-b", "chore/daily-videos");
		write(seed, { A: video("a"), B: video("b"), C: video("c") });
		git(seed, "commit", "--quiet", "-am", "videos");
		git(seed, "push", "--quiet", "origin", "chore/daily-videos");
		// Meanwhile main moved on: another file, and a hand fix that changed A and B.
		git(seed, "checkout", "--quiet", "main");
		writeFileSync(join(seed, "other.txt"), "phase 3\n");
		write(seed, { A: video("a-fixed"), B: video("b-fixed") });
		git(seed, "add", ".");
		git(seed, "commit", "--quiet", "-m", "main moves");
		git(seed, "push", "--quiet", "origin", "main");
		// The runner's checkout of main.
		git(root, "clone", "--quiet", origin, join(root, "runner"));
	});

	const runScript = () =>
		execFileSync("bash", [SCRIPT], { cwd: join(root, "runner"), env: bareEnv(home), encoding: "utf8" });

	it("rebuilds the branch on the latest main without a git identity and keeps found videos", () => {
		expect(runScript()).toContain("Continuing from chore/daily-videos");
		const runner = join(root, "runner");
		expect(git(runner, "branch", "--show-current").trim()).toBe("chore/daily-videos");
		expect(readFileSync(join(runner, "other.txt"), "utf8")).toBe("phase 3\n");
		expect(read(runner)).toEqual({ A: video("a-fixed"), B: video("b-fixed"), C: video("c") });
	});

	it("starts fresh from main when there is no open videos branch", () => {
		git(join(root, "runner"), "push", "--quiet", "origin", "--delete", "chore/daily-videos");
		expect(runScript()).toContain("Starting chore/daily-videos from main");
		expect(read(join(root, "runner"))).toEqual({ A: video("a-fixed"), B: video("b-fixed") });
	});
});
