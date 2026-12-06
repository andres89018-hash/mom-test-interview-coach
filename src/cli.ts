#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { stdin } from 'node:process';
import { auditQuestions, type MomTestReport } from './auditor.js';
import { buildCustomerSimulatorPrompt } from './prompt.js';

function printHelp(): void {
  console.log(`momtest — The Mom Test Question Auditor & Customer Simulator

Usage:
  momtest audit <questions.md|txt> [--json] [--fail-above <0-100>]
  momtest audit --stdin [--json] [--fail-above <0-100>]
  momtest prompt <context.txt>`);
}

function formatHuman(report: MomTestReport): string {
  const lines = [
    `BIAS_SCORE: ${report.bias_score}/100 (${report.risk_level}) | total=${report.total_questions} | biased=${report.biased_count} | clean=${report.clean_count}`,
  ];
  if (report.findings.length === 0) {
    lines.push('No questions found in input.');
    return lines.join('\n');
  }
  lines.push('');
  for (const f of report.findings) {
    const tag = f.verdict === 'BIASED_TRAP' ? `TRAP [${f.traps.join(', ')}]` : f.verdict;
    lines.push(`L${f.line} ${tag}: ${f.question}`);
    if (f.suggested_rewrite) {
      lines.push(`  -> Rewrite: ${f.suggested_rewrite}`);
    }
  }
  return lines.join('\n');
}

async function readStdinText(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function runCli(argv: string[]): Promise<number> {
  const [subcommand, ...rest] = argv;
  if (!subcommand || subcommand === '--help' || subcommand === '-h') {
    printHelp();
    return 0;
  }

  let asJson = false;
  let useStdin = false;
  let failAbove: number | null = null;
  const positionals: string[] = [];

  for (let i = 0; i < rest.length; i++) {
    const tok = rest[i]!;
    if (tok === '--json') {
      asJson = true;
    } else if (tok === '--stdin') {
      useStdin = true;
    } else if (tok === '--fail-above') {
      const val = Number(rest[i + 1]);
      if (!Number.isFinite(val) || val < 0 || val > 100) {
        console.error('Invalid --fail-above value (expected 0-100).');
        return 1;
      }
      failAbove = val;
      i++;
    } else if (tok.startsWith('--')) {
      console.error(`Unknown flag: ${tok}`);
      return 1;
    } else {
      positionals.push(tok);
    }
  }

  let inputText = '';
  if (useStdin) {
    inputText = await readStdinText();
  } else {
    const filePath = positionals[0];
    if (!filePath) {
      printHelp();
      return 1;
    }
    try {
      inputText = await readFile(filePath, 'utf8');
    } catch (err) {
      console.error(`Failed to read ${filePath}: ${err instanceof Error ? err.message : String(err)}`);
      return 1;
    }
  }

  if (subcommand === 'prompt') {
    console.log(buildCustomerSimulatorPrompt(inputText));
    return 0;
  }

  if (subcommand === 'audit') {
    const report = auditQuestions(inputText);
    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(formatHuman(report));
    }
    if (failAbove !== null && report.bias_score > failAbove) {
      return 2;
    }
    return 0;
  }

  console.error(`Unknown subcommand: ${subcommand}`);
  printHelp();
  return 1;
}

const isDirectRun =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() ?? '');
if (isDirectRun) {
  runCli(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 1;
    });
}
