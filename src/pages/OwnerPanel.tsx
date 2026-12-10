import { useEffect, useState, useMemo, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import { UserPlus, LogOut } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getMemoryBearerToken } from '../lib/api';
import AnimatedNumber from '../components/AnimatedNumber';
import StaffOrderHistorySection from '../components/StaffOrderHistorySection';
import StaffVerificationSection from '../components/StaffVerificationSection';
import TableScannersSection from '../components/TableScannersSection';
import type { OrderRecord, OwnerOverview, StaffRole } from '../types';

export default function OwnerPanel() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<OwnerOverview | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<{ name: string; email: string; password: string; role: StaffRole }>({
    name: '',
    email: '',
    password: '',
    role: 'cook',
  });
  const [staffMsg, setStaffMsg] = useState('');
  const [staffError, setStaffError] = useState('');

  async function loadOverview() {
    try {
      const [overview, allOrders] = await Promise.all([
        apiFetch<OwnerOverview>('/api/owner/overview'),
        apiFetch<OrderRecord[]>('/api/staff/orders').catch(() => []),
      ]);
      setData(overview);
      setOrders(Array.isArray(allOrders) ? allOrders : []);
    } finally {
      setLoading(false);
    }
  }

  const dailySalesData = useMemo(() => {
    const map = new Map<string, number>();
    for (const ord of orders) {
      const d = new Date(ord.createdAt);
      const dayKey = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      map.set(dayKey, (map.get(dayKey) || 0) + ord.total);
    }
    const result = Array.from(map.entries()).map(([date, sales]) => ({ date, sales }));
    return result.length > 0 ? result : [{ date: 'Today', sales: data?.totalOrderValue || 0 }];
  }, [orders, data]);

  const peakHoursData = useMemo(() => {
    const hoursMap = Array.from({ length: 12 }, (_, i) => ({ hour: `${i + 9}:00`, orders: 0, revenue: 0 }));
    for (const ord of orders) {
      const h = new Date(ord.createdAt).getHours();
      if (h >= 9 && h <= 20) {
        const idx = h - 9;
        if (hoursMap[idx]) {
          hoursMap[idx].orders += 1;
          hoursMap[idx].revenue += ord.total;
        }
      }
    }
    return hoursMap;
  }, [orders]);

  useEffect(() => {
    loadOverview();
    const pollTimer = window.setInterval(() => {
      void loadOverview();
    }, 4000);
    const token = getMemoryBearerToken();
    const socket = io({ withCredentials: true, auth: token ? { token } : undefined });
    socket.on('order:created', loadOverview);
    socket.on('order:updated', loadOverview);
    return () => {
      window.clearInterval(pollTimer);
      socket.disconnect();
    };
  }, []);

  async function createStaff(e: FormEvent) {
    e.preventDefault();
    setStaffMsg('');
    setStaffError('');
    try {
      const created = await apiFetch<{ email: string; role: string }>('/api/owner/staff', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm({ name: '', email: '', password: '', role: 'cook' });
      setStaffMsg(`Created ${created.role} login for ${created.email}`);
      await loadOverview();
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Unable to create staff account.');
    }
  }

  async function toggleStaff(id: string) {
    setStaffError('');
    try {
      await apiFetch(`/api/owner/staff/${id}/toggle`, { method: 'PATCH' });
      await loadOverview();
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Failed to update staff status.');
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] pb-16">
      <header className="bg-[#12151A] text-[#F5F4F0] px-6 lg:px-10 py-4 flex items-center justify-between gap-8 border-b border-[#262B33]">
        <Link to="/owner" className="font-serif text-xl font-semibold tracking-tight whitespace-nowrap shrink-0">
          AGM Hotel · Owner Console
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-[#C2C6CE]">
          <span className="text-[#D8B55B] font-medium whitespace-nowrap shrink-0">Overview</span>
          <a href="#owner-order-history" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Order History
          </a>
          <Link to="/staff/history" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Full Archive
          </Link>
          <Link to="/staff/menu" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Menu &amp; Prices
          </Link>
          <a href="#owner-table-scanners" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Table Scanners
          </a>
          <Link to="/kitchen" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Kitchen Pass
          </Link>
          <Link to="/reception" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Reception Desk
          </Link>
          <Link to="/order?table=1" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Guest Menu
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 border border-white/25 hover:border-[#D8B55B] text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 lg:p-10 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E1DC] pb-5">
          <div>
            <p className="text-xs font-semibold text-[#856414] mb-1">Signed in as {user?.name}</p>
            <h1 className="font-serif text-3xl lg:text-4xl">Orders, Staff &amp; Table QR Stands</h1>
          </div>
          <Link
            to="/staff/menu"
            className="px-4 py-2.5 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Edit Menu, Photos &amp; Prices
          </Link>
        </div>

        {loading || !data ? (
          <div className="grid sm:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 bg-[#EFEFEA] border border-[#E2E1DC]" />
            ))}
          </div>
        ) : (
          <>
            <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Total Order Value', val: data.totalOrderValue, prefix: '₹', accent: true },
                { label: 'Active Kitchen Orders', val: data.activeOrdersCount, prefix: '', accent: false },
                { label: 'Served Orders', val: data.servedOrdersCount, prefix: '', accent: false },
                { label: 'Total Orders Placed', val: data.totalOrders, prefix: '', accent: false },
              ].map((kpi, idx) => (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24, delay: idx * 0.05 }}
                  className="bg-white border border-[#E2E1DC] p-6 transition-transform duration-150 hover:-translate-y-0.5 will-change-transform"
                >
                  <p className="text-xs text-[#6B7075]">{kpi.label}</p>
                  <p className={`font-serif text-4xl mt-2 tabular-nums ${kpi.accent ? 'text-[#856414]' : 'text-[#111315]'}`}>
                    <AnimatedNumber value={kpi.val} prefix={kpi.prefix} />
                  </p>
                </motion.div>
              ))}
            </section>

            {/* Visual Analytics & Recharts Graphs */}
            <section className="space-y-6">
              <div className="border-b border-[#E2E1DC] pb-3">
                <h2 className="font-serif text-2xl text-[#111315]">Visual Analytics &amp; Insights</h2>
                <p className="text-xs text-[#4D5156] mt-0.5">Real-time sales trends, peak dining hours, and popular dishes breakdown.</p>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                {/* Daily Sales Trend Chart */}
                <div className="bg-white border border-[#E2E1DC] p-6 space-y-4">
                  <h3 className="font-serif text-xl text-[#111315]">Daily Sales Trend</h3>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dailySalesData}>
                        <defs>
                          <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0E4B3A" stopOpacity={0.35}/>
                            <stop offset="95%" stopColor="#0E4B3A" stopOpacity={0.0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E1DC" />
                        <XAxis dataKey="date" stroke="#6B7075" fontSize={11} />
                        <YAxis stroke="#6B7075" fontSize={11} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#12151A', border: '1px solid #262B33', color: '#F5F4F0', fontSize: '12px' }}
                          formatter={(value: any) => [`₹${value}`, 'Sales']}
                        />
                        <Area type="monotone" dataKey="sales" stroke="#0E4B3A" strokeWidth={2} fillOpacity={1} fill="url(#salesGradient)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Peak Dining Hours Chart */}
                <div className="bg-white border border-[#E2E1DC] p-6 space-y-4">
                  <h3 className="font-serif text-xl text-[#111315]">Peak Dining Hours (Orders Count)</h3>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={peakHoursData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E1DC" />
                        <XAxis dataKey="hour" stroke="#6B7075" fontSize={11} />
                        <YAxis stroke="#6B7075" fontSize={11} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#12151A', border: '1px solid #262B33', color: '#F5F4F0', fontSize: '12px' }}
                          formatter={(value: any, name: any) => [value, String(name || '') === 'orders' ? 'Orders Count' : 'Revenue']}
                        />
                        <Bar dataKey="orders" fill="#856414" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </section>

            <StaffVerificationSection
              theme="light"
              id="owner-staff-verifications"
              onUpdated={loadOverview}
            />

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              <section className="lg:col-span-7 bg-white border border-[#E2E1DC] p-7">
                <h2 className="font-serif text-2xl mb-1 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-[#856414]" />
                  <span>Staff Credentials &amp; Access</span>
                </h2>
                <p className="text-xs text-[#4D5156] mb-5">
                  Each cook, reception clerk, and owner requires an authorized email (for Google Sign-In or password login).
                </p>

                <form onSubmit={createStaff} className="grid sm:grid-cols-2 gap-3 pb-6 mb-6 border-b border-[#E2E1DC]">
                  <input
                    required
                    placeholder="Full Name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Exact Login Email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                  />
                  <input
                    type="password"
                    minLength={10}
                    placeholder="Password (10+ chars, or blank for Google)"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                  />
                  <div className="flex gap-2">
                    <select
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}
                      className="px-3 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm flex-1 focus:outline-none focus:border-[#0E4B3A]"
                    >
                      <option value="cook">Cook (Kitchen Pass)</option>
                      <option value="reception">Reception (Order Desk)</option>
                      <option value="owner">Owner (Full Access)</option>
                    </select>
                    <button
                      type="submit"
                      className="px-5 bg-[#111315] hover:bg-[#0E4B3A] text-white text-xs font-semibold transition-colors active:scale-95"
                    >
                      Add Staff
                    </button>
                  </div>
                  <AnimatePresence>
                    {staffMsg && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="sm:col-span-2 text-xs text-[#0E4B3A] bg-[#ECF6F2] border border-[#A7D7C5] px-3 py-2"
                      >
                        {staffMsg}
                      </motion.p>
                    )}
                    {staffError && (
                      <motion.p
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="sm:col-span-2 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2"
                      >
                        {staffError}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </form>

                <div className="divide-y divide-[#EFEFEA]">
                  {data.staff.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-4 py-3.5 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{s.name}</p>
                        <p className="font-mono text-xs text-[#6B7075] truncate">
                          {s.email} · <span className="text-[#111315] capitalize">{s.role}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleStaff(s.id)}
                        className={`px-3 py-1.5 text-xs font-medium border shrink-0 transition-colors active:scale-95 ${
                          s.active
                            ? 'border-[#A7D7C5] bg-[#ECF6F2] text-[#0E4B3A] hover:bg-[#D7EEE5]'
                            : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
                        }`}
                      >
                        {s.active ? 'Active' : 'Revoked'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="lg:col-span-5 bg-white border border-[#E2E1DC] p-7">
                <h2 className="font-serif text-2xl mb-1">Most Ordered Dishes</h2>
                <p className="text-xs text-[#4D5156] mb-5">Ranked by units ordered across AGM Hotel</p>

                {data.topItems.length === 0 ? (
                  <p className="text-sm text-[#4D5156] py-8 text-center border border-dashed border-[#CFCFC7]">
                    No dish orders recorded yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {data.topItems.map((it, idx) => {
                      const maxQty = data.topItems[0]?.qty || 1;
                      const pct = Math.max(4, Math.round((it.qty / maxQty) * 100));
                      return (
                        <div key={it.name} className="space-y-1.5">
                          <div className="flex justify-between text-sm">
                            <span className="font-medium">{it.name}</span>
                            <span className="font-mono text-xs tabular-nums text-[#4D5156]">
                              {it.qty} ordered · ₹{it.revenue}
                            </span>
                          </div>
                          <div className="h-1.5 bg-[#EFEFEA] overflow-hidden">
                            <motion.div
                              initial={{ scaleX: 0 }}
                              whileInView={{ scaleX: 1 }}
                              viewport={{ once: true, amount: 0.4 }}
                              transition={{ type: 'spring', stiffness: 180, damping: 24, delay: idx * 0.05 }}
                              className="h-full bg-[#0E4B3A] origin-left"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            <StaffOrderHistorySection theme="light" id="owner-order-history" />

            <TableScannersSection theme="light" id="owner-table-scanners" />
          </>
        )}
      </main>
    </div>
  );
}
