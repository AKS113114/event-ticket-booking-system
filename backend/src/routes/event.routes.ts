import { Router } from 'express';
import {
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
