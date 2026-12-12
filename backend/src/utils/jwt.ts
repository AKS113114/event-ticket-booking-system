import { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';

export interface AuthTokenPayload {
  userId: number;
  email: string;
  role: Role;
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev-secret-change-in-production';
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '1d' });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded === 'string' || !decoded || typeof decoded.userId !== 'number') {
    throw new Error('Invalid token payload');
  }
  return {
    userId: decoded.userId,
    email: String(decoded.email),
    role: decoded.role as Role,
  };
}
