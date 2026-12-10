import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import { Receipt, Check, Printer, LogOut, Search, Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getMemoryBearerToken } from '../lib/api';
import AnimatedNumber from '../components/AnimatedNumber';
import StaffOrderHistorySection from '../components/StaffOrderHistorySection';
import StaffVerificationSection from '../components/StaffVerificationSection';
import TableScannersSection from '../components/TableScannersSection';
import type { OrderRecord } from '../types';

export default function ReceptionPanel() {
  const { user, logout } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [tableCalls, setTableCalls] = useState<Array<{ id: string; tableNumber: number; timestamp: number }>>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [filterState, setFilterState] = useState<'All' | 'Active' | 'Served'>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let active = true;

    const syncReception = async () => {
      try {
        const [ordData, calls] = await Promise.all([
          apiFetch<OrderRecord[]>('/api/staff/orders').catch(() => null),
          apiFetch<Array<{ id: string; tableNumber: number; timestamp: number }>>('/api/staff/table-calls').catch(() => null),
        ]);
        if (!active) return;
        if (Array.isArray(ordData)) {
          setOrders(ordData);
          setSelectedOrder((cur) => (cur ? ordData.find((o) => o.id === cur.id) || cur : cur));
        }
        if (Array.isArray(calls)) {
          setTableCalls(calls);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void syncReception();
    const pollTimer = window.setInterval(() => {
      void syncReception();
    }, 3000);

    const token = getMemoryBearerToken();
    const socket = io({ withCredentials: true, auth: token ? { token } : undefined });
    socket.on('connect', () => {
      void syncReception();
    });
    socket.on('order:created', (order: OrderRecord) => {
      setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
    });
    socket.on('order:updated', (upd: OrderRecord) => {
      setOrders((prev) => prev.map((o) => (o.id === upd.id ? upd : o)));
      setSelectedOrder((cur) => (cur?.id === upd.id ? upd : cur));
    });
    socket.on('table:staff-called', (call) => {
      setTableCalls((prev) => (prev.some((c) => c.id === call.id) ? prev : [call, ...prev]));
    });
    socket.on('table:calls-updated', (calls) => {
      setTableCalls(Array.isArray(calls) ? calls : []);
    });

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      socket.disconnect();
    };
  }, []);

  async function dismissTableCall(callId: string) {
    try {
      const res = await apiFetch<{ ok: true; calls: Array<{ id: string; tableNumber: number; timestamp: number }> }>(
        `/api/staff/table-calls/${callId}/dismiss`,
        { method: 'POST' }
      );
      if (res && Array.isArray(res.calls)) {
        setTableCalls(res.calls);
      }
    } catch {
      // ignore
    }
  }

  async function markServed(orderId: string) {
    setUpdating(true);
    try {
      const updated = await apiFetch<OrderRecord>(`/api/kitchen/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Served' }),
      });
      setSelectedOrder(updated);
    } finally {
      setUpdating(false);
    }
  }

  const totalOrderValue = orders.reduce((s, o) => s + o.total, 0);
  const activeOrders = orders.filter((o) => o.status !== 'Served');
  const readyOrders = orders.filter((o) => o.status === 'Ready');

  const filteredOrders = orders.filter((ord) => {
    const matchesTab =
      filterState === 'All' || (filterState === 'Served' ? ord.status === 'Served' : ord.status !== 'Served');
    const q = searchTerm.trim().toLowerCase();
    const tblText = ord.tableNumber === 0 ? 'parcel' : `table ${ord.tableNumber}`;
    const matchesSearch =
      !q ||
      ord.id.toLowerCase().includes(q) ||
      tblText.includes(q) ||
      String(ord.tableNumber) === q;
    return matchesTab && matchesSearch;
  });

  const floorSlots = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((tbl) => {
    const tblOrders = orders.filter((o) => o.tableNumber === tbl);
    const active = tblOrders.filter((o) => o.status !== 'Served');
    return {
      tableNumber: tbl,
      label: tbl === 0 ? 'Parcel' : `T-${tbl}`,
      activeCount: active.length,
      activeTotal: active.reduce((s, o) => s + o.total, 0),
      latestOrder: tblOrders[0] || null,
    };
  });

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315]">
      <header className="bg-white border-b border-[#E2E1DC] px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <Link to="/reception" className="font-serif text-xl font-semibold tracking-tight text-[#111315] whitespace-nowrap shrink-0">
          AGM Hotel · Reception Desk
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-[#4D5156]">
          <span className="text-[#0E4B3A] font-semibold whitespace-nowrap shrink-0">Order Desk</span>
          <a href="#reception-order-history" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Order History
          </a>
          <a href="#reception-staff-verifications" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Verify Staff
          </a>
          <Link to="/staff/history" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Archive
          </Link>
          <Link to="/staff/menu" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Menu &amp; Prices
          </Link>
          <a href="#reception-table-scanners" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Table Scanners
          </a>
          {user?.role === 'owner' && (
            <>
              <Link to="/kitchen" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
                Kitchen Pass
              </Link>
              <Link to="/owner" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
                Owner Console
              </Link>
            </>
          )}
        </nav>

        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 border border-[#CFCFC7] hover:border-[#111315] text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 lg:p-10 space-y-8">
        {tableCalls.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#12151A] text-[#F5F4F0] p-5 border border-[#D8B55B]/40 space-y-3 shadow-lg"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D8B55B] opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-[#D8B55B]" />
                </span>
                <h2 className="font-serif text-lg text-[#D8B55B]">
                  Customer Assistance Requested ({tableCalls.length})
                </h2>
              </div>
              <span className="font-mono text-xs text-[#C2C6CE]">Require Staff Attendant</span>
            </div>
            <div className="flex flex-wrap gap-3">
              {tableCalls.map((call) => (
                <div
                  key={call.id}
                  className="bg-[#1C2028] border border-[#2B313D] px-4 py-2.5 flex items-center justify-between gap-6"
                >
                  <div>
                    <p className="font-mono text-xs text-[#D8B55B] font-semibold tabular-nums">
                      {call.tableNumber === 0 ? 'Parcel / Takeaway' : `Table ${call.tableNumber}`}
                    </p>
                    <p className="text-[11px] text-[#C2C6CE] tabular-nums mt-0.5">
                      {new Date(call.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissTableCall(call.id)}
                    className="px-3 py-1.5 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold transition-colors active:scale-95"
                  >
                    Attend &amp; Dismiss
                  </button>
                </div>
              ))}
            </div>
          </motion.section>
        )}

        <section className="grid sm:grid-cols-3 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="bg-white border border-[#E2E1DC] p-6"
          >
            <p className="text-xs text-[#6B7075]">Total Order Value Today</p>
            <p className="font-serif text-3xl mt-1.5 tabular-nums text-[#111315]">
              <AnimatedNumber value={totalOrderValue} prefix="₹" />
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.05 }}
            className="bg-white border border-[#E2E1DC] p-6"
          >
            <p className="text-xs text-[#6B7075]">Active Orders ({readyOrders.length} Ready)</p>
            <p className="font-serif text-3xl mt-1.5 tabular-nums text-[#856414]">
              <AnimatedNumber value={activeOrders.length} />
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.1 }}
            className="bg-white border border-[#E2E1DC] p-6"
          >
            <p className="text-xs text-[#6B7075]">Reception Operator</p>
            <p className="font-serif text-2xl mt-2 truncate text-[#111315]">
              {user?.name || ''}
            </p>
          </motion.div>
        </section>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-serif text-2xl">Table &amp; Parcel Status</h2>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-xs text-[#6B7075]">
                Click any active table to view its order slip
              </span>
              <Link
                to="/staff/menu"
                className="px-3 py-1.5 bg-white border border-[#CFCFC7] hover:border-[#111315] text-xs font-medium transition-colors md:hidden"
              >
                Menu &amp; Prices
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-3">
            {floorSlots.map((slot) => (
              <button
                key={slot.tableNumber}
                type="button"
                onClick={() => {
                  if (slot.latestOrder) setSelectedOrder(slot.latestOrder);
                }}
                className={`p-3.5 bg-white border text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-95 ${
                  slot.activeCount > 0
                    ? 'border-[#0E4B3A]'
                    : 'border-[#E2E1DC] hover:border-[#CFCFC7]'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-mono font-semibold tabular-nums">{slot.label}</span>
                </div>
                {slot.activeCount > 0 ? (
                  <p className="font-mono text-xs font-semibold text-[#856414] tabular-nums">
                    {slot.activeCount} active · ₹{slot.activeTotal}
                  </p>
                ) : (
                  <p className="text-xs text-[#6B7075]">Open</p>
                )}
              </button>
            ))}
          </div>
        </section>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 bg-[#EFEFEA] p-1">
                {(['All', 'Active', 'Served'] as const).map((tab) => {
                  const active = filterState === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilterState(tab)}
                      className="relative px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      {active && (
                        <motion.span
                          layoutId="receptionFilterTab"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 bg-white"
                        />
                      )}
                      <span className={`relative z-10 ${active ? 'text-[#111315]' : 'text-[#4D5156] hover:text-[#111315]'}`}>
                        {tab}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#6B7075] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter by table, parcel, or ID..."
                  className="pl-9 pr-3 py-1.5 bg-white border border-[#CFCFC7] text-xs w-56 focus:outline-none focus:border-[#0E4B3A]"
                />
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-24 bg-[#EFEFEA] border border-[#E2E1DC]" />
                ))}
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#E2E1DC] p-12 text-center text-sm text-[#4D5156]">
                No orders match the current filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((ord) => {
                  const tblName = ord.tableNumber === 0 ? 'Parcel' : `Table ${ord.tableNumber}`;
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setSelectedOrder(ord)}
                      className={`w-full text-left p-5 bg-white border transition-[border-color,transform] duration-150 hover:-translate-y-0.5 flex items-center justify-between gap-4 ${
                        selectedOrder?.id === ord.id
                          ? 'border-[#0E4B3A]'
                          : 'border-[#E2E1DC] hover:border-[#CFCFC7]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-[#6B7075] mb-1 font-mono tabular-nums">
                          <span className="font-semibold text-[#111315]">{tblName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ord.id}</span>
                          <span aria-hidden="true">·</span>
                          <span className={ord.status === 'Ready' ? 'text-[#0E4B3A] font-semibold' : ''}>
                            {ord.status}
                          </span>
                        </div>
                        <p className="text-sm text-[#4D5156] truncate">
                          {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-base font-semibold text-[#856414] tabular-nums">₹{ord.total}</p>
                        <p className="text-xs text-[#6B7075]">
                          {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="lg:col-span-5">
            <AnimatePresence mode="wait">
              {selectedOrder ? (
                <motion.div
                  key={selectedOrder.id}
                  initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)', y: -10 }}
                  animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)', y: 0 }}
                  exit={{ opacity: 0, clipPath: 'inset(0 0 100% 0)', y: -6 }}
                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  className="bg-white border border-[#E2E1DC] p-7 sticky top-8 shadow-sm"
                >
                  <div id="thermal-receipt">
                    <div className="text-center border-b border-dashed border-[#CFCFC7] pb-4 mb-4">
                      <h2 className="font-serif text-2xl">AGM Hotel</h2>
                      <p className="font-mono text-xs text-[#6B7075] mt-1 tabular-nums">
                        Order Slip {selectedOrder.id} ·{' '}
                        {selectedOrder.tableNumber === 0 ? 'Parcel / Takeaway' : `Table ${selectedOrder.tableNumber}`}
                      </p>
                      <p className="font-mono text-[11px] text-[#6B7075] mt-0.5 tabular-nums">
                        {new Date(selectedOrder.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="space-y-2.5 text-sm border-b border-dashed border-[#CFCFC7] pb-4 mb-4">
                      {selectedOrder.items.map((it, idx) => (
                        <div key={idx} className="space-y-0.5">
                          <div className="flex justify-between gap-4">
                            <span>
                              {it.quantity}× {it.name}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">₹{it.price * it.quantity}</span>
                          </div>
                          {it.notes && (
                            <p className="font-mono text-[11px] text-[#6B7075]">Note: {it.notes}</p>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between text-base font-semibold font-mono text-[#111315] tabular-nums mb-6">
                      <span>Order Total</span>
                      <span className="text-[#856414]">₹{selectedOrder.total}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="py-3 border border-[#CFCFC7] hover:border-[#111315] text-xs font-medium flex items-center justify-center gap-2 transition-colors active:scale-95"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Print Order Slip</span>
                    </button>

                    {selectedOrder.status !== 'Served' ? (
                      <button
                        type="button"
                        disabled={updating}
                        onClick={() => markServed(selectedOrder.id)}
                        className="py-3 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-95 disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                        <span>{updating ? 'Updating...' : 'Mark Served'}</span>
                      </button>
                    ) : (
                      <div className="py-3 bg-[#ECF6F2] border border-[#A7D7C5] text-[#0E4B3A] text-xs font-medium flex items-center justify-center gap-2">
                        <Check className="w-4 h-4" />
                        <span>Served</span>
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : (
                <div className="border border-dashed border-[#CFCFC7] bg-white p-12 text-center text-[#4D5156]">
                  <Receipt className="w-8 h-8 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">Select any order or table to view its itemized slip or print.</p>
                </div>
              )}
            </AnimatePresence>
          </aside>
        </div>

        <StaffVerificationSection theme="light" id="reception-staff-verifications" />

        <StaffOrderHistorySection theme="light" id="reception-order-history" externalOrders={orders} />

        <TableScannersSection theme="light" id="reception-table-scanners" />
      </main>
    </div>
  );
}
