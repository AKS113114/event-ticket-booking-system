import { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';
import { loginSchema, registerSchema } from '../validators/auth.validator';

export const register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const payload = registerSchema.parse(req.body);
  const result = await authService.register(payload);
  res.status(201).json(result);
});

export const login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const payload = loginSchema.parse(req.body);
  const result = await authService.login(payload);
  res.status(200).json(result);
});
