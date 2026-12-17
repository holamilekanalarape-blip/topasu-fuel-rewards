import { prisma } from '../lib/prisma';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * Core Rewards Engine
 * Calculates points from a paid fuel transaction and writes immutable ledger entries.
 */
export async function awardPointsForTransaction(transactionId: string) {
  const tx = await prisma.fuelTransaction.findUnique({
    where: { id: transactionId },
    include: { user: true },
  });

  if (!tx || tx.status !== 'PAID' || !tx.userId) {
    throw new Error('Transaction not eligible for rewards');
  }

  // Load active rule (simple version – take the first active rule)
  const rule = await prisma.rewardRule.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
  });

  const pointsPerHundred = rule ? Number(rule.pointsPerHundredNaira) : 1;
  const multiplier = rule ? Number(rule.multiplier) : 1;

  const amount = Number(tx.amountNaira);
  const rawPoints = (amount / 100) * pointsPerHundred * multiplier;
  const points = Math.floor(rawPoints * 100) / 100; // 2 decimal places

  if (points <= 0) return { points: 0 };

  // Write ledger entry
  const entry = await prisma.rewardLedger.create({
    data: {
      userId: tx.userId,
      fuelTransactionId: tx.id,
      type: 'REWARD_EARNED',
      amount: new Decimal(points),
      description: `Reward for fuel purchase ${tx.reference}`,
      metadata: {
        amountNaira: amount,
        ruleId: rule?.id,
        pointsPerHundred,
        multiplier,
      },
    },
  });

  // Update cached wallet balance
  await prisma.wallet.upsert({
    where: { userId: tx.userId },
    create: {
      userId: tx.userId,
      pointsBalance: new Decimal(points),
      fuelCreditNaira: new Decimal(0),
    },
    update: {
      pointsBalance: { increment: points },
    },
  });

  return { points, entryId: entry.id };
}

export async function redeemPoints(userId: string, pointsToRedeem: number) {
  if (pointsToRedeem <= 0) throw new Error('Invalid amount');

  const wallet = await prisma.wallet.findUnique({ where: { userId } });
  if (!wallet || Number(wallet.pointsBalance) < pointsToRedeem) {
    throw new Error('Insufficient points');
  }

  // 1 point = ₦1 fuel credit in this MVP (configurable later)
  const fuelCredit = pointsToRedeem;

  await prisma.$transaction(async (prismaTx) => {
    await prismaTx.rewardLedger.create({
      data: {
        userId,
        type: 'REWARD_REDEEMED',
        amount: new Decimal(-pointsToRedeem),
        description: `Redeemed ${pointsToRedeem} points for fuel credit`,
      },
    });

    await prismaTx.wallet.update({
      where: { userId },
      data: {
        pointsBalance: { decrement: pointsToRedeem },
        fuelCreditNaira: { increment: fuelCredit },
      },
    });
  });

  return { pointsRedeemed: pointsToRedeem, fuelCreditAdded: fuelCredit };
}

export async function getPointsBalance(userId: string) {
  // Preferred: sum of ledger (source of truth)
  const result = await prisma.rewardLedger.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  return Number(result._sum.amount || 0);
}
