import crypto from 'node:crypto';
import { and, asc, desc, eq, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { menuItems, orderItems, orders, tableCalls, users } from './schema.ts';
import type { StaffRole } from '../../server/auth.ts';

export type VerificationStatus = 'approved' | 'pending' | 'rejected';

export interface DbUser {
  id: number;
  uid: string | null;
  name: string;
  email: string;
  passwordHash: string | null;
  role: StaffRole;
  active: boolean;
  envManaged: boolean;
  verificationStatus: VerificationStatus;
  verifiedBy: string | null;
  verifiedAt: Date | null;
}

function mapDbUser(row: typeof users.$inferSelect): DbUser {
  return {
    id: row.id,
    uid: row.uid,
    name: row.name,
    email: row.email,
    passwordHash: row.passwordHash,
    role: row.role as StaffRole,
    active: row.active,
    envManaged: row.envManaged,
    verificationStatus: (row.verificationStatus as VerificationStatus) || 'approved',
    verifiedBy: row.verifiedBy ?? null,
    verifiedAt: row.verifiedAt ?? null,
  };
}

export interface HydratedOrder {
  id: string;
  tableNumber: number;
  items: Array<{
    id: string;
    name: string;
    price: number;
    quantity: number;
    notes: string;
  }>;
  subtotal: number;
  tax: number;
  total: number;
  status: 'Pending' | 'Preparing' | 'Ready' | 'Served';
  paid: boolean;
  paidAt?: number;
  paymentMethod?: string;
  createdAt: number;
}

function wrapDbError(error: unknown): never {
  console.error('Database query failed:', error);
  throw new Error('Database query failed. Please try again later.', { cause: error });
}

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  try {
    const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    const row = rows[0];
    if (!row) return null;
    return mapDbUser(row);
  } catch (error) {
    wrapDbError(error);
  }
}

export async function countStaffUsers(): Promise<number> {
  try {
    const rows = await db.select({ id: users.id }).from(users);
    return rows.length;
  } catch (error) {
    wrapDbError(error);
  }
}

export async function hasActiveOwner(): Promise<boolean> {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.role, 'owner'), eq(users.verificationStatus, 'approved')));
    return rows.some((u) => u.active);
  } catch (error) {
    wrapDbError(error);
  }
}

export async function upsertEnvStaffUser(params: {
  name: string;
  email: string;
  passwordHash: string;
  role: StaffRole;
}): Promise<DbUser> {
  try {
    const cleanEmail = params.email.toLowerCase();
    const result = await db
      .insert(users)
      .values({
        name: params.name,
        email: cleanEmail,
        passwordHash: params.passwordHash,
        role: params.role,
        active: true,
        envManaged: true,
        verificationStatus: 'approved',
        verifiedBy: 'system-env',
        verifiedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          name: params.name,
          passwordHash: params.passwordHash,
          role: params.role,
          active: true,
          envManaged: true,
          verificationStatus: 'approved',
        },
      })
      .returning();

    return mapDbUser(result[0]);
  } catch (error) {
    wrapDbError(error);
  }
}

export async function createStaffUser(params: {
  uid?: string;
  name: string;
  email: string;
  passwordHash?: string;
  role: StaffRole;
  verificationStatus?: VerificationStatus;
  active?: boolean;
  verifiedBy?: string | null;
}): Promise<DbUser> {
  try {
    const status = params.verificationStatus ?? 'approved';
    const result = await db
      .insert(users)
      .values({
        uid: params.uid ?? null,
        name: params.name,
        email: params.email.toLowerCase(),
        passwordHash: params.passwordHash ?? null,
        role: params.role,
        active: params.active ?? status === 'approved',
        envManaged: false,
        verificationStatus: status,
        verifiedBy: params.verifiedBy ?? null,
        verifiedAt: status === 'approved' ? new Date() : null,
      })
      .returning();

    return mapDbUser(result[0]);
  } catch (error) {
    wrapDbError(error);
  }
}

export async function findAuthorizedGoogleStaff(uid: string, email: string): Promise<{
  user: DbUser | null;
  reason: 'ok' | 'unregistered' | 'pending' | 'rejected' | 'revoked' | 'uid_mismatch';
}> {
  try {
    const cleanEmail = email.toLowerCase();
    const existing = await findUserByEmail(cleanEmail);
    if (!existing) {
      return { user: null, reason: 'unregistered' };
    }
    if (existing.verificationStatus === 'pending') {
      return { user: existing, reason: 'pending' };
    }
    if (existing.verificationStatus === 'rejected') {
      return { user: existing, reason: 'rejected' };
    }
    if (!existing.active) {
      return { user: existing, reason: 'revoked' };
    }
    if (existing.uid && existing.uid !== uid) {
      return { user: null, reason: 'uid_mismatch' };
    }
    if (!existing.uid) {
      const updated = await db
        .update(users)
        .set({ uid })
        .where(eq(users.id, existing.id))
        .returning();
      return { user: mapDbUser(updated[0]), reason: 'ok' };
    }
    return { user: existing, reason: 'ok' };
  } catch (error) {
    wrapDbError(error);
  }
}

