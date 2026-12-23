# Exercise data

`exercises.json` is the exercise list from [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) (`dist/exercises.json`), released into the public domain under the [Unlicense](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE). 897 exercises with muscles, equipment, level, category and step-by-step instructions.

Images are not copied here: the seed script points each exercise at the dataset's images on GitHub
(`https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/<id>/<n>.jpg`).

**Load into MongoDB** (safe to run again; it updates instead of duplicating):

```bash
npm run seed
```

**Refresh from upstream:**

```bash
curl -L https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json -o server/data/exercises.json
npm test && npm run seed
```
