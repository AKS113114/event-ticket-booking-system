import { Booking, BookingStatus, Event } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { prisma } from '../lib/prisma';

export type BookingWithEvent = Booking & { event: Event };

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

  async findByUserIdWithEvent(userId: number): Promise<BookingWithEvent[]> {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async cancelAtomicBooking(
    bookingId: number,
    userId: number,
    now: Date,
  ): Promise<BookingWithEvent> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: BookingStatus.CONFIRMED,
          event: {
            dateTime: { gt: now },
          },
        },
        data: {
          status: BookingStatus.CANCELLED,
        },
      });

      if (updated.count === 0) {
        const existing = await tx.booking.findUnique({
          where: { id: bookingId },
          include: { event: true },
        });
        if (!existing) {
          throw new AppError(404, 'Booking not found');
        }
        if (existing.userId !== userId) {
          throw new AppError(403, 'You can only cancel your own bookings');
        }
        if (existing.status === BookingStatus.CANCELLED) {
          throw new AppError(400, 'Booking is already cancelled');
        }
        if (existing.event.dateTime <= now) {
          throw new AppError(400, 'Cannot cancel booking after event has started');
        }
        throw new AppError(400, 'Unable to cancel booking');
      }

      const cancelled = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
      });

      await tx.event.update({
        where: { id: cancelled.eventId },
        data: {
          seatsAvailable: { increment: cancelled.tickets },
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { event: true },
      });
    });
  }
}

export const bookingRepository = new BookingRepository();
