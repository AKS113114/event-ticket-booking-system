import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { signAuthToken } from '../src/utils/jwt';
import { resetDatabase } from './setup';

describe('Seat Management & Atomic Booking API', () => {
  let adminToken: string;
  let userToken: string;
  let secondUserToken: string;
  let userId: number;

  const futureDate = (daysFromNow: number): Date =>
    new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await resetDatabase();

    const passwordHash = await bcrypt.hash('Password123!', 10);
    const admin = await prisma.user.create({
      data: {
        email: 'admin@booking.test',
        password: passwordHash,
        name: 'Booking Admin',
        role: 'ADMIN',
      },
    });
    const user1 = await prisma.user.create({
      data: {
        email: 'user1@booking.test',
        password: passwordHash,
        name: 'User One',
        role: 'USER',
      },
    });
    const user2 = await prisma.user.create({
      data: {
        email: 'user2@booking.test',
        password: passwordHash,
        name: 'User Two',
        role: 'USER',
      },
    });

    userId = user1.id;
    adminToken = signAuthToken({ userId: admin.id, email: admin.email, role: admin.role });
    userToken = signAuthToken({ userId: user1.id, email: user1.email, role: user1.role });
    secondUserToken = signAuthToken({ userId: user2.id, email: user2.email, role: user2.role });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to increment seatsAvailable with whole integer >= 1', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'SEATS-01',
          name: 'Seat Expansion Show',
          venue: 'Arena',
          category: 'Music',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 15 });

      expect(res.status).toBe(200);
      expect(res.body.event.seatsAvailable).toBe(25);

      const updated = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updated?.seatsAvailable).toBe(25);
    });

    it('rejects non-integer, zero, or negative seats with 400', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'SEATS-02',
          name: 'Validation Show',
          venue: 'Arena',
          category: 'Music',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 10,
        },
      });

      for (const seats of [1.5, 0, -3]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats });
        expect(res.status).toBe(400);
      }
    });

    it('denies non-admin USER with 403 and returns 404 for unknown event', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'SEATS-03',
          name: 'Protected Show',
          venue: 'Arena',
          category: 'Music',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 10,
        },
      });

      const forbiddenRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 5 });
      expect(forbiddenRes.status).toBe(403);

      const notFoundRes = await request(app)
        .post('/api/events/999999/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 });
      expect(notFoundRes.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets atomically, decrements seatsAvailable, and snapshots totalPrice', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BOOK-01',
          name: 'Jazz Festival',
          venue: 'Blue Note',
          category: 'Music',
          dateTime: futureDate(7),
          ticketPrice: 75.5,
          seatsAvailable: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        userId,
        eventId: event.id,
        tickets: 3,
        totalPrice: 226.5,
        status: 'CONFIRMED',
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(7);

      // Admin updates ticketPrice later; existing booking must retain original totalPrice
      const priceUpdateRes = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 120 });
      expect(priceUpdateRes.status).toBe(200);

      const persistedBooking = await prisma.booking.findUnique({
        where: { id: res.body.booking.id },
      });
      expect(persistedBooking?.totalPrice).toBe(226.5);
    });

    it('rejects decimal, zero, or negative ticket counts with 400', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BOOK-02',
          name: 'Rock Show',
          venue: 'Stadium',
          category: 'Music',
          dateTime: futureDate(5),
          ticketPrice: 40,
          seatsAvailable: 10,
        },
      });

      for (const tickets of [1.5, 0, -2]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets });
        expect(res.status).toBe(400);
      }
    });

    it('rejects booking when requested tickets exceed seatsAvailable', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BOOK-03',
          name: 'Limited Show',
          venue: 'Club',
          category: 'Comedy',
          dateTime: futureDate(5),
          ticketPrice: 30,
          seatsAvailable: 2,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(400);
      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(2);
    });

    it('rejects booking for past events (dateTime <= now)', async () => {
      const pastEvent = await prisma.event.create({
        data: {
          eventCode: 'PAST-BOOK',
          name: 'Old Show',
          venue: 'Theater',
          category: 'Drama',
          dateTime: new Date(Date.now() - 60 * 60 * 1000),
          ticketPrice: 25,
          seatsAvailable: 20,
        },
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const res = await request(app)
        .post('/api/events/999999/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });

    it('prevents overselling under concurrent booking requests', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CONC-01',
          name: 'Hot Ticket Concert',
          venue: 'Main Arena',
          category: 'Music',
          dateTime: futureDate(10),
          ticketPrice: 100,
          seatsAvailable: 4,
        },
      });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 3 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${secondUserToken}`)
          .send({ tickets: 3 }),
      ]);

      const statuses = [res1.status, res2.status].sort();
      expect(statuses).toEqual([201, 400]);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(1);

      const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
      expect(bookings).toHaveLength(1);
      expect(bookings[0].tickets).toBe(3);
    });
  });
});
