import 'dotenv/config';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import { Server } from 'socket.io';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  checkLockout,
  clearFailedAttempts,
  clearSessionCookie,
  hashPassword,
  isAllowedRequestOrigin,
  loginRateLimiter,
  recordFailedAttempt,
  signOrderTrackToken,
  signSessionCookie,
  verifyCsrfHeaderAndOrigin,
  verifyOrderTrackToken,
  verifyPassword,
  verifySocketToken,
  type AuthedRequest,
  type StaffRole,
} from './server/auth.ts';
import { requireStaffRoles } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  countStaffUsers,
  createMenuItemRecord,
  createOrderRecord,
  createStaffUser,
  createTableCallRecord,
  decideStaffVerification,
  dismissTableCallRecord,
  findAuthorizedGoogleStaff,
  findUserByEmail,
  getOrderById,
  listActiveTableCalls,
  listMenuItems,
  listOrders,
  listOrdersByTable,
  listPendingVerificationRequests,
  listStaffUsers,
  removeMenuItemRecord,
  setMenuItemAvailability,
  submitStaffVerificationRequest,
  toggleStaffActive,
  updateMenuItemRecord,
  updateOrderStatus,
  upsertEnvStaffUser,
} from './src/db/repository.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

function sanitizeMenuImageInput(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const val = String(raw ?? '').trim();
  if (!val) return { ok: true, value: '' };
  if (val.length > 1_200_000) {
    return { ok: false, error: 'Image is too large. Please choose a photo under 900 KB.' };
  }
  if (val.startsWith('/') && !val.startsWith('//') && !val.includes('..')) {
    return { ok: true, value: val };
  }
  if (/^https?:\/\//i.test(val)) {
    return { ok: true, value: val };
  }
  if (SAFE_DATA_IMAGE_RE.test(val)) {
    return { ok: true, value: val };
  }
  return {
    ok: false,
    error: 'Image must be an uploaded JPEG/PNG/WebP photo or a valid http(s) / asset path.',
  };
}

let envSyncPromise: Promise<void> | null = null;