export async function submitStaffVerificationRequest(params: {
  uid?: string;
  name: string;
  email: string;
  passwordHash?: string;
  role: 'cook' | 'reception';
}): Promise<{
  status: 'submitted' | 'already_pending' | 'already_approved' | 'revoked';
  user?: DbUser;
}> {
  try {
    const cleanEmail = params.email.toLowerCase();
    const existing = await findUserByEmail(cleanEmail);

    if (existing) {
      if (existing.verificationStatus === 'approved' && existing.active) {
        return { status: 'already_approved', user: existing };
      }
      if (existing.verificationStatus === 'approved' && !existing.active) {
        return { status: 'revoked', user: existing };
      }
      if (existing.verificationStatus === 'pending') {
        return { status: 'already_pending', user: existing };
      }
      const resubmitted = await db
        .update(users)
        .set({
          name: params.name,
          role: params.role,
          uid: params.uid ?? existing.uid,
          passwordHash: params.passwordHash ?? existing.passwordHash,
          verificationStatus: 'pending',
          active: false,
          verifiedBy: null,
          verifiedAt: null,
        })
        .where(eq(users.id, existing.id))
        .returning();
      return { status: 'submitted', user: mapDbUser(resubmitted[0]) };
    }

    const inserted = await createStaffUser({
      uid: params.uid,
      name: params.name,
      email: cleanEmail,
      passwordHash: params.passwordHash,
      role: params.role,
      verificationStatus: 'pending',
      active: false,
      verifiedBy: null,
    });

    return { status: 'submitted', user: inserted };
  } catch (error) {
    wrapDbError(error);
  }
}

export async function listPendingVerificationRequests(): Promise<
  Array<{
    id: string;
    name: string;
    email: string;
    role: StaffRole;
    authMethod: 'google' | 'password';
    createdAt: number;
  }>
> {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.verificationStatus, 'pending'))
      .orderBy(desc(users.createdAt));

    return rows.map((r) => ({
      id: String(r.id),
      name: r.name,
      email: r.email,
      role: r.role as StaffRole,
      authMethod: r.uid ? 'google' : 'password',
      createdAt: r.createdAt.getTime(),
    }));
  } catch (error) {
    wrapDbError(error);
  }
}

export async function decideStaffVerification(params: {
  targetId: number;
  decision: 'approve' | 'reject';
  assignedRole?: StaffRole;
  verifierEmail: string;
  verifierRole: StaffRole;
}): Promise<
  | { ok: true; user: DbUser }
  | { ok: false; status: number; error: string }
> {
  try {
    const rows = await db.select().from(users).where(eq(users.id, params.targetId)).limit(1);
    const target = rows[0];
    if (!target || target.verificationStatus !== 'pending') {
      return { ok: false, status: 404, error: 'Pending verification request not found.' };
    }

    if (params.decision === 'approve') {
      const nextRole = params.assignedRole ?? (target.role as StaffRole);
      if (nextRole === 'owner' && params.verifierRole !== 'owner') {
        return {
          ok: false,
          status: 403,
          error: 'Only an existing Owner can verify and grant Owner-level access.',
        };
      }
      const updated = await db
        .update(users)
        .set({
          role: nextRole,
          verificationStatus: 'approved',
          active: true,
          verifiedBy: params.verifierEmail,
          verifiedAt: new Date(),
        })
        .where(eq(users.id, params.targetId))
        .returning();
      return { ok: true, user: mapDbUser(updated[0]) };
    }

    const updated = await db
      .update(users)
      .set({
        verificationStatus: 'rejected',
        active: false,
        verifiedBy: params.verifierEmail,
        verifiedAt: new Date(),
      })
      .where(eq(users.id, params.targetId))
      .returning();
    return { ok: true, user: mapDbUser(updated[0]) };
  } catch (error) {
    wrapDbError(error);
  }
}

export async function listStaffUsers(): Promise<
  Array<{
    id: string;
    name: string;
    email: string;
    role: StaffRole;
    active: boolean;
    envManaged: boolean;
    verificationStatus: VerificationStatus;
    verifiedBy: string | null;
  }>
