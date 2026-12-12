import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { signAuthToken } from '../src/utils/jwt';
import { resetDatabase } from './setup';

describe('My Bookings & Cancellation API', () => {
  let user1Token: string;
  let user2Token: string;
  let user1Id: number;
  let user2Id: number;

  const futureDate = (daysFromNow: number): Date =>
    new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await resetDatabase();

    const passwordHash = await bcrypt.hash('Password123!', 10);
    const user1 = await prisma.user.create({
      data: {
        email: 'alice@bookings.test',
        password: passwordHash,
        name: 'Alice',
        role: 'USER',
      },
    });
    const user2 = await prisma.user.create({
      data: {
        email: 'bob@bookings.test',
        password: passwordHash,
        name: 'Bob',
        role: 'USER',
      },
    });

    user1Id = user1.id;
    user2Id = user2.id;
    user1Token = signAuthToken({ userId: user1.id, email: user1.email, role: user1.role });
    user2Token = signAuthToken({ userId: user2.id, email: user2.email, role: user2.role });
  });

  describe('GET /api/bookings/me', () => {
    it('lists only the authenticated user bookings with event details', async () => {
      const eventA = await prisma.event.create({
        data: {
          eventCode: 'MY-01',
          name: 'Symphony Gala',
          venue: 'Grand Hall',
          category: 'Music',
          dateTime: futureDate(6),
          ticketPrice: 110,
          seatsAvailable: 40,
        },
      });
      const eventB = await prisma.event.create({
        data: {
          eventCode: 'MY-02',
          name: 'Comedy Night',
          venue: 'Laugh Club',
          category: 'Comedy',
          dateTime: futureDate(8),
          ticketPrice: 45,
          seatsAvailable: 25,
        },
      });

      await prisma.booking.create({
        data: {
          userId: user1Id,
          eventId: eventA.id,
          tickets: 2,
          totalPrice: 220,
          status: 'CONFIRMED',
        },
      });
      await prisma.booking.create({
        data: {
          userId: user2Id,
          eventId: eventB.id,
          tickets: 1,
          totalPrice: 45,
          status: 'CONFIRMED',
        },
      });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        userId: user1Id,
        eventId: eventA.id,
        tickets: 2,
        totalPrice: 220,
        status: 'CONFIRMED',
        event: {
          eventCode: 'MY-01',
          name: 'Symphony Gala',
          venue: 'Grand Hall',
        },
      });
    });

    it('returns empty array when user has no bookings', async () => {
      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toEqual([]);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels own CONFIRMED booking before event start and restores seatsAvailable', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CAN-01',
          name: 'Upcoming Expo',
          venue: 'Expo Center',
          category: 'Tech',
          dateTime: futureDate(10),
          ticketPrice: 50,
          seatsAvailable: 17,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: user1Id,
          eventId: event.id,
          tickets: 3,
          totalPrice: 150,
          status: 'CONFIRMED',
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.booking).toMatchObject({
        id: booking.id,
        status: 'CANCELLED',
        tickets: 3,
      });

      const updatedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
      expect(updatedBooking?.status).toBe('CANCELLED');

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(20);
    });

    it('forbids another user from cancelling someone else booking (403)', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CAN-02',
          name: 'Protected Booking Event',
          venue: 'Hall 1',
          category: 'Art',
          dateTime: futureDate(5),
          ticketPrice: 80,
          seatsAvailable: 10,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: user1Id,
          eventId: event.id,
          tickets: 2,
          totalPrice: 160,
          status: 'CONFIRMED',
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${user2Token}`);

      expect(res.status).toBe(403);

      const unchangedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
      expect(unchangedBooking?.status).toBe('CONFIRMED');

      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(10);
    });

    it('rejects cancellation after the event has started (dateTime <= now)', async () => {
      const startedEvent = await prisma.event.create({
        data: {
          eventCode: 'CAN-PAST',
          name: 'Started Event',
          venue: 'Arena',
          category: 'Sports',
          dateTime: new Date(Date.now() - 60 * 1000),
          ticketPrice: 60,
          seatsAvailable: 15,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: user1Id,
          eventId: startedEvent.id,
          tickets: 2,
          totalPrice: 120,
          status: 'CONFIRMED',
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res.status).toBe(400);

      const unchangedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
      expect(unchangedBooking?.status).toBe('CONFIRMED');
    });

    it('rejects cancelling an already CANCELLED booking without double-refunding seats', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CAN-DUP',
          name: 'Double Cancel Test',
          venue: 'Venue X',
          category: 'Music',
          dateTime: futureDate(4),
          ticketPrice: 35,
          seatsAvailable: 10,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: user1Id,
          eventId: event.id,
          tickets: 4,
          totalPrice: 140,
          status: 'CANCELLED',
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res.status).toBe(400);

      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(10);
    });

    it('prevents double seat refund on concurrent cancel requests', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CAN-CONC',
          name: 'Concurrent Cancel Show',
          venue: 'Hall Z',
          category: 'Theater',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 5,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId: user1Id,
          eventId: event.id,
          tickets: 5,
          totalPrice: 250,
          status: 'CONFIRMED',
        },
      });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${booking.id}/cancel`)
          .set('Authorization', `Bearer ${user1Token}`),
        request(app)
          .post(`/api/bookings/${booking.id}/cancel`)
          .set('Authorization', `Bearer ${user1Token}`),
      ]);

      expect([res1.status, res2.status].sort()).toEqual([200, 400]);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(10);
    });

    it('returns 404 for unknown booking ID and 400 for invalid booking ID', async () => {
      const notFoundRes = await request(app)
        .post('/api/bookings/999999/cancel')
        .set('Authorization', `Bearer ${user1Token}`);
      expect(notFoundRes.status).toBe(404);

      const badIdRes = await request(app)
        .post('/api/bookings/abc/cancel')
        .set('Authorization', `Bearer ${user1Token}`);
      expect(badIdRes.status).toBe(400);
    });
  });
});
