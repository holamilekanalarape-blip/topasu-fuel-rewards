/**
 * Simple risk scoring for MVP.
 * In production this becomes a full rules + ML engine.
 */
export function calculateRiskScore(input: {
  amountNaira: number;
  recentTxCount: number;
  deviceNearStation: boolean;
  isNewUser: boolean;
}): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  if (input.amountNaira > 200000) {
    score += 25;
    reasons.push('High amount');
  }
  if (input.recentTxCount > 5) {
    score += 30;
    reasons.push('High frequency');
  }
  if (!input.deviceNearStation) {
    score += 40;
    reasons.push('Location mismatch');
  }
  if (input.isNewUser && input.amountNaira > 50000) {
    score += 15;
    reasons.push('New user large transaction');
  }

  return { score: Math.min(score, 100), reasons };
}
