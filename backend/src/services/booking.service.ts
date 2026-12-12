import { Booking } from '@prisma/client';
import { bookingRepository, BookingRepository } from '../repositories/booking.repository';

export class BookingService {
  constructor(private readonly bookings: BookingRepository = bookingRepository) {}

  async bookTickets(userId: number, eventId: number, tickets: number): Promise<Booking> {
    return this.bookings.createAtomicBooking(userId, eventId, tickets, new Date());
  }
}

export const bookingService = new BookingService();
