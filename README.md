# `mom-test-interview-coach` (`momtest`)

Zero-dependency TypeScript/Node CLI that audits customer discovery interview questions against **The Mom Test** and generates tough customer simulator prompts.

## Why It Exists

Founders ruin customer interviews by asking polite hypothetical questions (*"Would you use X?"*, *"How much would you pay?"*, *"Do you like my idea?"*). `momtest` flags all 5 classic traps offline, computes a `bias_score` (0-100), and rewrites each bad question into a past-behavior question.

## Install & Build

```sh
npm install
npm run build
npx tsc --noEmit
```

## Usage

```sh
# 1. Audit interview questions (human-readable + suggested rewrites)
node dist/cli.js audit examples/preguntas-malas.md

# 2. Audit as JSON & fail CI/agent gate if bias_score > 40 (exit code 2)
node dist/cli.js audit examples/preguntas-malas.md --json --fail-above 40

# 3. Generate a Tough Customer Simulator System Prompt
node dist/cli.js prompt examples/preguntas-malas.md
```

## 5 Traps Detected Offline

| Trap | Example Pattern |
|---|---|
| `hypothetical` | `"¿Usarías..."`, `"Would you buy..."` |
| `compliment_seeking` | `"¿Te gusta mi idea?"`, `"What do you think of my..."` |
| `future_promise` | `"¿Cuánto pagarías?"`, `"Would you subscribe?"` |
| `leading_biased` | `"¿No crees que es molesto?"`, `"Wouldn't you agree..."` |
| `pitching_solution` | `"Nuestra app hace..."`, `"My startup builds..."` |

## Tests

```sh
npm test
```

## License

Apache License 2.0. See [LICENSE](LICENSE).
