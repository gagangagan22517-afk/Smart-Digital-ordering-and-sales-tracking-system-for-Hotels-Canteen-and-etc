import type { NextFunction, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { findAuthorizedGoogleStaff, findUserByEmail } from '../db/repository.ts';
import { verifySessionToken, COOKIE_NAME, type AuthedRequest, type StaffRole } from '../../server/auth.ts';

export function requireStaffRoles(...allowedRoles: StaffRole[]) {
  return async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 1. Verify Firebase Bearer ID token if supplied (only for already-verified active staff)
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const idToken = authHeader.slice('Bearer '.length).trim();
        if (idToken) {
          try {
            const decoded = await adminAuth.verifyIdToken(idToken);
            const email = (decoded.email || '').toLowerCase();
            if (!email || !decoded.email_verified) {
              res.status(401).json({ error: 'Google account does not have a verified email.' });
              return;
            }
            const lookup = await findAuthorizedGoogleStaff(decoded.uid, email);
            if (lookup.reason !== 'ok' || !lookup.user) {
              res.status(403).json({
                error: 'Access denied. Your email must be verified by existing staff before signing in.',
              });
              return;
            }
            if (!allowedRoles.includes(lookup.user.role)) {
              res.status(403).json({ error: 'Access denied for your role.' });
              return;
            }
            req.user = {
              id: String(lookup.user.id),
              email: lookup.user.email,
              role: lookup.user.role,
              name: lookup.user.name,
            };
            next();
            return;
          } catch {
            res.status(401).json({ error: 'Invalid or expired authentication token.' });
            return;
          }
        }
      }

      // 2. Fallback to HttpOnly signed staff session cookie
      const cookieToken = req.cookies?.[COOKIE_NAME];
      if (!cookieToken) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const payload = verifySessionToken(cookieToken);
      if (!payload) {
        res.status(401).json({ error: 'Invalid or expired session.' });
        return;
      }

      // Check live PostgreSQL verification, active status, and role
      const liveUser = await findUserByEmail(payload.email);
      if (!liveUser || liveUser.verificationStatus !== 'approved' || !liveUser.active) {
        res.status(401).json({ error: 'Staff account is unverified, inactive, or removed.' });
        return;
      }
      if (!allowedRoles.includes(liveUser.role)) {
        res.status(403).json({ error: 'Access denied for your role.' });
        return;
      }

      req.user = {
        id: String(liveUser.id),
        email: liveUser.email,
        role: liveUser.role,
        name: liveUser.name,
      };
      next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      res.status(500).json({ error: 'Authentication service unavailable.' });
    }
  };
}
