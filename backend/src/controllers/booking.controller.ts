import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { bookingService } from '../services/booking.service';
import { asyncHandler } from '../utils/asyncHandler';
import { parsePositiveIntId } from '../utils/params';
import { bookEventSchema } from '../validators/booking.validator';

export const bookEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'Authentication required');
  }

  const eventId = parsePositiveIntId(String(req.params.id), 'event ID');
  const { tickets } = bookEventSchema.parse(req.body);
  const booking = await bookingService.bookTickets(req.user.userId, eventId, tickets);
  res.status(201).json({ booking });
});
