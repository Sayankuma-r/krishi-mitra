/**
 * symptomMatcher.ts
 * Keyword → disease offline fallback logic.
 * Used when Plant.id API is unavailable (offline or no API key).
 *
 * Priority-ordered: more specific symptom combos are checked first.
 */

export interface SymptomMatchResult {
  disease: string;
  confidence: number;
  matchedKeywords: string[];
}

interface SymptomRule {
  disease: string;
  keywords: string[];
  baseConfidence: number;
}

const SYMPTOM_RULES: SymptomRule[] = [
  {
    disease: 'Powdery Mildew',
    keywords: ['white powder', 'white coating', 'powdery', 'white dust', 'chalky', 'white film'],
    baseConfidence: 0.82,
  },
  {
    disease: 'Downy Mildew',
    keywords: ['downy', 'grey fuzz', 'gray fuzz', 'purple fuzz', 'yellow patch', 'underside growth'],
    baseConfidence: 0.78,
  },
  {
    disease: 'Mosaic Virus',
    keywords: ['mosaic', 'mottled', 'color variation', 'patchwork', 'distorted leaves', 'crinkled', 'deformed'],
    baseConfidence: 0.75,
  },
  {
    disease: 'Root Rot',
    keywords: ['root rot', 'collapsing', 'stem black', 'stem brown at base', 'crown rot', 'damping off'],
    baseConfidence: 0.80,
  },
  {
    disease: 'Bacterial Blight',
    keywords: ['water soaked', 'water-soaked', 'yellow halo', 'angular spot', 'lesion', 'ooze', 'bacterial'],
    baseConfidence: 0.74,
  },
  {
    disease: 'Leaf Blight',
    keywords: ['blight', 'dead leaves', 'sudden wilt', 'brown edge', 'tip burn', 'leaf death'],
    baseConfidence: 0.76,
  },
  {
    disease: 'Wheat Rust',
    keywords: ['rust', 'orange pustule', 'rusty', 'brown pustule', 'yellow streak', 'striped yellow'],
    baseConfidence: 0.83,
  },
  {
    disease: 'Rice Blast',
    keywords: ['blast', 'diamond shaped', 'gray center spot', 'neck rot', 'panicle blast', 'eye shaped'],
    baseConfidence: 0.80,
  },
  {
    disease: 'Aphid Infestation',
    keywords: ['aphid', 'aphids', 'tiny insects', 'sticky leaves', 'honeydew', 'ant trail', 'curling', 'leaf curl'],
    baseConfidence: 0.85,
  },
  {
    disease: 'Pest Damage',
    keywords: ['holes', 'eaten', 'chewed', 'caterpillar', 'insect', 'bug', 'larva', 'worm', 'bite marks'],
    baseConfidence: 0.80,
  },
  {
    disease: 'Fungal Infection',
    keywords: ['spots', 'brown spots', 'black spots', 'dark spots', 'circular spots', 'lesion', 'mold', 'fungus'],
    baseConfidence: 0.65,
  },
  {
    disease: 'Nutrient Deficiency',
    keywords: ['yellow', 'yellowing', 'pale', 'light green', 'stunted', 'slow growth', 'purple tinge', 'chlorosis'],
    baseConfidence: 0.65,
  },
];

/**
 * Matches a free-text symptom description against known disease symptom rules.
 * Returns the best-matching disease, a scaled confidence score, and the matched keywords.
 *
 * If no keywords match, returns a generic "General Care Needed" result.
 */
export function matchSymptoms(symptomText: string): SymptomMatchResult {
  const lower = symptomText.toLowerCase();

  let bestMatch: SymptomMatchResult | null = null;
  let bestScore = 0;

  for (const rule of SYMPTOM_RULES) {
    const matched = rule.keywords.filter((kw) => lower.includes(kw));
    if (matched.length === 0) continue;

    // Score = base confidence + bonus for each additional matched keyword (max +0.15)
    const bonus = Math.min((matched.length - 1) * 0.05, 0.15);
    const score = rule.baseConfidence + bonus;

    if (score > bestScore) {
      bestScore = score;
      bestMatch = {
        disease: rule.disease,
        confidence: Math.min(score, 0.95), // cap at 95%
        matchedKeywords: matched,
      };
    }
  }

  if (bestMatch) {
    return bestMatch;
  }

  // No match — generic recommendation
  return {
    disease: 'General Care Needed',
    confidence: 0.45,
    matchedKeywords: [],
  };
}

/**
 * Returns true if a symptom description suggests a likely disease
 * (confidence above 0.6 threshold).
 */
export function hasLikelyDisease(symptomText: string): boolean {
  const result = matchSymptoms(symptomText);
  return result.confidence >= 0.6 && result.disease !== 'General Care Needed';
}

export default matchSymptoms;
