import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  role: text('role').notNull(),
  active: boolean('active').notNull().default(true),
  envManaged: boolean('env_managed').notNull().default(false),
  verificationStatus: text('verification_status').notNull().default('approved'),
  verifiedBy: text('verified_by'),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tablePins = pgTable('table_pins', {
  tableNumber: integer('table_number').primaryKey(),
  pin: text('pin').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tableCalls = pgTable('table_calls', {
  id: text('id').primaryKey(),
  tableNumber: integer('table_number').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const menuItems = pgTable('menu_items', {
  id: text('id').primaryKey(),
  itemNumber: integer('item_number').notNull().default(0),
  name: text('name').notNull(),
  category: text('category').notNull(),
  price: integer('price').notNull(),
  prepMinutes: integer('prep_minutes').notNull().default(8),
  description: text('description').notNull(),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  available: boolean('available').notNull().default(true),
  archived: boolean('archived').notNull().default(false),
  image: text('image').notNull(),
});

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  seqNum: serial('seq_num').notNull(),
  tableNumber: integer('table_number').notNull(),
  subtotal: integer('subtotal').notNull(),
  tax: integer('tax').notNull(),
  total: integer('total').notNull(),
  status: text('status').notNull().default('Pending'),
  paid: boolean('paid').notNull().default(false),
  paidAt: timestamp('paid_at'),
  paymentMethod: text('payment_method'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: text('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  menuItemId: text('menu_item_id')
    .references(() => menuItems.id)
    .notNull(),
  name: text('name').notNull(),
  price: integer('price').notNull(),
  quantity: integer('quantity').notNull(),
  notes: text('notes').notNull().default(''),
});

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  menuItem: one(menuItems, {
    fields: [orderItems.menuItemId],
    references: [menuItems.id],
  }),
}));