function ensureEnvStaffSynced(): Promise<void> {
  if (envSyncPromise) return envSyncPromise;

  envSyncPromise = (async () => {
    const envSpecs: Array<{ name: string; role: StaffRole; email?: string; password?: string }> = [
      {
        name: 'Owner Account',
        role: 'owner',
        email: process.env.OWNER_EMAIL,
        password: process.env.OWNER_PASSWORD,
      },
      {
        name: 'Head Cook',
        role: 'cook',
        email: process.env.COOK_EMAIL,
        password: process.env.COOK_PASSWORD,
      },
      {
        name: 'Reception Desk',
        role: 'reception',
        email: process.env.RECEPTION_EMAIL,
        password: process.env.RECEPTION_PASSWORD,
      },
    ];

    for (const spec of envSpecs) {
      const cleanEmail = spec.email?.trim().toLowerCase();
      const cleanPassword = spec.password?.trim();
      if (!cleanEmail || !cleanPassword) continue;
      const passwordHash = await hashPassword(cleanPassword);
      await upsertEnvStaffUser({
        name: spec.name,
        email: cleanEmail,
        passwordHash,
        role: spec.role,
      });
    }
  })().catch((err) => {
    envSyncPromise = null;
    throw err;
  });

  return envSyncPromise;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  const io = new Server(server, {
    allowRequest: (req, callback) => {
      if (isAllowedRequestOrigin(req)) {
        callback(null, true);
        return;
      }
      callback('Cross-origin WebSocket connection rejected', false);
    },
  });

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // --- AUTHENTICATION & FIRST-RUN SETUP ---
  app.get('/api/auth/bootstrap-status', async (_req, res) => {
    try {
      await ensureEnvStaffSynced();
      const totalUsers = await countStaffUsers();
      res.json({ needsSetup: totalUsers === 0 });
    } catch (error) {
      console.error('Bootstrap status failed:', error);
      res.status(500).json({ error: 'Unable to check setup status.' });
    }
  });

  app.post('/api/auth/bootstrap', loginRateLimiter, verifyCsrfHeaderAndOrigin, async (req, res) => {
    try {
      await ensureEnvStaffSynced();
      if ((await countStaffUsers()) > 0) {
        res.status(403).json({ error: 'Initial setup is already completed and locked.' });
        return;
      }

      const ownerName = String(req.body.ownerName || 'AGM Hotel Owner').trim().slice(0, 80);
      const ownerEmail = String(req.body.ownerEmail || '').trim().toLowerCase();
      const ownerPassword = String(req.body.ownerPassword || '');

      if (!EMAIL_RE.test(ownerEmail) || ownerPassword.length < 10) {
        res.status(400).json({ error: 'Valid owner email and a password of at least 10 characters are required.' });
        return;
      }

      const cookEmail = String(req.body.cookEmail || '').trim().toLowerCase();
      const cookPassword = String(req.body.cookPassword || '');
      if ((cookEmail || cookPassword) && (!EMAIL_RE.test(cookEmail) || cookPassword.length < 10 || cookEmail === ownerEmail)) {
        res.status(400).json({ error: 'Cook account must use a unique email and password (10+ characters).' });
        return;
      }

      const receptionEmail = String(req.body.receptionEmail || '').trim().toLowerCase();
      const receptionPassword = String(req.body.receptionPassword || '');
      if (
        (receptionEmail || receptionPassword) &&
        (!EMAIL_RE.test(receptionEmail) ||
          receptionPassword.length < 10 ||
          receptionEmail === ownerEmail ||
          receptionEmail === cookEmail)
      ) {
        res.status(400).json({ error: 'Reception account must use a unique email and password (10+ characters).' });
        return;
      }

      const ownerUser = await createStaffUser({
        name: ownerName,
        email: ownerEmail,
        passwordHash: await hashPassword(ownerPassword),
        role: 'owner',
        verificationStatus: 'approved',
        active: true,
        verifiedBy: 'bootstrap-setup',
      });

      if (cookEmail && cookPassword) {
        await createStaffUser({
          name: String(req.body.cookName || 'Kitchen Chef').trim().slice(0, 80),
          email: cookEmail,
          passwordHash: await hashPassword(cookPassword),
          role: 'cook',
          verificationStatus: 'approved',
          active: true,
          verifiedBy: ownerEmail,
        });
      }

      if (receptionEmail && receptionPassword) {
        await createStaffUser({
          name: String(req.body.receptionName || 'Reception Desk').trim().slice(0, 80),
          email: receptionEmail,
          passwordHash: await hashPassword(receptionPassword),
          role: 'reception',
          verificationStatus: 'approved',
          active: true,
          verifiedBy: ownerEmail,
        });
      }

      signSessionCookie(req, res, {
        id: String(ownerUser.id),
        email: ownerUser.email,
        role: ownerUser.role,
        name: ownerUser.name,
      });

      res.status(201).json({
        user: { id: String(ownerUser.id), name: ownerUser.name, email: ownerUser.email, role: ownerUser.role },
      });
    } catch (error) {
      console.error('Bootstrap error:', error);
      res.status(500).json({ error: 'Unable to complete initial setup.' });
    }
  });

  app.post('/api/auth/google-session', loginRateLimiter, verifyCsrfHeaderAndOrigin, async (req, res) => {
    try {
      await ensureEnvStaffSynced();
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing Google ID token.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = (decoded.email || '').toLowerCase();
      if (!email || !decoded.email_verified) {
        clearSessionCookie(req, res);
        res.status(403).json({ error: 'Google account does not expose a verified email address.' });
        return;
      }

      const lookup = await findAuthorizedGoogleStaff(decoded.uid, email);
      if (lookup.reason === 'unregistered') {
        clearSessionCookie(req, res);
        res.status(403).json({
          code: 'VERIFICATION_REQUIRED',
          email,
          name: String(decoded.name || '').trim(),
          error: `Access denied for ${email}. Submit a staff verification request and ask an existing staff member to approve it.`,
        });
        return;
      }
      if (lookup.reason === 'pending') {
        clearSessionCookie(req, res);
        res.status(403).json({
          code: 'PENDING_VERIFICATION',
          email,
          error: `${email} is awaiting verification by existing staff. Login stays locked until approved.`,
        });
        return;
      }
      if (lookup.reason === 'rejected') {
        clearSessionCookie(req, res);
        res.status(403).json({
          code: 'REJECTED_STAFF',
          email,
          error: `Staff access for ${email} was declined by existing staff.`,
        });
        return;
      }
      if (lookup.reason === 'revoked') {
        clearSessionCookie(req, res);
        res.status(403).json({
          code: 'REVOKED_STAFF',
          error: 'Your staff account has been revoked by the Owner.',
        });
        return;
      }
      if (lookup.reason === 'uid_mismatch' || !lookup.user) {
        clearSessionCookie(req, res);
        res.status(403).json({
          error: 'Google account identity mismatch for this staff email. Contact the Owner.',
        });
        return;
      }

      const sessionUser = {
        id: String(lookup.user.id),
        email: lookup.user.email,
        role: lookup.user.role,
        name: lookup.user.name,
      };
      signSessionCookie(req, res, sessionUser);
      res.json({ user: sessionUser });
    } catch (error) {
      console.error('Google session error:', error);
      clearSessionCookie(req, res);
      res.status(401).json({ error: 'Unable to verify Google Sign-In session.' });
    }
  });

  app.post('/api/auth/request-access', loginRateLimiter, verifyCsrfHeaderAndOrigin, async (req, res) => {
    try {
      await ensureEnvStaffSynced();
      const rawRole = String(req.body.role || 'cook').trim().toLowerCase();
      if (rawRole !== 'cook' && rawRole !== 'reception') {
        res.status(400).json({ error: 'Access requests are limited to Cook or Reception roles.' });
        return;
      }
      const requestedRole = rawRole as 'cook' | 'reception';

      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const idToken = authHeader.slice('Bearer '.length).trim();
        const decoded = await adminAuth.verifyIdToken(idToken);
        const cleanEmail = (decoded.email || '').toLowerCase();
        if (!cleanEmail || !decoded.email_verified) {
          res.status(403).json({ error: 'Google account must have a verified email address.' });
          return;
        }
        const cleanName =
          String(req.body.name || decoded.name || cleanEmail.split('@')[0] || 'Staff Applicant')
            .trim()
            .slice(0, 80);

        const outcome = await submitStaffVerificationRequest({
          uid: decoded.uid,
          name: cleanName,
          email: cleanEmail,
          role: requestedRole,
        });

        if (outcome.status === 'already_approved') {
          res.status(409).json({ error: `${cleanEmail} is already verified. Sign in directly.` });
          return;
        }
        if (outcome.status === 'revoked') {
          res.status(403).json({ error: `${cleanEmail} was deactivated by the Owner.` });
          return;
        }
        if (outcome.status === 'already_pending') {
          res.status(200).json({
            status: 'already_pending',
            message: `${cleanEmail} already has a pending verification request. Ask an existing staff member to approve it.`,
          });
          return;
        }

        const pendingList = await listPendingVerificationRequests();
        io.to('role:owner').emit('staff:verification-updated', pendingList);
        io.to('role:reception').emit('staff:verification-updated', pendingList);
        io.to('role:cook').emit('staff:verification-updated', pendingList);

        res.status(201).json({
          status: 'submitted',
          message: `Verification request submitted for ${cleanEmail}. An existing verified staff member must approve your access before you can sign in.`,
        });
        return;
      }

      const name = String(req.body.name || '').trim().slice(0, 80);
      const cleanEmail = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');

      if (!name || !EMAIL_RE.test(cleanEmail) || password.length < 10) {
        res.status(400).json({
          error: 'Full name, valid email, and a password of at least 10 characters are required.',
        });
        return;
      }

      const passwordHash = await hashPassword(password);
      const outcome = await submitStaffVerificationRequest({
        name,
        email: cleanEmail,
        passwordHash,
        role: requestedRole,
      });

      if (outcome.status === 'already_approved') {
        res.status(409).json({ error: `${cleanEmail} is already verified. Sign in directly.` });
        return;
      }
      if (outcome.status === 'revoked') {
        res.status(403).json({ error: `${cleanEmail} was deactivated by the Owner.` });
        return;
      }
      if (outcome.status === 'already_pending') {
        res.status(200).json({
          status: 'already_pending',
          message: `${cleanEmail} is already awaiting verification by existing staff.`,
        });
        return;
      }

      const pendingList = await listPendingVerificationRequests();
      io.to('role:owner').emit('staff:verification-updated', pendingList);
      io.to('role:reception').emit('staff:verification-updated', pendingList);
      io.to('role:cook').emit('staff:verification-updated', pendingList);

      res.status(201).json({
        status: 'submitted',
        message: `Verification request submitted for ${cleanEmail}. An existing verified staff member must approve your access before you can sign in.`,
      });
    } catch (error) {
      console.error('Staff access request error:', error);
      res.status(500).json({ error: 'Unable to submit verification request.' });
    }
  });

  app.post('/api/auth/login', loginRateLimiter, verifyCsrfHeaderAndOrigin, async (req, res) => {
    try {
      await ensureEnvStaffSynced();
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');

      if (!email || !password) {
        res.status(400).json({ error: 'Exact email and password are required.' });
        return;
      }

      const lockMsg = checkLockout(email);
      if (lockMsg) {
        res.status(423).json({ error: lockMsg });
        return;
      }

      const user = await findUserByEmail(email);
      if (!user) {
        recordFailedAttempt(email);
        clearSessionCookie(req, res);
        res.status(401).json({ error: 'Invalid email or password, or account not yet verified by existing staff.' });
        return;
      }

      if (user.verificationStatus === 'pending') {
        clearSessionCookie(req, res);
        res.status(403).json({
          code: 'PENDING_VERIFICATION',
          error: 'Your account is awaiting verification by existing staff.',
        });
        return;
      }

      if (user.verificationStatus === 'rejected') {
        clearSessionCookie(req, res);
        res.status(403).json({
          code: 'REJECTED_STAFF',
          error: 'Your staff access request was declined by existing staff.',
        });
        return;
      }

      if (!user.active || !user.passwordHash) {
        recordFailedAttempt(email);
        clearSessionCookie(req, res);
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        const remaining = recordFailedAttempt(email);
        clearSessionCookie(req, res);
        res.status(401).json({
          error:
            remaining > 0
              ? `Invalid email or password. ${remaining} attempt(s) remaining before 15-minute lockout.`
              : 'Account locked for 15 minutes due to multiple failed attempts.',
        });
        return;
      }

      clearFailedAttempts(email);
      const sessionUser = {
        id: String(user.id),
        email: user.email,
        role: user.role,
        name: user.name,
      };
      signSessionCookie(req, res, sessionUser);
      res.json({ user: sessionUser });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed due to a server error.' });
    }
  });

  app.post('/api/auth/logout', verifyCsrfHeaderAndOrigin, (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireStaffRoles('cook', 'reception', 'owner'), (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  // --- EXISTING STAFF VERIFICATION QUEUE ---
  app.get(
    '/api/staff/verifications',
    requireStaffRoles('cook', 'reception', 'owner'),
    async (_req, res) => {
      try {
        const pending = await listPendingVerificationRequests();
        res.json({ pending });
      } catch (error) {
        console.error('Fetch verification requests failed:', error);
        res.status(500).json({ error: 'Failed to load staff verification requests.' });
      }
    }
  );

  app.post(
    '/api/staff/verifications/:id/decide',
    verifyCsrfHeaderAndOrigin,
    requireStaffRoles('cook', 'reception', 'owner'),
    async (req: AuthedRequest, res) => {
      try {
        const targetId = Number(req.params.id);
        if (!Number.isInteger(targetId)) {
          res.status(400).json({ error: 'Invalid verification request ID.' });
          return;
        }
        const decision = String(req.body.decision || '').toLowerCase();
        if (decision !== 'approve' && decision !== 'reject') {
          res.status(400).json({ error: 'Decision must be approve or reject.' });
          return;
        }

        let assignedRole: StaffRole | undefined;
        if (req.body.role !== undefined) {
          const r = String(req.body.role).toLowerCase();
          if (!(['cook', 'reception', 'owner'] as StaffRole[]).includes(r as StaffRole)) {
            res.status(400).json({ error: 'Invalid staff role.' });
            return;
          }
          assignedRole = r as StaffRole;
        }

        const result = await decideStaffVerification({
          targetId,
          decision,
          assignedRole,
          verifierEmail: req.user?.email || 'staff',
          verifierRole: req.user?.role || 'cook',
        });

        if (result.ok === false) {
          res.status(result.status).json({ error: result.error });
          return;
        }

        const pending = await listPendingVerificationRequests();
        io.to('role:owner').emit('staff:verification-updated', pending);
        io.to('role:reception').emit('staff:verification-updated', pending);
        io.to('role:cook').emit('staff:verification-updated', pending);

        res.json({
          ok: true,
          pending,
          user: {
            id: String(result.user.id),
            name: result.user.name,
            email: result.user.email,
            role: result.user.role,
            verificationStatus: result.user.verificationStatus,
          },
        });
      } catch (error) {
        console.error('Decide staff verification failed:', error);
        res.status(500).json({ error: 'Failed to process verification decision.' });
      }
    }
  );

  // --- CUSTOMER PUBLIC ROUTES (Direct Menu & Order Placement, No PIN, No Payment Step) ---
  app.get('/api/menu', async (_req, res) => {
    try {
      const items = await listMenuItems();
      res.json(items);
    } catch (error) {
      console.error('Menu fetch failed:', error);
      res.status(500).json({ error: 'Failed to load menu.' });
    }
  });

  app.post('/api/orders', verifyCsrfHeaderAndOrigin, async (req, res) => {
    try {
      const rawTable = Number(req.body.tableNumber);
      const tbl = Number.isInteger(rawTable) && rawTable >= 0 && rawTable <= 20 ? rawTable : 1;
      const items = req.body.items;

      if (!Array.isArray(items) || items.length === 0 || items.length > 40) {
        res.status(400).json({ error: 'Please select at least one food item to place an order.' });
        return;
      }

      const catalog = await listMenuItems();
      const hydratedItems: Array<{
        menuItemId: string;
        name: string;
        price: number;
        quantity: number;
        notes: string;
      }> = [];
      let subtotal = 0;

      for (const entry of items) {
        const menuItem = catalog.find((m) => m.id === entry?.id);
        if (!menuItem || !menuItem.available) {
          res.status(409).json({
            error: `${menuItem?.name || 'Selected item'} is currently out of stock.`,
          });
          return;
        }
        const qty = Math.max(1, Math.min(20, Math.floor(Number(entry.quantity) || 1)));
        const reqPrice = Number(entry.price);
        const itemPrice =
          Number.isFinite(reqPrice) && reqPrice >= menuItem.price && reqPrice <= menuItem.price + 500
            ? Math.round(reqPrice)
            : menuItem.price;
        const notes = String(entry.notes || '').trim().slice(0, 200);

        hydratedItems.push({
          menuItemId: menuItem.id,
          name: menuItem.name,
          price: itemPrice,
          quantity: qty,
          notes,
        });
        subtotal += itemPrice * qty;
      }

      const newOrder = await createOrderRecord({
        tableNumber: tbl,
        items: hydratedItems,
        subtotal,
        tax: 0,
        total: subtotal,
      });

      const trackingToken = signOrderTrackToken(newOrder.id, newOrder.tableNumber);

      io.to('role:cook').emit('order:created', newOrder);
      io.to('role:reception').emit('order:created', newOrder);
      io.to('role:owner').emit('order:created', newOrder);
      io.to(`order:${newOrder.id}`).emit('order:updated', newOrder);
      io.to(`table:${newOrder.tableNumber}`).emit('table:order-updated', newOrder);

      res.status(201).json({ order: newOrder, trackingToken });
    } catch (error) {
      console.error('Create order failed:', error);
      res.status(500).json({ error: 'Failed to place order.' });
    }
  });

  app.get('/api/orders/table/:tableNumber', async (req, res) => {
    try {
      const tbl = Number(req.params.tableNumber);
      if (!Number.isInteger(tbl) || tbl < 0 || tbl > 20) {
        res.status(400).json({ error: 'Invalid table number.' });
        return;
      }
      const tableOrders = await listOrdersByTable(tbl, 25);
      res.json({ tableNumber: tbl, orders: tableOrders });
    } catch (error) {
      console.error('Fetch table order history failed:', error);
      res.status(500).json({ error: 'Failed to load table order history.' });
    }
  });

  app.get('/api/orders/:id', async (req, res) => {
    try {
      const token = String(req.headers['x-order-token'] || '');
      if (!verifyOrderTrackToken(token, req.params.id)) {
        res.status(401).json({ error: 'Valid order tracking token required.' });
        return;
      }
      const order = await getOrderById(req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json(order);
    } catch (error) {
      console.error('Fetch order failed:', error);
      res.status(500).json({ error: 'Failed to load order.' });
    }
  });

  app.post('/api/table/call-staff', verifyCsrfHeaderAndOrigin, async (req, res) => {
    try {
      const rawTable = Number(req.body.tableNumber);
      const tableNumber = Number.isInteger(rawTable) && rawTable >= 0 && rawTable <= 20 ? rawTable : 1;
      const callRecord = await createTableCallRecord(tableNumber);

      io.to('role:reception').emit('table:staff-called', callRecord);
      io.to('role:owner').emit('table:staff-called', callRecord);
      io.to('role:cook').emit('table:staff-called', callRecord);
      io.to(`table:${tableNumber}`).emit('table:staff-called', callRecord);

      res.status(201).json({ ok: true, call: callRecord });
    } catch (error) {
      console.error('Call staff failed:', error);
      res.status(500).json({ error: 'Failed to call staff.' });
    }
  });

  app.get('/api/staff/table-calls', requireStaffRoles('cook', 'reception', 'owner'), async (_req, res) => {
    try {
      const calls = await listActiveTableCalls();
      res.json(calls);
    } catch (error) {
      console.error('List table calls failed:', error);
      res.status(500).json({ error: 'Failed to load table calls.' });
    }
  });

  app.post('/api/staff/table-calls/:id/dismiss', verifyCsrfHeaderAndOrigin, requireStaffRoles('cook', 'reception', 'owner'), async (req, res) => {
    try {
      const calls = await dismissTableCallRecord(req.params.id);
      io.to('role:reception').emit('table:calls-updated', calls);
      io.to('role:owner').emit('table:calls-updated', calls);
      res.json({ ok: true, calls });
    } catch (error) {
      console.error('Dismiss table call failed:', error);
      res.status(500).json({ error: 'Failed to dismiss table call.' });
    }
  });

  // --- STAFF PROTECTED ROUTES ---
  app.get('/api/staff/orders', requireStaffRoles('cook', 'reception', 'owner'), async (_req, res) => {
    try {
      const allOrders = await listOrders();
      res.json(allOrders);
    } catch (error) {
      console.error('Staff orders fetch failed:', error);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  app.patch(
    '/api/kitchen/orders/:id/status',
    verifyCsrfHeaderAndOrigin,
    requireStaffRoles('cook', 'reception', 'owner'),
    async (req, res) => {
      try {
        const status = String(req.body.status || '');
        if (!['Pending', 'Preparing', 'Ready', 'Served'].includes(status)) {
          res.status(400).json({ error: 'Invalid order status.' });
          return;
        }
        const updated = await updateOrderStatus(
          req.params.id,
          status as 'Pending' | 'Preparing' | 'Ready' | 'Served'
        );
        if (!updated) {
          res.status(404).json({ error: 'Order not found.' });
          return;
        }

        io.to('role:cook').emit('order:updated', updated);
        io.to('role:reception').emit('order:updated', updated);
        io.to('role:owner').emit('order:updated', updated);
        io.to(`order:${updated.id}`).emit('order:updated', updated);
        io.to(`table:${updated.tableNumber}`).emit('table:order-updated', updated);

        res.json(updated);
      } catch (error) {
        console.error('Update order status failed:', error);
        res.status(500).json({ error: 'Failed to update order status.' });
      }
    }
  );

  app.patch(
    '/api/kitchen/menu/:id/availability',
    verifyCsrfHeaderAndOrigin,
    requireStaffRoles('cook', 'reception', 'owner'),
    async (req, res) => {
      try {
        const updated = await setMenuItemAvailability(req.params.id, Boolean(req.body.available));
        if (!updated) {
          res.status(404).json({ error: 'Menu item not found.' });
          return;
        }
        const fullMenu = await listMenuItems();
        io.emit('menu:updated', fullMenu);
        res.json(updated);
      } catch (error) {
        console.error('Menu availability update failed:', error);
        res.status(500).json({ error: 'Failed to update menu availability.' });
      }
    }
  );

  // --- STAFF & OWNER MENU MANAGEMENT (ADD / EDIT / REMOVE DISHES, IMAGES & PRICES) ---
  app.post(
    '/api/staff/menu',
    verifyCsrfHeaderAndOrigin,
    requireStaffRoles('cook', 'reception', 'owner'),
    async (req, res) => {
      try {
        const name = String(req.body.name || '').trim().slice(0, 80);
        const category = String(req.body.category || '').trim().slice(0, 40);
        const price = Math.round(Number(req.body.price));
        const description = String(req.body.description || '').trim().slice(0, 240);
        const prepMinutes = Math.max(1, Math.min(90, Math.round(Number(req.body.prepMinutes) || 10)));
        const available = req.body.available !== undefined ? Boolean(req.body.available) : true;
        const rawNumber = Number(req.body.itemNumber);
        const itemNumber = Number.isInteger(rawNumber) && rawNumber > 0 ? rawNumber : undefined;
        const tags = Array.isArray(req.body.tags)
          ? req.body.tags
              .map((t: unknown) => String(t).trim().slice(0, 24))
              .filter(Boolean)
              .slice(0, 5)
          : [];

        if (!name || !category || !Number.isFinite(price) || price < 1 || price > 50000) {
          res.status(400).json({ error: 'Valid item name, category, and price (₹1–₹50,000) are required.' });
          return;
        }

        const imgCheck = sanitizeMenuImageInput(req.body.image);
        if (!imgCheck.ok) {
          res.status(400).json({ error: imgCheck.error });
          return;
        }

        const created = await createMenuItemRecord({
          name,
          category,
          price,
          description: description || `${name} freshly prepared at AGM Hotel.`,
          prepMinutes,
          tags,
          available,
          image: imgCheck.value,
          itemNumber,
        });

        const fullMenu = await listMenuItems();
        io.emit('menu:updated', fullMenu);
        res.status(201).json(created);
      } catch (error) {
        console.error('Create menu item failed:', error);
        res.status(500).json({ error: 'Failed to add menu item.' });
      }
    }
  );

  app.patch(
    '/api/staff/menu/:id',
    verifyCsrfHeaderAndOrigin,
    requireStaffRoles('cook', 'reception', 'owner'),
    async (req, res) => {
      try {
        const updates: Parameters<typeof updateMenuItemRecord>[1] = {};

        if (req.body.name !== undefined) {
          const cleanName = String(req.body.name).trim().slice(0, 80);
          if (!cleanName) {
            res.status(400).json({ error: 'Food item name cannot be empty.' });
            return;
          }
          updates.name = cleanName;
        }

        if (req.body.category !== undefined) {
          const cleanCat = String(req.body.category).trim().slice(0, 40);
          if (!cleanCat) {
            res.status(400).json({ error: 'Category cannot be empty.' });
            return;
          }
          updates.category = cleanCat;
        }

        if (req.body.price !== undefined) {
          const price = Math.round(Number(req.body.price));
          if (!Number.isFinite(price) || price < 1 || price > 50000) {
            res.status(400).json({ error: 'Price must be between ₹1 and ₹50,000.' });
            return;
          }
          updates.price = price;
        }

        if (req.body.description !== undefined) {
          updates.description = String(req.body.description).trim().slice(0, 240);
        }

        if (req.body.prepMinutes !== undefined) {
          updates.prepMinutes = Math.max(1, Math.min(90, Math.round(Number(req.body.prepMinutes) || 10)));
        }

        if (req.body.available !== undefined) {
          updates.available = Boolean(req.body.available);
        }

        if (req.body.itemNumber !== undefined) {
          const num = Math.round(Number(req.body.itemNumber));
          if (Number.isInteger(num) && num > 0) updates.itemNumber = num;
        }

        if (req.body.tags !== undefined) {
          updates.tags = Array.isArray(req.body.tags)
            ? req.body.tags
                .map((t: unknown) => String(t).trim().slice(0, 24))
                .filter(Boolean)
                .slice(0, 5)
            : [];
        }

        if (req.body.image !== undefined) {
          const imgCheck = sanitizeMenuImageInput(req.body.image);
          if (!imgCheck.ok) {
            res.status(400).json({ error: imgCheck.error });
            return;
          }
          updates.image = imgCheck.value;
        }

        const updated = await updateMenuItemRecord(req.params.id, updates);
        if (!updated) {
          res.status(404).json({ error: 'Menu item not found.' });
          return;
        }

        const fullMenu = await listMenuItems();
        io.emit('menu:updated', fullMenu);
        res.json(updated);
      } catch (error) {
        console.error('Update menu item failed:', error);
        res.status(500).json({ error: 'Failed to update menu item.' });
      }
    }
  );

  app.delete(
    '/api/staff/menu/:id',
    verifyCsrfHeaderAndOrigin,
    requireStaffRoles('cook', 'reception', 'owner'),
    async (req, res) => {
      try {
        const removed = await removeMenuItemRecord(req.params.id);
        if (!removed) {
          res.status(404).json({ error: 'Menu item not found.' });
          return;
        }
        const fullMenu = await listMenuItems();
        io.emit('menu:updated', fullMenu);
        res.json({ ok: true });
      } catch (error) {
        console.error('Remove menu item failed:', error);
        res.status(500).json({ error: 'Failed to remove menu item.' });
      }
    }
  );

  // --- OWNER EXCLUSIVE ROUTES ---
  app.get('/api/owner/overview', requireStaffRoles('owner'), async (_req, res) => {
    try {
      const [allOrders, staff] = await Promise.all([
        listOrders(),
        listStaffUsers(),
      ]);

      const totalOrderValue = allOrders.reduce((acc, o) => acc + o.total, 0);
      const activeOrdersCount = allOrders.filter((o) => o.status !== 'Served').length;
      const servedOrdersCount = allOrders.filter((o) => o.status === 'Served').length;

      const itemCounts: Record<string, { qty: number; revenue: number }> = {};
      for (const ord of allOrders) {
        for (const it of ord.items) {
          if (!itemCounts[it.name]) {
            itemCounts[it.name] = { qty: 0, revenue: 0 };
          }
          itemCounts[it.name].qty += it.quantity;
          itemCounts[it.name].revenue += it.price * it.quantity;
        }
      }
      const topItems = Object.entries(itemCounts)
        .map(([name, stats]) => ({ name, qty: stats.qty, revenue: stats.revenue }))
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 8);

      res.json({
        totalOrderValue,
        activeOrdersCount,
        servedOrdersCount,
        totalOrders: allOrders.length,
        topItems,
        staff,
      });
    } catch (error) {
      console.error('Owner overview failed:', error);
      res.status(500).json({ error: 'Failed to load overview.' });
    }
  });

  app.post('/api/owner/staff', verifyCsrfHeaderAndOrigin, requireStaffRoles('owner'), async (req: AuthedRequest, res) => {
    try {
      const name = String(req.body.name || '').trim().slice(0, 80);
      const cleanEmail = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const role = String(req.body.role || '') as StaffRole;

      if (!name || !EMAIL_RE.test(cleanEmail) || !(['cook', 'reception', 'owner'] as StaffRole[]).includes(role)) {
        res.status(400).json({ error: 'Valid name, email, and role are required.' });
        return;
      }
      if (password && password.length < 10) {
        res.status(400).json({ error: 'Password must be at least 10 characters when specified.' });
        return;
      }
      const existing = await findUserByEmail(cleanEmail);
      if (existing) {
        res.status(409).json({ error: 'Email is already registered.' });
        return;
      }

      const newStaff = await createStaffUser({
        name,
        email: cleanEmail,
        passwordHash: password ? await hashPassword(password) : undefined,
        role,
        verificationStatus: 'approved',
        active: true,
        verifiedBy: req.user?.email || 'owner',
      });

      res.status(201).json({
        id: String(newStaff.id),
        name: newStaff.name,
        email: newStaff.email,
        role: newStaff.role,
        active: true,
      });
    } catch (error) {
      console.error('Create staff failed:', error);
      res.status(500).json({ error: 'Failed to create staff account.' });
    }
  });

  app.patch(
    '/api/owner/staff/:id/toggle',
    verifyCsrfHeaderAndOrigin,
    requireStaffRoles('owner'),
    async (req: AuthedRequest, res) => {
      try {
        const targetId = Number(req.params.id);
        if (!Number.isInteger(targetId)) {
          res.status(400).json({ error: 'Invalid staff ID.' });
          return;
        }
        if (String(targetId) === req.user?.id) {
          res.status(400).json({ error: 'You cannot revoke your own active session account.' });
          return;
        }
        const result = await toggleStaffActive(targetId);
        if (!result) {
          res.status(404).json({ error: 'Staff account not found.' });
          return;
        }
        res.json(result);
      } catch (error) {
        console.error('Toggle staff failed:', error);
        res.status(500).json({ error: 'Failed to toggle staff access.' });
      }
    }
  );

  // --- AUTHENTICATED SOCKET.IO CHANNELS ---
  io.on('connection', async (socket) => {
    try {
      let joined = false;
      const bearerToken = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '';
      if (bearerToken) {
        const decoded = await adminAuth.verifyIdToken(bearerToken).catch(() => null);
        if (decoded?.email && decoded.email_verified) {
          const lookup = await findAuthorizedGoogleStaff(decoded.uid, decoded.email);
          if (lookup.reason === 'ok' && lookup.user) {
            socket.join(`role:${lookup.user.role}`);
            joined = true;
          }
        }
      }
      if (!joined) {
        const cookieUser = verifySocketToken(socket);
        if (cookieUser) {
          const liveUser = await findUserByEmail(cookieUser.email);
          if (liveUser && liveUser.verificationStatus === 'approved' && liveUser.active) {
            socket.join(`role:${liveUser.role}`);
          }
        }
      }
    } catch {
      // Ignore unauthorized socket handshake
    }

    socket.on('track:order', (payload: { orderId?: string; trackingToken?: string }) => {
      if (
        payload &&
        typeof payload.orderId === 'string' &&
        typeof payload.trackingToken === 'string' &&
        verifyOrderTrackToken(payload.trackingToken, payload.orderId)
      ) {
        socket.join(`order:${payload.orderId}`);
      }
    });

    socket.on('track:table', (payload: { tableNumber?: number }) => {
      const tbl = Number(payload?.tableNumber);
      if (!Number.isInteger(tbl) || tbl < 0 || tbl > 20) return;
      for (const room of socket.rooms) {
        if (room.startsWith('table:')) {
          socket.leave(room);
        }
      }
      socket.join(`table:${tbl}`);
    });
  });

  // --- VITE / STATIC FRONTEND SERVING ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AGM Hotel Canteen server running on port ${PORT}`);
  });
}

startServer();
