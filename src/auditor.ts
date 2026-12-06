export type TrapType =
  | 'hypothetical'
  | 'compliment_seeking'
  | 'future_promise'
  | 'leading_biased'
  | 'pitching_solution';

export type QuestionVerdict = 'BIASED_TRAP' | 'PAST_FACT_OK' | 'NEUTRAL_OK';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface QuestionFinding {
  line: number;
  question: string;
  verdict: QuestionVerdict;
  traps: TrapType[];
  suggested_rewrite: string | null;
}

export interface MomTestReport {
  bias_score: number;
  risk_level: RiskLevel;
  total_questions: number;
  biased_count: number;
  clean_count: number;
  trap_counts: Record<TrapType, number>;
  findings: QuestionFinding[];
}

interface TrapRule {
  type: TrapType;
  weight: number;
  pattern: RegExp;
  rewrite: string;
}

const TRAP_RULES: TrapRule[] = [
  {
    type: 'future_promise',
    weight: 26,
    pattern:
      /(?:pagarías|pagarias|cuánto\s+pagarías|cuanto\s+pagarias|te\s+suscribirías|te\s+suscribirias|estarías\s+dispuesto\s+a\s+pagar|estarias\s+dispuesto\s+a\s+pagar|would\s+you\s+pay|how\s+much\s+would\s+you\s+pay|would\s+you\s+subscribe|will\s+you\s+buy)/i,
    rewrite:
      '¿Cuánto dinero o tiempo estás gastando actualmente cada mes para resolver este problema (herramientas, equipo o parches)?',
  },
  {
    type: 'hypothetical',
    weight: 24,
    pattern:
      /(?:usarías|usarias|comprarías|comprarias|probarías|probarias|descargarías|descargarias|qué\s+harías\s+si|que\s+harias\s+si|si\s+tuvieras|si\s+existiera|would\s+you\s+use|would\s+you\s+buy|would\s+you\s+try|if\s+we\s+built|if\s+there\s+were|do\s+you\s+think\s+you\s+would)/i,
    rewrite:
      'Cuéntame de la última vez que te pasó esto: ¿qué hiciste paso a paso ese día y dónde se trabó?',
  },
  {
    type: 'compliment_seeking',
    weight: 22,
    pattern:
      /(?:te\s+gusta\s+mi|qué\s+te\s+parece\s+mi|que\s+te\s+parece\s+mi|qué\s+opinas\s+de|que\s+opinas\s+de|crees\s+que\s+es\s+buena\s+idea|suena\s+útil|suena\s+util|ves\s+valor\s+en|do\s+you\s+like\s+my|what\s+do\s+you\s+think\s+of\s+my|is\s+this\s+a\s+good\s+idea|does\s+that\s+sound\s+useful)/i,
    rewrite:
      '¿Qué es lo más frustrante de cómo manejas este proceso hoy y qué alternativa probaste ya para solucionarlo?',
  },
  {
    type: 'pitching_solution',
    weight: 22,
    pattern:
      /(?:mi\s+idea|mi\s+startup|nuestra\s+app|nuestra\s+plataforma|nuestro\s+producto|mi\s+herramienta|estoy\s+creando|estamos\s+construyendo|our\s+app|our\s+platform|our\s+product|my\s+startup|my\s+idea|we\s+are\s+building)/i,
    rewrite:
      'Sin mencionar ninguna solución: ¿qué parte de tu flujo semanal actual te quita más horas o genera más errores?',
  },
  {
    type: 'leading_biased',
    weight: 20,
    pattern:
      /(?:no\s+crees\s+que|verdad\s+que|cierto\s+que|obviamente|no\s+es\s+molesto|don't\s+you\s+think|wouldn't\s+you\s+agree|isn't\s+it\s+annoying|obviously)/i,
    rewrite:
      '¿Cómo manejas actualmente esa situación y qué consecuencias reales tuvo la última vez que falló?',
  },
];

const PAST_FACT_RE =
  /(?:última\s+vez|ultima\s+vez|actualmente|hoy\s+en\s+día|qué\s+herramientas\s+usas|que\s+herramientas\s+usas|cuánto\s+tiempo|cuanto\s+tiempo|cuánto\s+te\s+costó|cuanto\s+te\s+costo|last\s+time|currently|what\s+tools\s+do\s+you\s+use|walk\s+me\s+through)/i;

function extractQuestions(raw: string): Array<{ line: number; text: string }> {
  const out: Array<{ line: number; text: string }> = [];
  let inFence = false;
  for (const [idx, lineText] of raw.split(/\r?\n/).entries()) {
    const trimmed = lineText.trim();
    if (trimmed.startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence || !trimmed || trimmed.startsWith('#') || trimmed === '---') continue;
    const cleaned = trimmed.replace(/^(?:[-*+]|\d+[.)]|>)\s+/, '').trim();
    if (!cleaned) continue;
    out.push({ line: idx + 1, text: cleaned });
  }
  return out;
}

function riskLevel(score: number): RiskLevel {
  if (score >= 70) return 'CRITICAL';
  if (score >= 40) return 'HIGH';
  if (score >= 15) return 'MEDIUM';
  return 'LOW';
}

export function auditQuestions(raw: string): MomTestReport {
  const items = extractQuestions(raw);
  const trapCounts: Record<TrapType, number> = {
    hypothetical: 0,
    compliment_seeking: 0,
    future_promise: 0,
    leading_biased: 0,
    pitching_solution: 0,
  };

  const findings: QuestionFinding[] = [];
  let biasedCount = 0;
  let cleanCount = 0;
  let totalWeight = 0;

  for (const item of items) {
    const matched = TRAP_RULES.filter((r) => r.pattern.test(item.text));
    if (matched.length > 0) {
      biasedCount++;
      const traps = matched.map((m) => m.type);
      for (const t of traps) trapCounts[t]++;
      totalWeight += matched.reduce((acc, m) => acc + m.weight, 0);
      findings.push({
        line: item.line,
        question: item.text,
        verdict: 'BIASED_TRAP',
        traps,
        suggested_rewrite: matched[0]!.rewrite,
      });
    } else {
      cleanCount++;
      const verdict: QuestionVerdict = PAST_FACT_RE.test(item.text) ? 'PAST_FACT_OK' : 'NEUTRAL_OK';
      findings.push({
        line: item.line,
        question: item.text,
        verdict,
        traps: [],
        suggested_rewrite: null,
      });
    }
  }

  const total = findings.length;
  let biasScore = 0;
  if (total > 0 && biasedCount > 0) {
    const avgWeight = totalWeight / total;
    const ratioBoost = (biasedCount / total) * 45;
    biasScore = Math.max(0, Math.min(100, Math.round(avgWeight + ratioBoost)));
  }

  return {
    bias_score: biasScore,
    risk_level: riskLevel(biasScore),
    total_questions: total,
    biased_count: biasedCount,
    clean_count: cleanCount,
    trap_counts: trapCounts,
    findings,
  };
}
