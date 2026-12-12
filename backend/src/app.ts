import express from 'express';
import { authenticate } from './middleware/auth.middleware';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './routes/auth.routes';
import { eventRouter } from './routes/event.routes';

export const app = express();

app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/events', eventRouter);
app.use('/api/bookings', authenticate);

app.use(errorHandler);

export default app;