> {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(or(eq(users.verificationStatus, 'approved'), eq(users.verificationStatus, 'rejected')))
      .orderBy(asc(users.id));
    return rows.map((r) => ({
      id: String(r.id),
      name: r.name,
      email: r.email,
      role: r.role as StaffRole,
      active: r.active,
      envManaged: r.envManaged,
      verificationStatus: (r.verificationStatus as VerificationStatus) || 'approved',
      verifiedBy: r.verifiedBy ?? null,
    }));
  } catch (error) {
    wrapDbError(error);
  }
}

export async function toggleStaffActive(userId: number): Promise<{ id: string; active: boolean } | null> {
  try {
    const existing = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!existing[0]) return null;
    const nextActive = !existing[0].active;
    const updated = await db
      .update(users)
      .set({ active: nextActive })
      .where(eq(users.id, userId))
      .returning();
    return { id: String(updated[0].id), active: updated[0].active };
  } catch (error) {
    wrapDbError(error);
  }
}

export async function listMenuItems() {
  try {
    return await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.archived, false))
      .orderBy(asc(menuItems.itemNumber), asc(menuItems.id));
  } catch (error) {
    wrapDbError(error);
  }
}

export async function createMenuItemRecord(params: {
  name: string;
  category: string;
  price: number;
  prepMinutes?: number;
  description?: string;
  tags?: string[];
  available?: boolean;
  image?: string;
  itemNumber?: number;
}) {
  try {
    let nextNumber = params.itemNumber;
    if (!nextNumber || nextNumber <= 0) {
      const top = await db
        .select({ itemNumber: menuItems.itemNumber })
        .from(menuItems)
        .orderBy(desc(menuItems.itemNumber))
        .limit(1);
      nextNumber = (top[0]?.itemNumber ?? 93) + 1;
    }

    const id = `agm-item-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const inserted = await db
      .insert(menuItems)
      .values({
        id,
        itemNumber: nextNumber,
        name: params.name,
        category: params.category,
        price: params.price,
        prepMinutes: params.prepMinutes ?? 10,
        description: params.description ?? '',
        tags: params.tags ?? [],
        available: params.available ?? true,
        archived: false,
        image: params.image ?? '',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError(error);
  }
}

export async function updateMenuItemRecord(
  id: string,
  updates: {
    name?: string;
    category?: string;
    price?: number;
    prepMinutes?: number;
    description?: string;
    tags?: string[];
    available?: boolean;
    image?: string;
    itemNumber?: number;
  }
) {
  try {
    const patch: Partial<typeof menuItems.$inferInsert> = {};
    if (updates.name !== undefined) patch.name = updates.name;
    if (updates.category !== undefined) patch.category = updates.category;
    if (updates.price !== undefined) patch.price = updates.price;
    if (updates.prepMinutes !== undefined) patch.prepMinutes = updates.prepMinutes;
    if (updates.description !== undefined) patch.description = updates.description;
    if (updates.tags !== undefined) patch.tags = updates.tags;
    if (updates.available !== undefined) patch.available = updates.available;
    if (updates.image !== undefined) patch.image = updates.image;
    if (updates.itemNumber !== undefined) patch.itemNumber = updates.itemNumber;

    const updated = await db
      .update(menuItems)
      .set(patch)
      .where(and(eq(menuItems.id, id), eq(menuItems.archived, false)))
      .returning();
    return updated[0] || null;
  } catch (error) {
    wrapDbError(error);
  }
}

export async function removeMenuItemRecord(id: string): Promise<boolean> {
  try {
    const existing = await db
      .select({ id: menuItems.id })
      .from(menuItems)
      .where(and(eq(menuItems.id, id), eq(menuItems.archived, false)))
      .limit(1);
    if (!existing[0]) return false;

    const used = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .where(eq(orderItems.menuItemId, id))
      .limit(1);

    if (used.length > 0) {
      await db
        .update(menuItems)
        .set({ archived: true, available: false })
        .where(eq(menuItems.id, id));
    } else {
      await db.delete(menuItems).where(eq(menuItems.id, id));
    }
    return true;
  } catch (error) {
    wrapDbError(error);
  }
}

export async function setMenuItemAvailability(id: string, available: boolean) {
  try {
    const updated = await db
      .update(menuItems)
      .set({ available })
      .where(and(eq(menuItems.id, id), eq(menuItems.archived, false)))
      .returning();
    return updated[0] || null;
  } catch (error) {
    wrapDbError(error);
  }
}

function hydrateOrderRow(
  ord: typeof orders.$inferSelect,
  items: Array<typeof orderItems.$inferSelect>
): HydratedOrder {
  return {
    id: ord.id,
    tableNumber: ord.tableNumber,
    subtotal: ord.subtotal,
    tax: ord.tax,
    total: ord.total,
    status: ord.status as HydratedOrder['status'],
    paid: ord.paid,
    createdAt: ord.createdAt.getTime(),
    items: items.map((it) => ({
      id: it.menuItemId,
      name: it.name,
      price: it.price,
      quantity: it.quantity,
      notes: it.notes,
    })),
  };
}

export async function listOrders(): Promise<HydratedOrder[]> {
  try {
    const rows = await db.query.orders.findMany({
      with: { items: true },
      orderBy: [desc(orders.createdAt)],
    });
    return rows.map((r) => hydrateOrderRow(r, r.items));
  } catch (error) {
    wrapDbError(error);
  }
}

export async function listOrdersByTable(tableNumber: number, limit = 25): Promise<HydratedOrder[]> {
  try {
    const rows = await db.query.orders.findMany({
      where: eq(orders.tableNumber, tableNumber),
      with: { items: true },
      orderBy: [desc(orders.createdAt)],
      limit,
    });
    return rows.map((r) => hydrateOrderRow(r, r.items));
  } catch (error) {
    wrapDbError(error);
  }
}

export async function getOrderById(orderId: string): Promise<HydratedOrder | null> {
  try {
    const row = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
      with: { items: true },
    });
    if (!row) return null;
    return hydrateOrderRow(row, row.items);
  } catch (error) {
    wrapDbError(error);
  }
}

export async function createOrderRecord(params: {
  tableNumber: number;
  items: Array<{ menuItemId: string; name: string; price: number; quantity: number; notes: string }>;
  subtotal: number;
  tax: number;
  total: number;
}): Promise<HydratedOrder> {
  try {
    const createdOrder = await db.transaction(async (tx) => {
      const seqRes = await tx.execute(
        sql`SELECT nextval(pg_get_serial_sequence('orders', 'seq_num'))::int AS seq`
      );
      const seq = Number((seqRes.rows?.[0] as { seq?: number } | undefined)?.seq || Date.now() % 100000);
      let orderId = `ORD-${104 + seq}`;

      const conflict = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      if (conflict.length > 0) {
        orderId = `ORD-${104 + seq}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      }

      const [inserted] = await tx
        .insert(orders)
        .values({
          id: orderId,
          seqNum: seq,
          tableNumber: params.tableNumber,
          subtotal: params.subtotal,
          tax: params.tax,
          total: params.total,
          status: 'Pending',
          paid: false,
        })
        .returning();

      const insertedItems = await tx
        .insert(orderItems)
        .values(
          params.items.map((it) => ({
            orderId: inserted.id,
            menuItemId: it.menuItemId,
            name: it.name,
            price: it.price,
            quantity: it.quantity,
            notes: it.notes,
          }))
        )
        .returning();

      return hydrateOrderRow(inserted, insertedItems);
    });

    return createdOrder;
  } catch (error) {
    wrapDbError(error);
  }
}

