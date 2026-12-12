import { Router } from 'express';
import { bookEvent } from '../controllers/booking.controller';
import {
  addSeats,
  createEvent,
  deleteEvent,
  getUpcomingEvents,
  searchEvents,
  updateEvent,
} from '../controllers/event.controller';
import { authenticate, requireAdmin } from '../middleware/auth.middleware';

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get('/search', searchEvents);
eventRouter.get('/', getUpcomingEvents);
eventRouter.post('/', requireAdmin, createEvent);
eventRouter.put('/:id', requireAdmin, updateEvent);
eventRouter.delete('/:id', requireAdmin, deleteEvent);
eventRouter.post('/:id/add-seats', requireAdmin, addSeats);
eventRouter.post('/:id/book', bookEvent);
