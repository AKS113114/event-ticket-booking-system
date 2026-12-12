import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { AuthTokenPayload, verifyAuthToken } from '../utils/jwt';

export function getAuthenticatedUser(req: Request): AuthTokenPayload {
  if (!req.user) {
    throw new AppError(401, 'Authentication required');
  }
  return req.user;
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new AppError(401, 'Authentication required'));
    return;
  }

  try {
    req.user = verifyAuthToken(token);
    next();
  } catch {
    next(new AppError(401, 'Invalid or expired token'));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new AppError(401, 'Authentication required'));
    return;
  }

  if (req.user.role !== 'ADMIN') {
    next(new AppError(403, 'Admin access required'));
    return;
  }

  next();
}
