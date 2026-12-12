import { z } from 'zod';

export const addSeatsSchema = z.object({
  seats: z
    .number()
    .int('Seats must be a whole integer')
    .min(1, 'Seats must be at least 1'),
});

export const bookEventSchema = z.object({
  tickets: z
    .number()
    .int('Tickets must be a whole integer')
    .min(1, 'Tickets must be at least 1'),
});

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type BookEventInput = z.infer<typeof bookEventSchema>;
