'use strict';

/**
 * Inbound message validation using zod.
 * The WebSocket protocol is fully described by these schemas so the server
 * never trusts unvalidated client input.
 */

const { z } = require('zod');
const config = require('./config');

const sessionIdSchema = z.string().regex(/^[A-Z0-9]{8}$/, 'invalid session id');
const clientIdSchema = z.string().min(1).max(config.limits.clientIdMax).regex(/^[\w-]+$/, 'invalid client id');
const usernameSchema = z.string().min(1).max(config.limits.usernameMax).regex(/^[\w\s.-]+$/, 'invalid username');
const pinSchema = z.union([z.null(), z.undefined(), z.string().regex(/^\d{4,8}$/, 'invalid pin')]);

const schemas = {
  create: z.object({
    type: z.literal('create'),
    username: usernameSchema.optional(),
    pin: pinSchema.optional(),
    maxUsers: z.number().int().optional(),
    clientId: clientIdSchema.optional(),
  }),
  join: z.object({
    type: z.literal('join'),
    sessionId: sessionIdSchema,
    username: usernameSchema,
    pin: pinSchema.optional(),
    clientId: clientIdSchema.optional(),
  }),
  rejoin: z.object({
    type: z.literal('rejoin'),
    sessionId: sessionIdSchema,
    username: usernameSchema,
    pin: pinSchema.optional(),
    clientId: clientIdSchema.optional(),
  }),
  sync: z.object({
    type: z.literal('sync'),
    command: z.enum(['play', 'pause', 'seek', 'next', 'heartbeat', 'skipforward', 'skipback']).optional(),
    videoId: z.string().max(config.limits.videoIdMax).optional(),
    videoTitle: z.string().max(config.limits.videoTitleMax).optional(),
    position: z.number().min(0).optional(),
    state: z.enum(['playing', 'paused']).optional(),
    startTime: z.number().optional(),
  }),
  offer: z.object({ type: z.literal('offer'), target: clientIdSchema, offer: z.any().optional() }),
  answer: z.object({ type: z.literal('answer'), target: clientIdSchema, answer: z.any().optional() }),
  'ice-candidate': z.object({ type: z.literal('ice-candidate'), target: clientIdSchema, candidate: z.any().optional() }),
  chat: z.object({ type: z.literal('chat'), message: z.string().max(config.limits.messageMax) }),
  'transfer_host': z.object({ type: z.literal('transfer_host'), newHostClientId: clientIdSchema }),
  kick: z.object({ type: z.literal('kick'), targetClientId: clientIdSchema }),
  mute: z.object({ type: z.literal('mute'), targetClientId: clientIdSchema, muted: z.boolean().optional() }),
  ready: z.object({ type: z.literal('ready'), username: z.string().optional() }),
  disconnect: z.object({ type: z.literal('disconnect') }),
  request_sync: z.object({ type: z.literal('request_sync'), target: clientIdSchema }),
};

function validate(message) {
  if (!message || typeof message !== 'object' || typeof message.type !== 'string') {
    return { valid: false, data: null, details: 'message must be an object with a string type' };
  }
  const schema = schemas[message.type];
  if (!schema) {
    return { valid: false, data: null, details: `unknown message type: ${message.type}` };
  }
  const result = schema.safeParse(message);
  if (!result.success) {
    return { valid: false, data: null, details: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
  }
  return { valid: true, data: result.data, details: null };
}

// Lightweight string validators retained for inline use (e.g. chat sanitization upstream).
function validateString(val, maxLen = 200) {
  return typeof val === 'string' && val.length > 0 && val.length <= maxLen;
}
function validateUsername(val) {
  return usernameSchema.safeParse(val).success;
}
function validatePin(val) {
  return pinSchema.safeParse(val).success;
}
function validateSessionId(val) {
  return sessionIdSchema.safeParse(val).success;
}
function validateClientId(val) {
  return clientIdSchema.safeParse(val).success;
}

module.exports = {
  validate,
  validateString,
  validateUsername,
  validatePin,
  validateSessionId,
  validateClientId,
  schemas,
};
