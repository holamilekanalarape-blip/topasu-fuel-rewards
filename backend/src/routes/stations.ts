import { Router } from 'express';
import { prisma } from '../lib/prisma';

export const stationsRouter = Router();

stationsRouter.get('/nearby', async (req, res) => {
  // MVP: return all active stations. Later add proper geospatial query.
  const stations = await prisma.station.findMany({
    where: { isActive: true },
    include: { pumps: true, merchant: true },
    take: 50,
  });
  res.json(stations);
});

stationsRouter.get('/:id', async (req, res) => {
  const station = await prisma.station.findUnique({
    where: { id: req.params.id },
    include: { pumps: true, merchant: true },
  });
  if (!station) return res.status(404).json({ error: 'Station not found' });
  res.json(station);
});
