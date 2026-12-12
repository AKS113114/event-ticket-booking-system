import { Request, Response } from 'express';
import { eventService } from '../services/event.service';
import { asyncHandler } from '../utils/asyncHandler';
import { parsePositiveIntId } from '../utils/params';
import { addSeatsSchema } from '../validators/booking.validator';
import {
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

export const createEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const payload = createEventSchema.parse(req.body);
  const event = await eventService.createEvent(payload);
  res.status(201).json({ event });
});

export const getUpcomingEvents = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const events = await eventService.getUpcomingEvents();
    res.status(200).json({ events });
  },
);

export const searchEvents = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const filters = searchEventsQuerySchema.parse(req.query);
  const events = await eventService.searchEvents(filters);
  res.status(200).json({ events });
});

export const updateEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parsePositiveIntId(String(req.params.id), 'event ID');
  const payload = updateEventSchema.parse(req.body);
  const event = await eventService.updateEvent(id, payload);
  res.status(200).json({ event });
});

export const deleteEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parsePositiveIntId(String(req.params.id), 'event ID');
  await eventService.deleteEvent(id);
  res.status(200).json({ message: 'Event deleted successfully' });
});

export const addSeats = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = parsePositiveIntId(String(req.params.id), 'event ID');
  const { seats } = addSeatsSchema.parse(req.body);
  const event = await eventService.addSeats(id, seats);
  res.status(200).json({ event });
});
