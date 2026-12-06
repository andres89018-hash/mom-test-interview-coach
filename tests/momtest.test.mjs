import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { auditQuestions } from '../dist/auditor.js';
import { runCli } from '../dist/cli.js';
import { buildCustomerSimulatorPrompt } from '../dist/prompt.js';

const SAMPLE_PATH = new URL('../examples/preguntas-malas.md', import.meta.url);

test('detects all 5 Mom Test traps and passes clean past-fact question', async () => {
  const raw = await readFile(SAMPLE_PATH, 'utf8');
  const report = auditQuestions(raw);

  assert.equal(report.total_questions, 6);
  assert.equal(report.biased_count, 5);
  assert.equal(report.clean_count, 1);
  assert.ok(report.bias_score >= 50);

  for (const trap of [
    'hypothetical',
    'compliment_seeking',
    'future_promise',
    'leading_biased',
    'pitching_solution',
  ]) {
    assert.ok(report.trap_counts[trap] >= 1, `Expected trap ${trap}`);
  }

  const last = report.findings[report.findings.length - 1];
  assert.equal(last.verdict, 'PAST_FACT_OK');
  assert.equal(last.suggested_rewrite, null);
});

test('clean past-behavior interview yields bias_score 0', () => {
  const clean = [
    '1. ¿Cuándo fue la última vez que falló el cierre de caja?',
    '2. ¿Qué herramientas usas actualmente para registrar ventas?',
  ].join('\n');
  const report = auditQuestions(clean);
  assert.equal(report.bias_score, 0);
  assert.equal(report.risk_level, 'LOW');
  assert.equal(report.biased_count, 0);
});

test('CLI audit --fail-above exits with code 2 when biased and prompt prints simulator', async () => {
  const failCode = await runCli(['audit', 'examples/preguntas-malas.md', '--json', '--fail-above', '30']);
  assert.equal(failCode, 2);

  const okCode = await runCli(['prompt', 'examples/preguntas-malas.md']);
  assert.equal(okCode, 0);

  const sim = buildCustomerSimulatorPrompt('Software B2B para control de inventario en farmacias');
  assert.ok(sim.includes('Cero cumplidos falsos'));
  assert.ok(sim.includes('Software B2B para control de inventario'));
});
