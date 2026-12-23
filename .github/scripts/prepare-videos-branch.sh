#!/usr/bin/env bash
# Puts the daily videos branch on top of the latest main, carrying forward the
# videos found on the unmerged branch so far. Never loses found videos.
# For an exercise in both, main's entry wins (it was reviewed and merged).
set -euo pipefail
BRANCH="${BRANCH:-chore/daily-videos}"
FILE=server/data/videos.json

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git fetch --quiet origin main

if git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null; then
	git fetch --quiet origin "$BRANCH"
	git show "FETCH_HEAD:$FILE" > /tmp/branch-videos.json
	git checkout --quiet -B "$BRANCH" origin/main
	node -e '
		const fs = require("fs");
		const [file, branchFile] = process.argv.slice(1);
		const main = JSON.parse(fs.readFileSync(file, "utf8"));
		const branch = JSON.parse(fs.readFileSync(branchFile, "utf8"));
		const merged = { ...branch, ...main };
		const sorted = Object.fromEntries(Object.entries(merged).sort(([a], [b]) => (a < b ? -1 : 1)));
		fs.writeFileSync(file, JSON.stringify(sorted, null, 2) + "\n");
	' "$FILE" /tmp/branch-videos.json
	echo "Continuing from $BRANCH on top of main."
else
	git checkout --quiet -B "$BRANCH" origin/main
	echo "Starting $BRANCH from main."
fi
