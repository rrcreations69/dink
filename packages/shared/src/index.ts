// The contract between every app and the API: validation, types, event names.
// Client forms and server handlers import the SAME schema, so they can't drift.
import { z } from 'zod';

export const SkillLevel = z.enum(['beginner', 'intermediate', 'advanced']);

export const SignupInput = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(1).max(40),
  skillLevel: SkillLevel,
});

export const LoginInput = z.object({
  email: z.email(),
  password: z.string().min(1).max(128),
});

export const CreateGameInput = z.object({
  title: z.string().trim().min(1).max(80),
  venueName: z.string().trim().min(1).max(80),
  venueAddress: z.string().trim().max(200).optional(),
  startsAt: z.iso.datetime(),
  durationMin: z.number().int().min(30).max(480),
  skillLevel: SkillLevel,
  maxPlayers: z.number().int().min(2).max(32),
});

export const SendMessageInput = z.object({
  conversationId: z.uuid(),
  clientId: z.uuid(),
  body: z.string().trim().min(1).max(2000),
});

export type SkillLevel = z.infer<typeof SkillLevel>;
export type SignupInput = z.infer<typeof SignupInput>;
export type LoginInput = z.infer<typeof LoginInput>;
export type CreateGameInput = z.infer<typeof CreateGameInput>;
export type SendMessageInput = z.infer<typeof SendMessageInput>;

/** Socket.IO event names. Format: `entity:action`. */
export const Events = {
  messageSend: 'message:send',
  messageNew: 'message:new',
  messageRead: 'message:read',
  typingStart: 'typing:start',
  typingStop: 'typing:stop',
  typingUpdate: 'typing:update',
  presenceUpdate: 'presence:update',
  gameUpdated: 'game:updated',
} as const;

export type Health = { status: 'ok' | 'degraded'; uptime: number; version: string };
