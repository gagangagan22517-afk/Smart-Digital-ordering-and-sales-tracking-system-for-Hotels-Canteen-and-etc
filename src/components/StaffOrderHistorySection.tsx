import { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import {
  Clock,
  Search,
  RefreshCw,
  ChevronDown,
  Flame,
  CheckCircle2,
  Check,
  Utensils,
} from 'lucide-react';
import { apiFetch, getMemoryBearerToken } from '../lib/api';
import AnimatedNumber from './AnimatedNumber';
import type { OrderRecord, OrderStatus } from '../types';

const STATUS_TABS: Array<'All' | OrderStatus> = ['All', 'Pending', 'Preparing', 'Ready', 'Served'];

function formatDateTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Today · ${time}`;
  const day = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${day} · ${time}`;
}

export default function StaffOrderHistorySection({
  theme = 'light',
  id = 'staff-order-history',
  externalOrders,
}: {
  theme?: 'light' | 'dark';
  id?: string;
  externalOrders?: OrderRecord[];
}) {
  const [internalOrders, setInternalOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(!externalOrders);
  const [error, setError] = useState('');
  const [selectedTable, setSelectedTable] = useState<'all' | number>('all');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const isDark = theme === 'dark';
  const orders = externalOrders ?? internalOrders;

  const loadOrders = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<OrderRecord[]>('/api/staff/orders');
      setInternalOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (externalOrders) {
      setLoading(false);
      return;
    }
    loadOrders();

    const token = getMemoryBearerToken();
    const socket = io({ withCredentials: true, auth: token ? { token } : undefined });
    socket.on('order:created', (order: OrderRecord) => {
      setInternalOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
    });
    socket.on('order:updated', (updated: OrderRecord) => {
      setInternalOrders((prev) => {
        const exists = prev.some((o) => o.id === updated.id);
        return exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
      });
    });
    return () => {
      socket.disconnect();
    };
  }, [externalOrders, loadOrders]);

  async function advanceOrderStatus(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    setError('');
    try {
      const updated = await apiFetch<OrderRecord>(`/api/kitchen/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!externalOrders) {
        setInternalOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchesTable = selectedTable === 'all' || ord.tableNumber === selectedTable;
      const matchesStatus = statusFilter === 'All' || ord.status === statusFilter;
      const tblLabel = ord.tableNumber === 0 ? 'parcel takeaway' : `table ${ord.tableNumber}`;
      const matchesQuery =
        !q ||
        ord.id.toLowerCase().includes(q) ||
        tblLabel.includes(q) ||
        ord.items.some(
          (it) => it.name.toLowerCase().includes(q) || (it.notes && it.notes.toLowerCase().includes(q))
        );
      return matchesTable && matchesStatus && matchesQuery;
    });
  }, [orders, selectedTable, statusFilter, searchQuery]);

  const filteredTotalValue = useMemo(
    () => filteredOrders.reduce((sum, o) => sum + o.total, 0),
    [filteredOrders]
  );

  const statusTone = (st: OrderStatus) => {
    if (isDark) {
      switch (st) {
        case 'Pending':
          return 'border-[#363D49] bg-[#1B1F26] text-[#C2C6CE]';
        case 'Preparing':
          return 'border-[#D8B55B]/55 bg-[#D8B55B]/15 text-[#EAD28B]';
        case 'Ready':
          return 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300';
        case 'Served':
          return 'border-[#262B33] bg-[#0D0F12] text-[#B4B8BF]';
      }
    }
    switch (st) {
      case 'Pending':
        return 'border-[#CFCFC7] bg-[#F7F7F5] text-[#4D5156]';
      case 'Preparing':
        return 'border-[#C9A24D]/60 bg-[#FBF7EB] text-[#856414]';
      case 'Ready':
        return 'border-[#0E4B3A]/40 bg-[#ECF6F2] text-[#0E4B3A]';
      case 'Served':
        return 'border-[#E2E1DC] bg-[#EFEFEA] text-[#4D5156]';
    }
  };

  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className={`border p-6 sm:p-7 scroll-mt-24 ${
        isDark
          ? 'bg-[#14171C] border-[#262B33] text-[#F5F4F0]'
          : 'bg-white border-[#E2E1DC] text-[#111315]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="font-serif text-2xl flex items-center gap-2.5">
            <Clock className={`w-5 h-5 ${isDark ? 'text-[#D8B55B]' : 'text-[#856414]'}`} />
            <span>Complete Order History (Dining &amp; Parcel)</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-[#B4B8BF]' : 'text-[#4D5156]'}`}>
            Filter past and live orders across every table, inspect itemized notes, or update kitchen status.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right font-mono text-xs tabular-nums">
            <p className={isDark ? 'text-[#B4B8BF]' : 'text-[#6B7075]'}>
              <AnimatedNumber value={filteredOrders.length} suffix=" orders" />
            </p>
            <p className={`text-sm font-semibold ${isDark ? 'text-[#D8B55B]' : 'text-[#856414]'}`}>
              <AnimatedNumber value={filteredTotalValue} prefix="₹" />
            </p>
          </div>
          {!externalOrders && (
            <button
              type="button"
              onClick={loadOrders}
              disabled={loading}
              className={`px-3.5 py-2 border text-xs font-medium flex items-center gap-1.5 transition-colors active:scale-95 disabled:opacity-50 ${
                isDark
                  ? 'border-[#262B33] bg-[#0D0F12] hover:border-[#D8B55B] text-[#F5F4F0]'
                  : 'border-[#CFCFC7] bg-[#F7F7F5] hover:border-[#111315] text-[#111315]'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls Bar: Status Tabs, Table Selector, Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 mb-6">
        <div
          className={`flex items-center gap-1 p-1 overflow-x-auto ${
            isDark ? 'bg-[#0D0F12] border border-[#262B33]' : 'bg-[#EFEFEA]'
          }`}
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className="relative px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
              >
                {active && (
                  <motion.span
                    layoutId={`${id}-status-pill`}
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className={`absolute inset-0 ${isDark ? 'bg-[#D8B55B]' : 'bg-[#111315]'}`}
                  />
                )}
                <span
                  className={`relative z-10 ${
                    active
                      ? isDark
                        ? 'text-[#0D0F12] font-semibold'
                        : 'text-white'
                      : isDark
                      ? 'text-[#B4B8BF] hover:text-white'
                      : 'text-[#4D5156] hover:text-[#111315]'
                  }`}
                >
                  {tab}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter order history by table"
            value={String(selectedTable)}
            onChange={(e) => setSelectedTable(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className={`px-3 py-2 border font-mono text-xs focus:outline-none ${
              isDark
                ? 'bg-[#0D0F12] border-[#262B33] text-[#F5F4F0] focus:border-[#D8B55B]'
                : 'bg-[#F7F7F5] border-[#CFCFC7] text-[#111315] focus:border-[#0E4B3A]'
            }`}
          >
            <option value="all">All Tables &amp; Parcel</option>
            <option value="0">Parcel / Takeaway (#0)</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
              <option key={n} value={n}>
                Table {n}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:w-64">
            <Search
              className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${
                isDark ? 'text-[#B4B8BF]' : 'text-[#6B7075]'
              }`}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ORD-# or dish name..."
              className={`w-full pl-8 pr-3 py-2 border text-xs focus:outline-none ${
                isDark
                  ? 'bg-[#0D0F12] border-[#262B33] text-white placeholder:text-[#8C939E] focus:border-[#D8B55B]'
                  : 'bg-[#F7F7F5] border-[#CFCFC7] text-[#111315] placeholder:text-[#6B7075] focus:border-[#0E4B3A]'
              }`}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className={`h-20 border ${
                isDark ? 'bg-[#0D0F12] border-[#262B33]' : 'bg-[#EFEFEA] border-[#E2E1DC]'
              }`}
            />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div
          className={`p-10 text-center border border-dashed space-y-2 ${
            isDark ? 'border-[#262B33] bg-[#0D0F12]' : 'border-[#CFCFC7] bg-[#F7F7F5]'
          }`}
        >
          <Utensils className={`w-6 h-6 mx-auto opacity-50 ${isDark ? 'text-[#B4B8BF]' : 'text-[#6B7075]'}`} />
          <p className="font-serif text-lg">No matching orders found</p>
          <p className={`text-xs ${isDark ? 'text-[#B4B8BF]' : 'text-[#4D5156]'}`}>
            Try clearing your search or selecting All Tables &amp; Statuses.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[34rem] overflow-y-auto pr-1">
          {filteredOrders.map((ord) => {
            const isOpen = expandedId === ord.id;
            const tblName = ord.tableNumber === 0 ? 'Parcel / Takeaway' : `Table ${ord.tableNumber}`;
            const unitCount = ord.items.reduce((s, it) => s + it.quantity, 0);
            const busy = updatingId === ord.id;

            return (
              <div
                key={ord.id}
                className={`border transition-colors duration-150 ${
                  isDark
                    ? isOpen
                      ? 'border-[#D8B55B]/60 bg-[#0D0F12]'
                      : 'border-[#262B33] bg-[#0D0F12] hover:border-[#363D49]'
                    : isOpen
                    ? 'border-[#0E4B3A] bg-[#F7F7F5]'
                    : 'border-[#E2E1DC] bg-[#F7F7F5] hover:border-[#CFCFC7]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : ord.id)}
                  className="w-full px-4 py-3.5 text-left flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
                      <span className="font-semibold">{ord.id}</span>
                      <span className={isDark ? 'text-[#8C939E]' : 'text-[#6B7075]'}>·</span>
                      <span className={`font-sans font-semibold ${isDark ? 'text-[#D8B55B]' : 'text-[#856414]'}`}>
                        {tblName}
                      </span>
                      <span className={isDark ? 'text-[#8C939E]' : 'text-[#6B7075]'}>·</span>
                      <span className={isDark ? 'text-[#B4B8BF]' : 'text-[#6B7075]'}>
                        {formatDateTime(ord.createdAt)}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 truncate ${isDark ? 'text-[#C2C6CE]' : 'text-[#4D5156]'}`}>
                      {unitCount} item{unitCount === 1 ? '' : 's'} —{' '}
                      {ord.items.map((it) => `${it.quantity}× ${it.name}`).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`px-2.5 py-0.5 border text-[11px] font-semibold ${statusTone(ord.status)}`}>
                      {ord.status}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums">₹{ord.total}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      } ${isDark ? 'text-[#B4B8BF]' : 'text-[#6B7075]'}`}
                    />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div
                        className={`px-4 pb-4 pt-3 border-t space-y-3 ${
                          isDark ? 'border-[#262B33]' : 'border-[#E2E1DC]'
                        }`}
                      >
                        <ul className="space-y-1.5 text-xs">
                          {ord.items.map((it, idx) => (
                            <li key={idx} className="flex items-baseline justify-between gap-4">
                              <div className="min-w-0">
                                <span className={`font-mono font-semibold mr-2 ${isDark ? 'text-[#D8B55B]' : 'text-[#856414]'}`}>
                                  {it.quantity}×
                                </span>
                                <span>{it.name}</span>
                                {it.notes && (
                                  <span className={`ml-2 italic ${isDark ? 'text-[#EAD28B]' : 'text-[#6B7075]'}`}>
                                    (Note: {it.notes})
                                  </span>
                                )}
                              </div>
                              <span className="font-mono tabular-nums shrink-0">
                                ₹{it.price * it.quantity}
                              </span>
                            </li>
                          ))}
                        </ul>

                        <div
                          className={`pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 ${
                            isDark ? 'border-[#262B33]' : 'border-[#E2E1DC]'
                          }`}
                        >
                          <span className={`font-mono text-[11px] ${isDark ? 'text-[#B4B8BF]' : 'text-[#6B7075]'}`}>
                            Order Total: ₹{ord.total}
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            {ord.status === 'Pending' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => advanceOrderStatus(ord.id, 'Preparing')}
                                className="px-3 py-1.5 bg-[#D8B55B] hover:bg-[#E7CA78] text-[#0D0F12] text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95 disabled:opacity-50"
                              >
                                <Flame className="w-3.5 h-3.5" />
                                <span>Start Preparing</span>
                              </button>
                            )}
                            {ord.status === 'Preparing' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => advanceOrderStatus(ord.id, 'Ready')}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95 disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Mark Ready</span>
                              </button>
                            )}
                            {ord.status !== 'Served' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => advanceOrderStatus(ord.id, 'Served')}
                                className={`px-3 py-1.5 border text-xs font-medium flex items-center gap-1.5 transition-colors active:scale-95 disabled:opacity-50 ${
                                  isDark
                                    ? 'border-[#363D49] hover:border-emerald-400 text-[#F5F4F0]'
                                    : 'border-[#CFCFC7] bg-white hover:border-[#111315] text-[#111315]'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Mark Served</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </motion.section>
  );
}
