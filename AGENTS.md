# AGENTS.md — `mom-test-interview-coach`

## Spec
| Key | Value |
|---|---|
| Binary | `momtest` (`./dist/cli.js`), Node `>=20`, 0 runtime deps |
| License | `Apache-2.0` (`Andrés Valero`, `2026`) |
| Traps | `hypothetical`, `compliment_seeking`, `future_promise`, `leading_biased`, `pitching_solution` |

## Files
| Path | Role |
|---|---|
| `src/auditor.ts` | Offline question extractor, 5-trap classifier, `bias_score` (0-100), past-fact rewrites |
| `src/prompt.ts` | Tough customer simulator System Prompt (`buildCustomerSimulatorPrompt`) |
| `src/cli.ts` | `audit <file|--stdin> [--json] [--fail-above N]`, `prompt <context.txt>` |
| `examples/preguntas-malas.md` | Sample interview script with 5 traps + 1 clean question |
| `tests/momtest.test.mjs` | `node --test` suite |

## CLI
```sh
momtest audit examples/preguntas-malas.md --json --fail-above 40
momtest prompt context.txt
```
Exit codes: `0` pass, `1` bad args/file, `2` `bias_score > --fail-above`.

## Checks
```sh
npx tsc --noEmit
npm test
```
