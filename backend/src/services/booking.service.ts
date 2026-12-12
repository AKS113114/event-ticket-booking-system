import { Booking } from '@prisma/client';
import {
  bookingRepository,
  BookingRepository,
  BookingWithEvent,
} from '../repositories/booking.repository';

export class BookingService {
  constructor(private readonly bookings: BookingRepository = bookingRepository) {}

  async bookTickets(userId: number, eventId: number, tickets: number): Promise<Booking> {
    return this.bookings.createAtomicBooking(userId, eventId, tickets, new Date());
  }

  async getMyBookings(userId: number): Promise<BookingWithEvent[]> {
    return this.bookings.findByUserIdWithEvent(userId);
  }

  async cancelBooking(userId: number, bookingId: number): Promise<BookingWithEvent> {
    return this.bookings.cancelAtomicBooking(bookingId, userId, new Date());
  }
}

export const bookingService = new BookingService();
