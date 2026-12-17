import { Router } from 'express';
import { prisma } from '../lib/prisma';

export const merchantRouter = Router();

merchantRouter.get('/dashboard', async (_req, res) => {
  // Demo aggregate – in production filter by merchantId from auth
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const txs = await prisma.fuelTransaction.findMany({
    where: { createdAt: { gte: today }, status: 'PAID' },
  });

  const sales = txs.reduce((sum, t) => sum + Number(t.amountNaira), 0);
  const count = txs.length;

  res.json({
    today: {
      fuelSalesNaira: sales,
      transactions: count,
      topasuUsers: new Set(txs.map((t) => t.userId).filter(Boolean)).size,
    },
  });
});
