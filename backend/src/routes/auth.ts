import { Router } from 'express';
import { prisma } from '../lib/prisma';
import jwt from 'jsonwebtoken';

export const authRouter = Router();

// Demo OTP store (replace with Redis + SMS provider in production)
const otpStore = new Map<string, string>();

authRouter.post('/request-otp', async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: 'Phone required' });

  const otp = '123456'; // demo only
  otpStore.set(phone, otp);

  // In production: send via Termii / Africa's Talking / etc.
  console.log(`[DEMO OTP] ${phone} → ${otp}`);

  res.json({ message: 'OTP sent (demo: 123456)' });
});

authRouter.post('/verify-otp', async (req, res) => {
  const { phone, otp, firstName, lastName } = req.body;
  if (!phone || !otp) return res.status(400).json({ error: 'Phone and OTP required' });

  const expected = otpStore.get(phone);
  if (expected !== otp) return res.status(401).json({ error: 'Invalid OTP' });

  let user = await prisma.user.findUnique({ where: { phone } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        phone,
        firstName,
        lastName,
        isVerified: true,
        wallet: { create: {} },
      },
    });
  } else {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true, firstName: firstName || user.firstName, lastName: lastName || user.lastName },
    });
  }

  const token = jwt.sign(
    { userId: user.id, role: user.role },
    process.env.JWT_SECRET || 'dev-secret',
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: {
      id: user.id,
      phone: user.phone,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
  });
});