export async function updateOrderStatus(
  orderId: string,
  status: HydratedOrder['status']
): Promise<HydratedOrder | null> {
  try {
    const updated = await db
      .update(orders)
      .set({ status })
      .where(eq(orders.id, orderId))
      .returning();
    if (!updated[0]) return null;
    return getOrderById(orderId);
  } catch (error) {
    wrapDbError(error);
  }
}

export interface TableCallRecord {
  id: string;
  tableNumber: number;
  timestamp: number;
}

export async function createTableCallRecord(tableNumber: number): Promise<TableCallRecord> {
  try {
    const id = `call_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const [inserted] = await db
      .insert(tableCalls)
      .values({
        id,
        tableNumber,
        createdAt: new Date(),
      })
      .returning();
    return {
      id: inserted.id,
      tableNumber: inserted.tableNumber,
      timestamp: inserted.createdAt.getTime(),
    };
  } catch (error) {
    wrapDbError(error);
  }
}

export async function listActiveTableCalls(): Promise<TableCallRecord[]> {
  try {
    const rows = await db
      .select()
      .from(tableCalls)
      .orderBy(desc(tableCalls.createdAt))
      .limit(50);
    return rows.map((r) => ({
      id: r.id,
      tableNumber: r.tableNumber,
      timestamp: r.createdAt.getTime(),
    }));
  } catch (error) {
    wrapDbError(error);
  }
}

export async function dismissTableCallRecord(callId: string): Promise<TableCallRecord[]> {
  try {
    await db.delete(tableCalls).where(eq(tableCalls.id, callId));
    return listActiveTableCalls();
  } catch (error) {
    wrapDbError(error);
  }
}
