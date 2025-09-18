import { NextResponse } from 'next/server'

// Expanded, still rule-based suggestions (OTC-focused). Avoids antibiotics/steroids.
const KEYWORDS: Array<{ variants: string[]; suggestions: string[] }> = [
  { variants: ['fever', 'temperature', 'pyrexia'], suggestions: ['Paracetamol 500mg', 'Hydration, rest'] },
  { variants: ['headache', 'migraine', 'headpain'], suggestions: ['Paracetamol 500mg'] },
  { variants: ['bodyache', 'myalgia', 'pain', 'backpain', 'jointpain'], suggestions: ['Ibuprofen 200mg with food', 'Topical diclofenac gel'] },
  { variants: ['cold', 'rhinitis', 'sneeze', 'runny', 'nose block'], suggestions: ['Cetirizine 10mg (night)', 'Steam inhalation'] },
  { variants: ['cough', 'throat', 'sputum', 'phlegm'], suggestions: ['Dextromethorphan (dry cough)', 'Ambroxol (wet cough)'] },
  { variants: ['allergy', 'itch', 'urticaria', 'rash'], suggestions: ['Loratadine 10mg', 'Cetirizine 10mg (night)'] },
  { variants: ['acidity', 'acid', 'gastric', 'heartburn', 'reflux'], suggestions: ['Pantoprazole 40mg before breakfast', 'Antacid syrup as needed'] },
  { variants: ['vomit', 'nausea'], suggestions: ['Oral rehydration solution', 'Doxylamine + Pyridoxine (if needed)'] },
]

const USES: Record<string, string> = {
  'Paracetamol 500mg': 'Reduces fever and mild to moderate pain.',
  'Hydration, rest': 'Supportive care for fever and viral symptoms.',
  'Ibuprofen 200mg with food': 'NSAID for inflammatory pain; avoid if gastric issues.',
  'Topical diclofenac gel': 'Local pain relief for muscle/joint aches.',
  'Cetirizine 10mg (night)': 'Antihistamine for runny nose, sneezing, allergy.',
  'Steam inhalation': 'Relieves nasal congestion; supportive.',
  'Dextromethorphan (dry cough)': 'Cough suppressant for non-productive cough.',
  'Ambroxol (wet cough)': 'Mucolytic to thin mucus and ease expectoration.',
  'Loratadine 10mg': 'Non-drowsy antihistamine for allergy/itching.',
  'Pantoprazole 40mg before breakfast': 'PPI for acidity and reflux (short-term).',
  'Antacid syrup as needed': 'Quick relief for heartburn/acidity.',
  'Doxylamine + Pyridoxine (if needed)': 'For nausea; consult physician if persistent.',
}

function normalize(text: string): string[] {
  const onlyLetters = text.toLowerCase().replace(/[^a-z\s]/g, ' ')
  return onlyLetters
    .split(/\s+/)
    .filter(w => w.length >= 2)
}

function editDistanceLevenshtein(a: string, b: string): number {
  const n = a.length, m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = 0; i <= n; i++) dp[i][0] = i
  for (let j = 0; j <= m; j++) dp[0][j] = j
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      )
    }
  }
  return dp[n][m]
}

function isFuzzyMatch(token: string, variant: string): boolean {
  if (token.includes(variant) || variant.includes(token)) return true
  const dist = editDistanceLevenshtein(token, variant)
  return dist <= 1 // tolerate one OCR typo
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const text: string = String(body?.text ?? '')
    const tokens = normalize(text)

    const matched = new Set<string>()
    for (const entry of KEYWORDS) {
      const hit = tokens.some(t => entry.variants.some(v => isFuzzyMatch(t, v)))
      if (hit) entry.suggestions.forEach(s => matched.add(s))
    }

    const suggestions = Array.from(matched)
    const items = suggestions.map(name => ({ name, use: USES[name] || '' }))
    return NextResponse.json({ suggestions, items })
  } catch (e) {
    return NextResponse.json({ suggestions: [], items: [] }, { status: 200 })
  }
}


