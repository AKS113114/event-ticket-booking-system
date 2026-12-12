import bcrypt from 'bcryptjs';
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { authenticate, requireAdmin } from '../src/middleware/auth.middleware';
import { resetDatabase } from './setup';

describe('Auth API & Middleware', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user with hashed password and default USER role', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'alice@example.com',
        password: 'Password123!',
        name: 'Alice',
        role: 'ADMIN', // Should be ignored and forced to USER
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        email: 'alice@example.com',
        name: 'Alice',
        role: 'USER',
      });
      expect(res.body.user.password).toBeUndefined();

      const dbUser = await prisma.user.findUnique({
        where: { email: 'alice@example.com' },
      });
      expect(dbUser).not.toBeNull();
      expect(dbUser!.role).toBe('USER');
      expect(dbUser!.password).not.toBe('Password123!');
      expect(await bcrypt.compare('Password123!', dbUser!.password)).toBe(true);
    });

    it('rejects duplicate email with 409', async () => {
      await request(app).post('/api/auth/register').send({
        email: 'alice@example.com',
        password: 'Password123!',
        name: 'Alice',
      });

      const res = await request(app).post('/api/auth/register').send({
        email: 'alice@example.com',
        password: 'AnotherPassword123!',
        name: 'Alice Two',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toBeTruthy();
    });

    it('rejects invalid registration input with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'not-an-email',
        password: '123',
        name: '',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeTruthy();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const hashedPassword = await bcrypt.hash('Secret123!', 10);
      await prisma.user.create({
        data: {
          email: 'bob@example.com',
          password: hashedPassword,
          name: 'Bob',
          role: 'USER',
        },
      });
    });

    it('returns JWT and user profile on valid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'Secret123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        email: 'bob@example.com',
        name: 'Bob',
        role: 'USER',
      });
      expect(res.body.user.password).toBeUndefined();
    });

    it('rejects wrong password with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toBeTruthy();
    });

    it('rejects unknown email with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'Secret123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toBeTruthy();
    });
  });

  describe('authenticate & requireAdmin middleware', () => {
    function buildProtectedTestApp() {
      const testApp = express();
      testApp.use(express.json());
      testApp.get('/user-only', authenticate, (req, res) => {
        res.status(200).json({ user: req.user });
      });
      testApp.get('/admin-only', authenticate, requireAdmin, (req, res) => {
        res.status(200).json({ ok: true, user: req.user });
      });
      return testApp;
    }

    it('blocks unauthenticated requests on /api/events and /api/bookings/me with 401', async () => {
      const eventsRes = await request(app).get('/api/events');
      expect(eventsRes.status).toBe(401);

      const bookingsRes = await request(app).get('/api/bookings/me');
      expect(bookingsRes.status).toBe(401);
    });

    it('blocks requests with invalid Bearer token with 401', async () => {
      const eventsRes = await request(app)
        .get('/api/events')
        .set('Authorization', 'Bearer invalid.token.here');
      expect(eventsRes.status).toBe(401);
    });

    it('allows USER on authenticate and blocks USER on requireAdmin with 403', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        email: 'user@example.com',
        password: 'UserPass123!',
        name: 'Regular User',
      });
      const userToken = registerRes.body.token as string;
      const testApp = buildProtectedTestApp();

      const missingRes = await request(testApp).get('/user-only');
      expect(missingRes.status).toBe(401);

      const userRes = await request(testApp)
        .get('/user-only')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(200);
      expect(userRes.body.user).toMatchObject({
        email: 'user@example.com',
        role: 'USER',
      });

      const adminDeniedRes = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${userToken}`);
      expect(adminDeniedRes.status).toBe(403);
    });

    it('allows ADMIN on requireAdmin', async () => {
      const hashedPassword = await bcrypt.hash('AdminPass123!', 10);
      await prisma.user.create({
        data: {
          email: 'admin@example.com',
          password: hashedPassword,
          name: 'Admin User',
          role: 'ADMIN',
        },
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPass123!',
      });
      const adminToken = loginRes.body.token as string;
      const testApp = buildProtectedTestApp();

      const adminRes = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.ok).toBe(true);
    });
  });
});
