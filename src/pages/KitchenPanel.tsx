import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import {
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Flame,
  CheckCircle2,
  LogOut,
  PackageX,
  QrCode,
  History,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getMemoryBearerToken } from '../lib/api';
import {
  loadKitchenVoiceSettings,
  saveKitchenVoiceSettings,
  speakKitchenOrderAnnouncement,
  speakVoiceActivatedPrompt,
  stopKitchenSpeech,
  unlockKitchenAudio,
  type KitchenVoiceSettings,
} from '../lib/kitchenVoice';
import DishImage from '../components/DishImage';
import KitchenVoiceSettingsPanel from '../components/KitchenVoiceSettingsPanel';
import StaffOrderHistorySection from '../components/StaffOrderHistorySection';
import StaffVerificationSection from '../components/StaffVerificationSection';
import TableScannersSection from '../components/TableScannersSection';
import type { MenuItem, OrderRecord, OrderStatus, PendingVerificationRequest } from '../types';

export default function KitchenPanel() {
  const { user, logout } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [voiceSettings, setVoiceSettings] = useState<KitchenVoiceSettings>(() =>
    loadKitchenVoiceSettings()
  );
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [showVerifications, setShowVerifications] = useState(false);
  const [pendingVerificationsCount, setPendingVerificationsCount] = useState(0);
  const [showInventory, setShowInventory] = useState(false);
  const [showScanners, setShowScanners] = useState(false);
  const [showOrderHistory, setShowOrderHistory] = useState(false);
  const [inventorySearch, setInventorySearch] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'Active' | 'Served'>('Active');
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [now, setNow] = useState(Date.now());

  const voiceSettingsRef = useRef<KitchenVoiceSettings>(voiceSettings);
  voiceSettingsRef.current = voiceSettings;
  const announcedOrderIdsRef = useRef<Set<string>>(new Set());
  const initialSyncDoneRef = useRef(false);

  function updateVoiceSettings(next: KitchenVoiceSettings) {
    setVoiceSettings(next);
    saveKitchenVoiceSettings(next);
  }

  function announceNewOrderOnce(order: OrderRecord) {
    if (announcedOrderIdsRef.current.has(order.id)) return;
    announcedOrderIdsRef.current.add(order.id);
    speakKitchenOrderAnnouncement(order, voiceSettingsRef.current);
  }

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleGesture = () => {
      void unlockKitchenAudio().then((ok) => {
        if (ok) setAudioUnlocked(true);
      });
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, []);

  useEffect(() => {
    let active = true;

    const syncOrders = async (announceFresh: boolean) => {
      try {
        const ordData = await apiFetch<OrderRecord[]>('/api/staff/orders');
        if (!active || !Array.isArray(ordData)) return;

        if (!initialSyncDoneRef.current) {
          for (const ord of ordData) {
            announcedOrderIdsRef.current.add(ord.id);
          }
          initialSyncDoneRef.current = true;
        } else if (announceFresh) {
          // Announce newly discovered pending/preparing orders (newest first -> oldest first)
          const freshOrders = ordData
            .filter((o) => !announcedOrderIdsRef.current.has(o.id) && o.status !== 'Served')
            .reverse();
          for (const fresh of freshOrders) {
            announceNewOrderOnce(fresh);
          }
          for (const ord of ordData) {
            announcedOrderIdsRef.current.add(ord.id);
          }
        }

        setOrders(ordData);
      } catch {
        // Ignore transient poll errors
      }
    };

    Promise.all([
      syncOrders(false),
      fetch('/api/menu').then((r) => r.json()).catch(() => []),
      apiFetch<{ pending: PendingVerificationRequest[] }>('/api/staff/verifications').catch(() => ({
        pending: [],
      })),
    ])
      .then(([, menuData, verifyData]) => {
        if (!active) return;
        if (Array.isArray(menuData)) setMenu(menuData);
        if (Array.isArray(verifyData?.pending)) {
          setPendingVerificationsCount(verifyData.pending.length);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const pollTimer = window.setInterval(() => {
      void syncOrders(true);
    }, 2500);

    const token = getMemoryBearerToken();
    const socket = io({ withCredentials: true, auth: token ? { token } : undefined });
    socket.on('connect', () => {
      setSocketConnected(true);
      void syncOrders(true);
    });
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('order:created', (order: OrderRecord) => {
      setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
      if (initialSyncDoneRef.current) {
        announceNewOrderOnce(order);
      } else {
        announcedOrderIdsRef.current.add(order.id);
      }
    });

    socket.on('order:updated', (updated: OrderRecord) => {
      announcedOrderIdsRef.current.add(updated.id);
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === updated.id);
        return exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
      });
    });

    socket.on('menu:updated', (updatedMenu: MenuItem[]) => {
      setMenu(updatedMenu);
    });

    socket.on('staff:verification-updated', (pendingList: PendingVerificationRequest[]) => {
      if (Array.isArray(pendingList)) {
        setPendingVerificationsCount(pendingList.length);
      }
    });

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      socket.disconnect();
      stopKitchenSpeech();
    };
  }, []);

  async function updateStatus(id: string, status: OrderStatus) {
    const updated = await apiFetch<OrderRecord>(`/api/kitchen/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (updated?.id) {
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    }
  }

  async function toggleStock(item: MenuItem) {
    await apiFetch(`/api/kitchen/menu/${item.id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ available: !item.available }),
    });
  }

  const visibleOrders =
    statusFilter === 'Active'
      ? orders.filter((o) => o.status !== 'Served')
      : orders.filter((o) => o.status === 'Served');

  const activeCount = orders.filter((o) => o.status !== 'Served').length;
  const outCount = menu.filter((m) => !m.available).length;
  const filteredInventory = menu.filter(
    (m) =>
      !inventorySearch.trim() ||
      m.name.toLowerCase().includes(inventorySearch.trim().toLowerCase()) ||
      m.category.toLowerCase().includes(inventorySearch.trim().toLowerCase())
  );

  function formatElapsed(ts: number) {
    const secs = Math.max(0, Math.floor((now - ts) / 1000));
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return { text: `${m}:${s}`, urgent: secs > 480 };
  }

  return (
    <div className="min-h-screen bg-[#0D0F12] text-[#F5F4F0] flex flex-col">
      <header className="border-b border-[#262B33] px-6 lg:px-10 py-4 flex items-center justify-between gap-8 bg-[#14171C]">
        <Link to="/kitchen" className="font-serif text-xl font-semibold tracking-tight whitespace-nowrap shrink-0">
          AGM Hotel · Kitchen Pass
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-[#B4B8BF]">
          <span className="text-[#D8B55B] font-semibold whitespace-nowrap shrink-0">
            Queue ({activeCount})
          </span>
          <Link to="/staff/history" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Order History
          </Link>
          <Link to="/staff/menu" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Menu &amp; Prices
          </Link>
          {user?.role === 'owner' && (
            <>
              <Link to="/reception" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
                Reception
              </Link>
              <Link to="/owner" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
                Owner Console
              </Link>
            </>
          )}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 bg-[#1B1F26] hover:bg-[#252A33] text-xs font-medium text-white flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <div className="border-b border-[#262B33] px-6 lg:px-10 py-3.5 bg-[#111418] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs text-[#B4B8BF] flex-wrap">
          <span className="inline-flex items-center gap-2 font-mono">
            <span
              className={`h-2 w-2 rounded-full ${socketConnected ? 'bg-emerald-400' : 'bg-[#D8B55B]'}`}
              aria-hidden="true"
            />
            <span>{socketConnected ? 'Live sync active' : 'Live DB sync active'}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Cook: {user?.name}</span>
          {voiceSettings.enabled && !audioUnlocked && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  setAudioUnlocked(true);
                  speakVoiceActivatedPrompt(voiceSettings);
                }}
                className="px-2.5 py-1 bg-[#D8B55B]/20 border border-[#D8B55B]/60 text-[#EAD28B] font-medium hover:bg-[#D8B55B]/30 transition-colors"
              >
                Enable Browser Audio
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-[#1B1F26] p-1 border border-[#262B33]">
            {(['Active', 'Served'] as const).map((tab) => {
              const active = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className="relative px-3.5 py-1 text-xs font-medium whitespace-nowrap shrink-0"
                >
                  {active && (
                    <motion.span
                      layoutId="kitchenFilterTab"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 bg-[#F5F4F0]"
                    />
                  )}
                  <span className={`relative z-10 ${active ? 'text-[#0D0F12]' : 'text-[#B4B8BF] hover:text-white'}`}>
                    {tab === 'Active' ? `Active (${activeCount})` : 'Served'}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              const nextSettings: KitchenVoiceSettings = {
                ...voiceSettings,
                enabled: !voiceSettings.enabled,
              };
              updateVoiceSettings(nextSettings);
              if (nextSettings.enabled) {
                speakVoiceActivatedPrompt(nextSettings);
              } else {
                stopKitchenSpeech();
              }
            }}
            className={`px-3.5 py-2 border text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0 ${
              voiceSettings.enabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-[#262B33] bg-[#14171C] text-[#B4B8BF]'
            }`}
          >
            {voiceSettings.enabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>
              {voiceSettings.enabled
                ? voiceSettings.languageMode === 'kn-en'
                  ? 'Voice On · EN+KN'
                  : voiceSettings.languageMode === 'kn'
                  ? 'Voice On · ಕನ್ನಡ'
                  : 'Voice On · EN'
                : 'Voice Muted'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !showVoiceSettings;
              setShowVoiceSettings(next);
              if (next) {
                setShowVerifications(false);
                setShowOrderHistory(false);
                setShowScanners(false);
                setShowInventory(false);
              }
            }}
            className={`px-3.5 py-2 border text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0 ${
              showVoiceSettings
                ? 'border-[#D8B55B]/60 bg-[#D8B55B]/15 text-[#EAD28B]'
                : 'border-[#262B33] bg-[#14171C] hover:border-[#D8B55B] text-[#F5F4F0]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-[#D8B55B]" />
            <span>Voice Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !showVerifications;
              setShowVerifications(next);
              if (next) {
                setShowVoiceSettings(false);
                setShowOrderHistory(false);
                setShowScanners(false);
                setShowInventory(false);
              }
            }}
            className={`px-3.5 py-2 border text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0 ${
              showVerifications
                ? 'border-[#D8B55B]/60 bg-[#D8B55B]/15 text-[#EAD28B]'
                : pendingVerificationsCount > 0
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                : 'border-[#262B33] bg-[#14171C] hover:border-[#D8B55B] text-[#F5F4F0]'
            }`}
          >
            <UserCheck className="w-4 h-4 text-[#D8B55B]" />
            <span>Verify Staff ({pendingVerificationsCount})</span>
          </button>

          <Link
            to="/staff/menu"
            className="px-3.5 py-2 border border-[#262B33] bg-[#14171C] hover:border-[#D8B55B] text-[#F5F4F0] text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 md:hidden"
          >
            <span>Menu &amp; Prices</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              const next = !showOrderHistory;
              setShowOrderHistory(next);
              if (next) {
                setShowVoiceSettings(false);
                setShowVerifications(false);
                setShowScanners(false);
                setShowInventory(false);
              }
            }}
            className={`px-3.5 py-2 border text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0 ${
              showOrderHistory
                ? 'border-[#D8B55B]/60 bg-[#D8B55B]/15 text-[#EAD28B]'
                : 'border-[#262B33] bg-[#14171C] hover:border-[#D8B55B] text-[#F5F4F0]'
            }`}
          >
            <History className="w-4 h-4 text-[#D8B55B]" />
            <span>Order History</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !showScanners;
              setShowScanners(next);
              if (next) {
                setShowVoiceSettings(false);
                setShowVerifications(false);
                setShowInventory(false);
                setShowOrderHistory(false);
              }
            }}
            className={`px-3.5 py-2 border text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0 ${
              showScanners
                ? 'border-[#D8B55B]/60 bg-[#D8B55B]/15 text-[#EAD28B]'
                : 'border-[#262B33] bg-[#14171C] hover:border-[#D8B55B] text-[#F5F4F0]'
            }`}
          >
            <QrCode className="w-4 h-4 text-[#D8B55B]" />
            <span>Table Scanners</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !showInventory;
              setShowInventory(next);
              if (next) {
                setShowVoiceSettings(false);
                setShowVerifications(false);
                setShowScanners(false);
                setShowOrderHistory(false);
              }
            }}
            className={`px-3.5 py-2 border text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0 ${
              showInventory
                ? 'border-[#D8B55B]/60 bg-[#D8B55B]/15 text-[#EAD28B]'
                : 'border-[#262B33] bg-[#14171C] hover:border-[#D8B55B] text-[#F5F4F0]'
            }`}
          >
            <PackageX className="w-4 h-4 text-[#D8B55B]" />
            <span>Stock ({outCount} Out)</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showVoiceSettings && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <KitchenVoiceSettingsPanel settings={voiceSettings} onChange={updateVoiceSettings} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showVerifications && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <StaffVerificationSection
              theme="dark"
              id="kitchen-staff-verifications"
              onCountChange={setPendingVerificationsCount}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showOrderHistory && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="border-b border-[#262B33]"
          >
            <StaffOrderHistorySection theme="dark" id="kitchen-order-history" externalOrders={orders} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showScanners && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="border-b border-[#262B33]"
          >
            <TableScannersSection theme="dark" id="kitchen-table-scanners" />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showInventory && (
          <motion.section
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="bg-[#14171C] border-b border-[#262B33] px-6 lg:px-10 py-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-medium text-white">Menu Availability Controls ({menu.length} items)</h2>
                <span className="text-xs text-[#B4B8BF]">Changes sync immediately to guest QR menus</span>
              </div>
              <input
                type="search"
                value={inventorySearch}
                onChange={(e) => setInventorySearch(e.target.value)}
                placeholder="Filter menu item..."
                className="px-3 py-1.5 bg-[#0D0F12] border border-[#262B33] text-xs text-white focus:outline-none focus:border-[#D8B55B]"
              />
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {filteredInventory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleStock(item)}
                  className={`p-2.5 border text-left flex items-center justify-between gap-3 transition-colors active:scale-95 ${
                    item.available
                      ? 'border-[#262B33] bg-[#0D0F12] hover:border-[#D8B55B]'
                      : 'border-red-500/50 bg-red-950/30'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <DishImage
                      src={item.image}
                      alt={item.name}
                      itemId={item.id}
                      category={item.category}
                      className="w-8 h-8 shrink-0 border border-[#262B33]"
                    />
                    <span className="text-xs font-medium truncate">
                      #{String(item.itemNumber).padStart(2, '0')} {item.name}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-[11px] shrink-0 ${
                      item.available ? 'text-emerald-400' : 'text-red-300'
                    }`}
                  >
                    {item.available ? 'In Stock' : 'Out'}
                  </span>
                </button>
              ))}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <main className="flex-1 p-6 lg:p-10">
        {loading ? (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-64 bg-[#14171C] border border-[#262B33]" />
            ))}
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="py-24 text-center border border-dashed border-[#262B33] bg-[#14171C]">
            <p className="font-serif text-3xl text-white/85">
              {statusFilter === 'Active' ? 'Kitchen pass is clear' : 'No served tickets yet'}
            </p>
            <p className="text-sm text-[#B4B8BF] mt-2">
              {statusFilter === 'Active'
                ? 'New table and parcel orders will appear and announce here automatically.'
                : 'Served tickets will appear here during service.'}
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5 items-start">
            {visibleOrders.map((order, idx) => {
              const elapsed = formatElapsed(order.createdAt);
              const tblLabel = order.tableNumber === 0 ? 'Parcel' : `Table ${order.tableNumber}`;
              return (
                <motion.article
                  key={order.id}
                  initial={{ opacity: 0, y: 16, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 320,
                    damping: 26,
                    delay: Math.min(idx, 8) * 0.03,
                  }}
                  className={`border bg-[#14171C] flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 will-change-transform relative overflow-hidden ${
                    order.status === 'Ready'
                      ? 'border-emerald-500/50'
                      : elapsed.urgent && order.status !== 'Served'
                      ? 'border-red-500/70'
                      : 'border-[#262B33]'
                  }`}
                >
                  {order.status === 'Preparing' && (
                    <div className="h-1 w-full cooking-shimmer" aria-hidden="true" />
                  )}
                  <div>
                    <div className="px-4 py-3 border-b border-[#262B33] flex items-center justify-between bg-[#1B1F26]">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-base font-semibold bg-[#F5F4F0] text-[#0D0F12] px-2.5 py-0.5 tabular-nums">
                          {tblLabel}
                        </span>
                        <span className="font-mono text-xs text-[#B4B8BF] tabular-nums">{order.id}</span>
                        <button
                          type="button"
                          onClick={() =>
                            speakKitchenOrderAnnouncement(order, voiceSettings, {
                              interrupt: true,
                              force: true,
                            })
                          }
                          aria-label={`Announce ${tblLabel} order`}
                          title="Announce order"
                          className="p-1 text-[#B4B8BF] hover:text-[#D8B55B] transition-colors"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <span
                          className={`text-sm font-semibold ${
                            elapsed.urgent && order.status !== 'Served' ? 'text-red-400' : 'text-[#D8B55B]'
                          }`}
                        >
                          {elapsed.text}
                        </span>
                        {elapsed.urgent && order.status !== 'Served' && (
                          <p className="text-[11px] text-red-400">Urgent</p>
                        )}
                      </div>
                    </div>

                    <ul className="p-4 space-y-3">
                      {order.items.map((item, i) => (
                        <li key={i} className="border-b border-[#262B33] pb-2.5 last:border-none last:pb-0">
                          <div className="text-sm font-medium text-white">
                            <span className="font-mono text-[#D8B55B] mr-2 tabular-nums">
                              {item.quantity}×
                            </span>
                            <span>{item.name}</span>
                          </div>
                          {item.notes && (
                            <p className="mt-1.5 font-mono text-xs text-[#EAD28B] bg-[#D8B55B]/10 border border-[#D8B55B]/25 px-2.5 py-1">
                              Note: {item.notes}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 bg-[#111418] border-t border-[#262B33]">
                    {order.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => updateStatus(order.id, 'Preparing')}
                        className="w-full py-2.5 bg-[#D8B55B] hover:bg-[#E7CA78] text-[#0D0F12] text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-95"
                      >
                        <Flame className="w-4 h-4" />
                        <span>Start Preparing</span>
                      </button>
                    )}

                    {order.status === 'Preparing' && (
                      <button
                        type="button"
                        onClick={() => updateStatus(order.id, 'Ready')}
                        className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#0D0F12] text-xs font-semibold flex items-center justify-center gap-2 transition-colors active:scale-95"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Ready for Pass</span>
                      </button>
                    )}

                    {order.status === 'Ready' && (
                      <button
                        type="button"
                        onClick={() => updateStatus(order.id, 'Served')}
                        className="w-full py-2.5 border border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/15 text-xs font-semibold transition-colors active:scale-95"
                      >
                        Confirm Served
                      </button>
                    )}

                    {order.status === 'Served' && (
                      <p className="text-center font-mono text-xs text-[#B4B8BF] py-1">
                        Served &amp; Completed
                      </p>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
