import { Booking, BookingStatus } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { prisma } from '../lib/prisma';

export class BookingRepository {
  async createAtomicBooking(
    userId: number,
    eventId: number,
    tickets: number,
    now: Date,
  ): Promise<Booking> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          seatsAvailable: { gte: tickets },
          dateTime: { gt: now },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (updated.count === 0) {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event) {
          throw new AppError(404, 'Event not found');
        }
        if (event.dateTime <= now) {
          throw new AppError(400, 'Cannot book tickets for a past event');
        }
        throw new AppError(400, 'Not enough seats available');
      }

      const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      const totalPrice = event.ticketPrice * tickets;

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: BookingStatus.CONFIRMED,
        },
      });
    });
  }
}

export const bookingRepository = new BookingRepository();
