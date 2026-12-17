import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { awardPointsForTransaction } from '../services/rewards';
import { calculateRiskScore } from '../services/fraud';
import { v4 as uuidv4 } from 'uuid';

export const fuelRouter = Router();

function makeReference() {
  const d = new Date();
  const date = d.toISOString().slice(0, 10).replace(/-/g, '');
  return `TPSU-${date}-${uuidv4().slice(0, 6).toUpperCase()}`;
}

fuelRouter.post('/transactions', async (req, res) => {
  const { userId, stationId, pumpId, product, litres, amountNaira } = req.body;

  if (!stationId || !amountNaira) {
    return res.status(400).json({ error: 'stationId and amountNaira required' });
  }

  const risk = calculateRiskScore({
    amountNaira: Number(amountNaira),
    recentTxCount: 0, // would query recent txs
    deviceNearStation: true, // would use lat/lng
    isNewUser: false,
  });

  const tx = await prisma.fuelTransaction.create({
    data: {
      reference: makeReference(),
      userId,
      stationId,
      pumpId,
      product: product || 'PMS',
      litres,
      amountNaira,
      status: 'PENDING',
      riskScore: risk.score,
      metadata: { riskReasons: risk.reasons },
    },
  });

  res.status(201).json(tx);
});

/**
 * Demo endpoint to mark a transaction as PAID and trigger rewards.
 * In production this is called only after verified PSP webhook.
 */
fuelRouter.post('/transactions/:id/mark-paid', async (req, res) => {
  const { id } = req.params;

  const tx = await prisma.fuelTransaction.update({
    where: { id },
    data: { status: 'PAID', paymentRef: `DEMO-${Date.now()}` },
  });

  let rewardResult = null;
  try {
    rewardResult = await awardPointsForTransaction(id);
  } catch (e: any) {
    console.warn('Reward skip:', e.message);
  }

  res.json({ transaction: tx, reward: rewardResult });
});
