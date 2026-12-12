import { z } from 'zod';

function positiveIntField(label: string) {
  return z
    .number()
    .int(`${label} must be a whole integer`)
    .min(1, `${label} must be at least 1`);
}

export const addSeatsSchema = z.object({
  seats: positiveIntField('Seats'),
});

export const bookEventSchema = z.object({
  tickets: positiveIntField('Tickets'),
});

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type BookEventInput = z.infer<typeof bookEventSchema>;
