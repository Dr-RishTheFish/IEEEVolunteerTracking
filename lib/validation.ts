import { z } from 'zod';

export const profileSchema = z.object({
  displayName: z.string().min(2, 'Name is required'),
  phone: z.string().optional(),
  avatarUrl: z.string().url().optional()
});

export const organizationSchema = z.object({
  name: z.string().min(2, 'Organization name is required'),
  description: z.string().max(500).optional()
});

export const timeEntrySchema = z.object({
  start: z.coerce.date(),
  end: z.coerce.date().optional(),
  note: z.string().max(500).optional(),
  location: z
    .object({
      latitude: z.number(),
      longitude: z.number()
    })
    .optional()
});

export const adminTimeEntrySchema = timeEntrySchema.extend({
  userId: z.string(),
  orgId: z.string(),
  reason: z.string().min(5, 'Reason is required')
});

export const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['MEMBER', 'ORG_ADMIN'])
});

export const exportSchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  userId: z.string().optional()
});
