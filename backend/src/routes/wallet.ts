import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { redeemPoints, getPointsBalance } from '../services/rewards';

export const walletRouter = Router();

walletRouter.get('/:userId', async (req, res) => {
  const { userId } = req.params;

  const wallet = await prisma.wallet.findUnique({ where: { userId } });
  const ledgerBalance = await getPointsBalance(userId);
  const recent = await prisma.rewardLedger.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  res.json({
    pointsBalance: ledgerBalance,
    fuelCreditNaira: wallet ? Number(wallet.fuelCreditNaira) : 0,
    recentLedger: recent,
  });
});

walletRouter.post('/:userId/redeem', async (req, res) => {
  const { userId } = req.params;
  const { points } = req.body;

  try {
    const result = await redeemPoints(userId, Number(points));
    res.json(result);
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});
