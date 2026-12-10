import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import type { Socket } from 'socket.io';

export type StaffRole = 'cook' | 'reception' | 'owner';

export interface StaffSessionUser {
  id: string;
  email: string;
  role: StaffRole;
  name: string;
}

export interface AuthedRequest extends Request {
  user?: StaffSessionUser;
}

const JWT_SECRET = process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
export const COOKIE_NAME = 'canteen_session';

const failedAttempts = new Map<string, { count: number; lockedUntil: number | null }>();
const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export function checkLockout(email: string): string | null {
  const record = failedAttempts.get(email);
  if (!record) return null;
  if (record.lockedUntil && Date.now() < record.lockedUntil) {
    const mins = Math.ceil((record.lockedUntil - Date.now()) / 60000);
    return `Account locked after repeated failed attempts. Retry in ${mins} minute(s).`;
  }
  if (record.lockedUntil && Date.now() >= record.lockedUntil) {
    failedAttempts.delete(email);
  }
  return null;
}

export function recordFailedAttempt(email: string): number {
  const record = failedAttempts.get(email) || { count: 0, lockedUntil: null };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCK_DURATION_MS;
  }
  failedAttempts.set(email, record);
  return Math.max(0, MAX_ATTEMPTS - record.count);
}

export function clearFailedAttempts(email: string): void {
  failedAttempts.delete(email);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

function isSecureRequest(req: Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || xfProto === 'https';
}

export function signSessionCookie(req: Request, res: Response, user: StaffSessionUser): void {
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '10h' }
  );

  const https = isSecureRequest(req);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${10 * 60 * 60}`,
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const https = isSecureRequest(req);
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (https) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function normalizeHost(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/:(80|443)$/, '');
}

export function isAllowedRequestOrigin(req: { headers: Record<string, string | string[] | undefined> }): boolean {
  const originRaw = req.headers.origin;
  const origin = Array.isArray(originRaw) ? originRaw[0] : originRaw;
  if (!origin) return true;

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
    return false;
  }

  const originHost = normalizeHost(parsedOrigin.host);
  const originHostname = parsedOrigin.hostname.toLowerCase();

  const candidateHosts = new Set<string>();
  const xfHost = req.headers['x-forwarded-host'];
  const hostHeader = req.headers.host;
  for (const rawHeader of [xfHost, hostHeader]) {
    const val = Array.isArray(rawHeader) ? rawHeader.join(',') : rawHeader || '';
    for (const part of val.split(',')) {
      const norm = normalizeHost(part);
      if (norm) candidateHosts.add(norm);
    }
  }

  if (candidateHosts.size === 0) return true;
  if (candidateHosts.has(originHost)) return true;

  for (const cand of candidateHosts) {
    const candHostname = cand.split(':')[0];
    if (candHostname === originHostname) return true;
    // Allow AI Studio / Cloud Run edge proxies where Host is rewritten to internal *.run.app / localhost
    if (
      originHostname.endsWith('.run.app') &&
      (candHostname.endsWith('.run.app') || candHostname === 'localhost' || candHostname === '127.0.0.1' || candHostname === '0.0.0.0')
    ) {
      return true;
    }
  }

  return false;
}

export function verifyCsrfHeaderAndOrigin(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
    next();
    return;
  }
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith !== 'XMLHttpRequest') {
    res.status(403).json({ error: 'Missing required request verification header.' });
    return;
  }

  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Cross-origin request rejected.' });
    return;
  }
  next();
}

export function verifySessionToken(token: string): StaffSessionUser | null {
  try {
    return jwt.verify(token, JWT_SECRET) as StaffSessionUser;
  } catch {
    return null;
  }
}

export function requireRole(...allowedRoles: StaffRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }
    if (!allowedRoles.includes(payload.role)) {
      res.status(403).json({ error: 'Access denied for your role.' });
      return;
    }
    req.user = payload;
    next();
  };
}

export function verifySocketToken(socket: Socket): StaffSessionUser | null {
  const rawCookie = socket.handshake.headers.cookie || '';
  const match = rawCookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));

  if (!match) return null;
  const token = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
  try {
    return jwt.verify(token, JWT_SECRET) as StaffSessionUser;
  } catch {
    return null;
  }
}

export function signOrderTrackToken(orderId: string, tableNumber: number): string {
  return jwt.sign({ orderId, tableNumber, scope: 'track' }, JWT_SECRET, { expiresIn: '12h' });
}

export function verifyOrderTrackToken(token: string, orderId: string): boolean {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { orderId?: string; scope?: string };
    return payload.scope === 'track' && payload.orderId === orderId;
  } catch {
    return false;
  }
}
