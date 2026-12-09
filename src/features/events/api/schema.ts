import { z } from 'zod';

/**
 * Raw API record, validated per item. Fields we can repair (type, booked, status, zone name)
 * are loose; fields we cannot show an event without (id, date, zone, city) are strict.
 */
export const rawEventSchema = z.object({
  id: z.string().trim().min(1),
  type: z.string().nullish(),
  date: z.iso.datetime({ offset: true }),
  zone: z.object({
    id: z.number(),
    // Blank in a few records; repaired from another record with the same zone id.
    name: z.string().trim(),
    city: z.object({
      id: z.number(),
      name: z.string().trim().min(1),
      country: z.object({
        id: z.number(),
        name: z.string().trim().min(1),
      }),
    }),
  }),
  // Anything unusable (negative, string, float) becomes null: availability unknown, event kept.
  booked: z.number().int().nonnegative().nullish().catch(null),
  capacity: z.number().int().nonnegative(),
  status: z.string().nullish(),
});

export type RawEvent = z.infer<typeof rawEventSchema>;

/** The endpoint must return an array; items are validated one by one. */
export const rawEventListSchema = z.array(z.unknown());
