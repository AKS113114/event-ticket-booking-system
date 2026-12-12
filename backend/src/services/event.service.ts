import { Event } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { eventRepository, EventRepository } from '../repositories/event.repository';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

export class EventService {
  constructor(private readonly events: EventRepository = eventRepository) {}

  async createEvent(input: CreateEventInput): Promise<Event> {
    const existing = await this.events.findByEventCode(input.eventCode);
    if (existing) {
      throw new AppError(409, `Event code "${input.eventCode}" already exists`);
    }

    return this.events.create(input);
  }

  async getUpcomingEvents(): Promise<Event[]> {
    return this.events.findUpcoming(new Date());
  }

  async searchEvents(filters: SearchEventsQuery): Promise<Event[]> {
    return this.events.search(filters);
  }

  private async getEventOrThrow(id: number): Promise<Event> {
    const existing = await this.events.findById(id);
    if (!existing) {
      throw new AppError(404, 'Event not found');
    }
    return existing;
  }

  async updateEvent(id: number, input: UpdateEventInput): Promise<Event> {
    const existing = await this.getEventOrThrow(id);

    if (input.eventCode && input.eventCode !== existing.eventCode) {
      const codeOwner = await this.events.findByEventCode(input.eventCode);
      if (codeOwner) {
        throw new AppError(409, `Event code "${input.eventCode}" already exists`);
      }
    }

    return this.events.update(id, input);
  }

  async deleteEvent(id: number): Promise<void> {
    await this.getEventOrThrow(id);
    await this.events.delete(id);
  }

  async addSeats(id: number, seats: number): Promise<Event> {
    await this.getEventOrThrow(id);
    return this.events.incrementSeats(id, seats);
  }
}

export const eventService = new EventService();
