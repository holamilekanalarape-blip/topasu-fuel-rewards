import { Router } from 'express';
import { prisma } from '../lib/prisma';

export const adminRouter = Router();

adminRouter.get('/overview', async (_req, res) => {
  const [users, stations, txs, rewards] = await Promise.all([
    prisma.user.count(),
    prisma.station.count(),
    prisma.fuelTransaction.count(),
    prisma.rewardLedger.aggregate({ _sum: { amount: true } }),
  ]);

  res.json({
    users,
    stations,
    transactions: txs,
    totalRewardsIssued: Number(rewards._sum.amount || 0),
  });
});

adminRouter.post('/reward-rules', async (req, res) => {
  const { name, pointsPerHundredNaira, multiplier, description } = req.body;
  const rule = await prisma.rewardRule.create({
    data: {
      name,
      description,
      pointsPerHundredNaira: pointsPerHundredNaira || 1,
      multiplier: multiplier || 1,
      isActive: true,
    },
  });
  res.status(201).json(rule);
});
