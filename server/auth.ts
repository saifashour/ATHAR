import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const signingSecret =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : process.env.VERCEL && (process.env.GEMINI_API_KEY?.length || 0) >= 16
      ? crypto.createHmac('sha256', process.env.GEMINI_API_KEY!).update('athar/team/session/v1').digest('hex')
      : crypto.randomBytes(32).toString('hex');

interface ClaimedPasscode {
  salt: string;
  hashHex: string;
}

// In-memory claimed passcode (used ONLY when TEAM_ACCESS_CODE env var is unset)
let claimedPasscode: ClaimedPasscode | null = null;
const revokedTokens = new Set<string>();

function getEnvPasscode(): string {
  return (process.env.TEAM_ACCESS_CODE || '').trim();
}

export function isEnvPasscodeConfigured(): boolean {
  return getEnvPasscode().length > 0;
}

export function isPasscodeConfigured(): boolean {
  return isEnvPasscodeConfigured() || claimedPasscode !== null;
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function claimInitialPasscode(code: string): { ok: true } | { ok: false; reason: string; status: number } {
  if (isPasscodeConfigured()) {
    return { ok: false, reason: 'Access code is already configured.', status: 409 };
  }
  const trimmed = code.trim();
  if (trimmed.length < 6 || trimmed.length > 128) {
    return { ok: false, reason: 'Access code must be between 6 and 128 characters.', status: 400 };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(trimmed, salt, 64).toString('hex');
  claimedPasscode = { salt, hashHex: derived };
  return { ok: true };
}

export function verifyTeamPasscode(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;

  const envCode = getEnvPasscode();
  if (envCode.length > 0) {
    return constantTimeStringEqual(trimmed, envCode);
  }

  if (!claimedPasscode) return false;
  const derived = crypto.scryptSync(trimmed, claimedPasscode.salt, 64);
  const stored = Buffer.from(claimedPasscode.hashHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function issueSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'volunteer',
      iat: Date.now(),
      exp: Date.now() + SESSION_TTL_MS,
      jti: crypto.randomBytes(12).toString('hex'),
    })
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', signingSecret)
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token || typeof token !== 'string') return false;
  if (revokedTokens.has(token)) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'volunteer' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function revokeSessionToken(token: string | undefined | null): void {
  if (token) revokedTokens.add(token);
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export function requireVolunteerAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Volunteer authentication required.' });
    return;
  }
  next();
}
