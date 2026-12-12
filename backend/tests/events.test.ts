import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { signAuthToken } from '../src/utils/jwt';
import { resetDatabase } from './setup';

describe('Events CRUD & Search API', () => {
  let adminToken: string;
  let userToken: string;

  const futureDate = (daysFromNow: number): string => {
    const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
    return date.toISOString();
  };

  beforeEach(async () => {
    await resetDatabase();

    const passwordHash = await bcrypt.hash('Password123!', 10);
    const admin = await prisma.user.create({
      data: {
        email: 'admin@events.test',
        password: passwordHash,
        name: 'Event Admin',
        role: 'ADMIN',
      },
    });
    const user = await prisma.user.create({
      data: {
        email: 'user@events.test',
        password: passwordHash,
        name: 'Event User',
        role: 'USER',
      },
    });

    adminToken = signAuthToken({ userId: admin.id, email: admin.email, role: admin.role });
    userToken = signAuthToken({ userId: user.id, email: user.email, role: user.role });
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event', async () => {
      const dateTime = futureDate(10);
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'TECH-2027',
          name: 'Tech Summit',
          venue: 'Convention Center',
          category: 'Technology',
          dateTime,
          ticketPrice: 99.5,
          seatsAvailable: 150,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'TECH-2027',
        name: 'Tech Summit',
        venue: 'Convention Center',
        category: 'Technology',
        ticketPrice: 99.5,
        seatsAvailable: 150,
      });

      const saved = await prisma.event.findUnique({ where: { eventCode: 'TECH-2027' } });
      expect(saved).not.toBeNull();
    });

    it('rejects non-admin USER with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'TECH-2027',
          name: 'Tech Summit',
          venue: 'Convention Center',
          category: 'Technology',
          dateTime: futureDate(10),
          ticketPrice: 99.5,
          seatsAvailable: 150,
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409', async () => {
      await prisma.event.create({
        data: {
          eventCode: 'DUP-001',
          name: 'First Event',
          venue: 'Hall A',
          category: 'Music',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 50,
          seatsAvailable: 100,
        },
      });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DUP-001',
          name: 'Second Event',
          venue: 'Hall B',
          category: 'Music',
          dateTime: futureDate(8),
          ticketPrice: 75,
          seatsAvailable: 80,
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toBeTruthy();
    });

    it('rejects invalid event payload with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '',
          name: 'Invalid Event',
          venue: 'Hall A',
          category: 'Music',
          dateTime: 'not-a-date',
          ticketPrice: -10,
          seatsAvailable: 12.5,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events ordered by dateTime', async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-01',
            name: 'Past Concert',
            venue: 'Old Arena',
            category: 'Music',
            dateTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
            ticketPrice: 40,
            seatsAvailable: 10,
          },
          {
            eventCode: 'UP-02',
            name: 'Later Conference',
            venue: 'Hall B',
            category: 'Tech',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 120,
            seatsAvailable: 200,
          },
          {
            eventCode: 'UP-01',
            name: 'Sooner Meetup',
            venue: 'Hall A',
            category: 'Tech',
            dateTime: new Date(futureDate(3)),
            ticketPrice: 20,
            seatsAvailable: 50,
          },
        ],
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-01',
        'UP-02',
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'MUS-01',
            name: 'Indie Rock Night',
            venue: 'Madison Square',
            category: 'Music',
            dateTime: new Date('2027-03-10T19:00:00.000Z'),
            ticketPrice: 60,
            seatsAvailable: 100,
          },
          {
            eventCode: 'TECH-01',
            name: 'TypeScript Conf',
            venue: 'Moscone Center',
            category: 'Technology',
            dateTime: new Date('2027-04-15T09:00:00.000Z'),
            ticketPrice: 150,
            seatsAvailable: 300,
          },
          {
            eventCode: 'ART-01',
            name: 'Modern Art Gala',
            venue: 'City Museum',
            category: 'Art',
            dateTime: new Date('2027-05-20T18:00:00.000Z'),
            ticketPrice: 90,
            seatsAvailable: 75,
          },
        ],
      });
    });

    it('filters by name, venue, and category', async () => {
      const byName = await request(app)
        .get('/api/events/search?name=Rock')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('MUS-01');

      const byVenue = await request(app)
        .get('/api/events/search?venue=Moscone')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('TECH-01');

      const byCategory = await request(app)
        .get('/api/events/search?category=Art')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('ART-01');
    });

    it('filters by startDate, endDate, minPrice, and maxPrice', async () => {
      const byDate = await request(app)
        .get('/api/events/search?startDate=2027-04-01&endDate=2027-04-30')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body.events).toHaveLength(1);
      expect(byDate.body.events[0].eventCode).toBe('TECH-01');

      const byPrice = await request(app)
        .get('/api/events/search?minPrice=70&maxPrice=120')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe('ART-01');
    });

    it('rejects invalid price query parameters with 400', async () => {
      const res = await request(app)
        .get('/api/events/search?minPrice=notanumber')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows ADMIN to update event and rejects duplicate eventCode with 409', async () => {
      const ev1 = await prisma.event.create({
        data: {
          eventCode: 'EV-100',
          name: 'Original Name',
          venue: 'Venue 1',
          category: 'Music',
          dateTime: new Date(futureDate(7)),
          ticketPrice: 50,
          seatsAvailable: 100,
        },
      });
      await prisma.event.create({
        data: {
          eventCode: 'EV-200',
          name: 'Other Event',
          venue: 'Venue 2',
          category: 'Sports',
          dateTime: new Date(futureDate(9)),
          ticketPrice: 80,
          seatsAvailable: 100,
        },
      });

      const updateRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EV-100',
          name: 'Updated Name',
          ticketPrice: 65,
        });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event.name).toBe('Updated Name');
      expect(updateRes.body.event.ticketPrice).toBe(65);

      const dupRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EV-200' });
      expect(dupRes.status).toBe(409);

      const forbiddenRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(forbiddenRes.status).toBe(403);
    });

    it('returns 404 when updating non-existent event', async () => {
      const res = await request(app)
        .put('/api/events/999999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost Event' });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows ADMIN to delete event and denies USER with 403', async () => {
      const ev = await prisma.event.create({
        data: {
          eventCode: 'DEL-01',
          name: 'Delete Me',
          venue: 'Hall C',
          category: 'Comedy',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 30,
          seatsAvailable: 40,
        },
      });

      const forbiddenRes = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbiddenRes.status).toBe(403);

      const deleteRes = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);

      const inDb = await prisma.event.findUnique({ where: { id: ev.id } });
      expect(inDb).toBeNull();
    });

    it('returns 404 when deleting non-existent event', async () => {
      const res = await request(app)
        .delete('/api/events/999999')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(404);
    });
  });
});
