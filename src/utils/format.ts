export function formatINR(value: number, showDecimals = false): string {
  const absVal = Math.abs(value);
  const formatted = absVal.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  return value < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function formatINRPrecise(value: number): string {
  const absVal = Math.abs(value);
  const formatted = absVal.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function formatPctChange(current: number, previous: number): { label: string; direction: 'up' | 'down' | 'flat'; pct: number } {
  if (previous === 0) {
    if (current === 0) return { label: '0.0% vs last month', direction: 'flat', pct: 0 };
    return { label: '+100.0% vs last month', direction: 'up', pct: 100 };
  }
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  const rounded = Math.round(pct * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  return {
    label: `${sign}${rounded.toFixed(1)}% vs last month`,
    direction: rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat',
    pct: rounded,
  };
}

export function formatDateShort(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#2563EB',
  Travel: '#7C3AED',
  Shopping: '#EA580C',
  Entertainment: '#0D9488',
  Bills: '#0284C7',
  Healthcare: '#16A34A',
  Education: '#9333EA',
  Uncategorised: '#64748B',
  Salary: '#16A34A',
  Freelance: '#2563EB',
};

const AUTO_RULES: Record<string, string[]> = {
  Food: ['swiggy', 'zomato', 'restaurant', 'cafe', 'starbucks', 'dominos', 'mcdonald', 'biryani', 'haldiram', 'bigbasket', 'blinkit', 'zepto', 'dmart', 'grocery'],
  Travel: ['uber', 'ola', 'rapido', 'metro', 'dmrc', 'irctc', 'indigo', 'air india', 'makemytrip', 'redbus', 'petrol', 'diesel', 'indian oil', 'fastag'],
  Shopping: ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'meesho', 'croma', 'reliance digital', 'decathlon', 'ikea'],
  Entertainment: ['netflix', 'spotify', 'prime video', 'hotstar', 'bookmyshow', 'pvr', 'inox', 'cinema', 'movie'],
  Bills: ['electricity', 'bescom', 'tata power', 'water bill', 'gas bill', 'indane', 'recharge', 'jio', 'airtel', 'vodafone', 'broadband', 'rent'],
  Healthcare: ['hospital', 'pharmacy', 'medical', 'apollo', 'medplus', 'pharmeasy', '1mg', 'clinic', 'doctor', 'thyrocare'],
  Education: ['college', 'university', 'tuition', 'books', 'course', 'udemy', 'coursera', 'upgrad', 'crossword', 'exam fee'],
};

export function previewAutoCategory(description: string, merchant: string, txType: 'Income' | 'Expense' | 'Refund'): string {
  const combined = `${description} ${merchant}`.toLowerCase();
  if (txType === 'Income') {
    if (combined.includes('freelance') || combined.includes('consulting') || combined.includes('retainer')) return 'Freelance';
    return 'Salary';
  }
  for (const [cat, kws] of Object.entries(AUTO_RULES)) {
    if (kws.some((k) => combined.includes(k))) return cat;
  }
  return 'Uncategorised';
}
