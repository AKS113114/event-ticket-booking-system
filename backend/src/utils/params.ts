import { AppError } from '../errors/AppError';

export function parsePositiveIntId(rawId: string, label = 'ID'): number {
  if (!/^\d+$/.test(rawId)) {
    throw new AppError(400, `Invalid ${label}`);
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError(400, `Invalid ${label}`);
  }
  return id;
}
