import { z } from 'zod';

const dateStringSchema = z
  .string()
  .trim()
  .min(1, 'Date is required')
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format');

const optionalQueryString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .optional();

const optionalQueryNumber = z
  .union([z.string(), z.undefined()])
  .transform((val, ctx) => {
    if (val === undefined || val.trim() === '') return undefined;
    const parsed = Number(val);
    if (!Number.isFinite(parsed) || parsed < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Must be a valid non-negative number',
      });
      return z.NEVER;
    }
    return parsed;
  });

const optionalQueryDate = (isEndDate: boolean) =>
  z.union([z.string(), z.undefined()]).transform((val, ctx) => {
    if (val === undefined || val.trim() === '') return undefined;
    const trimmed = val.trim();
    const isoCandidate =
      isEndDate && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
        ? `${trimmed}T23:59:59.999Z`
        : trimmed;
    const parsed = Date.parse(isoCandidate);
    if (Number.isNaN(parsed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid date query parameter',
      });
      return z.NEVER;
    }
    return new Date(parsed);
  });

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Event name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.string().trim().min(1, 'Category is required'),
  dateTime: dateStringSchema.transform((val) => new Date(val)),
  ticketPrice: z.number().finite().min(0, 'Ticket price must be non-negative'),
  seatsAvailable: z.number().int('Seats must be a whole integer').min(0, 'Seats must be non-negative'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided');

export const searchEventsQuerySchema = z.object({
  name: optionalQueryString,
  venue: optionalQueryString,
  category: optionalQueryString,
  startDate: optionalQueryDate(false),
  endDate: optionalQueryDate(true),
  minPrice: optionalQueryNumber,
  maxPrice: optionalQueryNumber,
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
