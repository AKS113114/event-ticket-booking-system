import { Request, Response } from 'express';
import { getAuthenticatedUser } from '../middleware/auth.middleware';
import { bookingService } from '../services/booking.service';
import { asyncHandler } from '../utils/asyncHandler';
import { parsePositiveIntId } from '../utils/params';
import { bookEventSchema } from '../validators/booking.validator';

export const bookEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = getAuthenticatedUser(req);
  const eventId = parsePositiveIntId(String(req.params.id), 'event ID');
  const { tickets } = bookEventSchema.parse(req.body);
  const booking = await bookingService.bookTickets(user.userId, eventId, tickets);
  res.status(201).json({ booking });
});

export const getMyBookings = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = getAuthenticatedUser(req);
  const bookings = await bookingService.getMyBookings(user.userId);
  res.status(200).json({ bookings });
});

export const cancelBooking = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const user = getAuthenticatedUser(req);
  const bookingId = parsePositiveIntId(String(req.params.id), 'booking ID');
  const booking = await bookingService.cancelBooking(user.userId, bookingId);
  res.status(200).json({ booking });
});
