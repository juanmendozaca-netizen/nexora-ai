import { z } from 'zod';

export const sendMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message is required')
    .max(2000, 'Message must not exceed 2000 characters'),
  conversationId: z
    .uuid('conversationId must be a valid UUID')
    .nullable()
    .optional(),
  channel: z.enum(['web', 'mobile']).default('web'),
});
