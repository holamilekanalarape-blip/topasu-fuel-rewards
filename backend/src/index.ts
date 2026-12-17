import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { authRouter } from './routes/auth';
import { stationsRouter } from './routes/stations';
import { fuelRouter } from './routes/fuel';
import { walletRouter } from './routes/wallet';
import { merchantRouter } from './routes/merchant';
import { adminRouter } from './routes/admin';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'topasu-api', version: '0.1.0' });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/stations', stationsRouter);
app.use('/api/v1/fuel', fuelRouter);
app.use('/api/v1/wallet', walletRouter);
app.use('/api/v1/merchant', merchantRouter);
app.use('/api/v1/admin', adminRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
  });
});

app.listen(PORT, () => {
  console.log(`TOPASU API running on http://localhost:${PORT}`);
});
