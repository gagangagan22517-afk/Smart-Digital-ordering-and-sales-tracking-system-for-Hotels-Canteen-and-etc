import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { io, type Socket } from 'socket.io-client';
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useTransform,
  useMotionValueEvent,
} from 'motion/react';
import {
  ShoppingBag,
  Plus,
  Minus,
  X,
  Check,
  Search,
  ArrowUp,
  ArrowDown,
  Clock,
  RotateCcw,
  RefreshCw,
  UtensilsCrossed,
  Bell,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import DishImage from '../components/DishImage';
import AnimatedNumber from '../components/AnimatedNumber';
import type { CartItem, MenuItem, OrderRecord, OrderStatus } from '../types';

const ORDER_STEPS: OrderStatus[] = ['Pending', 'Preparing', 'Ready', 'Served'];
const TRACK_STORAGE_KEY = 'agm_active_order_track';

const CATEGORY_ORDER = [
  'Breakfast',
  'Beverages',
  'Meals',
  'Rice',
  'Fruit Juice',
  'Milk Shake',
  'Mocktails',
  'Snacks',
  'Sandwich',
  'Rolls & Wraps',
  'Pizza',
  'Burgers',
  'Maggie',
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  Pending: 'border-[#CFCFC7] bg-[#F7F7F5] text-[#4D5156]',
  Preparing: 'border-[#C9A24D]/60 bg-[#FBF7EB] text-[#856414]',
  Ready: 'border-[#0E4B3A]/40 bg-[#ECF6F2] text-[#0E4B3A]',
  Served: 'border-[#E2E1DC] bg-[#EFEFEA] text-[#4D5156]',
};

function formatOrderTimestamp(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Today · ${time}`;
  const day = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${day} · ${time}`;
}

export default function CustomerOrder() {
  const [params] = useSearchParams();
  const urlTable = params.get('table');
  const parsedTable = urlTable !== null ? Number(urlTable) : 1;
  const initialTable = Number.isInteger(parsedTable) && parsedTable >= 0 && parsedTable <= 20 ? parsedTable : 1;

  const [showEntry, setShowEntry] = useState(true);
  const [tableNumber, setTableNumber] = useState<number>(initialTable);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [addedToast, setAddedToast] = useState<{ label: string; sub?: string; key: number } | null>(null);

  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [trackingToken, setTrackingToken] = useState<string>('');

  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [selectedSpice, setSelectedSpice] = useState<'Regular' | 'Less Spicy' | 'Extra Spicy' | 'No Spice'>('Regular');
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});
  const [customNotes, setCustomNotes] = useState('');
  const [customQty, setCustomQty] = useState(1);

  const STANDARD_ADDONS = [
    { id: 'ghee', name: 'Extra Ghee / Neyi', price: 25 },
    { id: 'butter', name: 'Extra Butter', price: 20 },
    { id: 'cheese', name: 'Extra Cheese', price: 30 },
    { id: 'sambar', name: 'Extra Hot Sambar Bowl', price: 20 },
    { id: 'chutney', name: 'Extra Chutney & Dips', price: 15 },
    { id: 'masala', name: 'Extra Potato Masala Stuffing', price: 35 },
    { id: 'crispy', name: 'Make Extra Crispy / Well Done', price: 10 },
    { id: 'parcel', name: 'Airtight Parcel Packaging', price: 10 },
  ];

  const [tableHistory, setTableHistory] = useState<OrderRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const [isScrolled, setIsScrolled] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const tableNumberRef = useRef<number>(tableNumber);
  tableNumberRef.current = tableNumber;
  const toastTimerRef = useRef<number | null>(null);

  const { scrollYProgress, scrollY } = useScroll();
  const scrollBarScaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });
  const heroParallaxY = useTransform(scrollY, [0, 480], [0, 26]);
  const heroParallaxScale = useTransform(scrollY, [0, 480], [1, 1.04]);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const nextScrolled = latest > 24;
    const nextTop = latest > 480;
    setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    setShowBackTop((prev) => (prev === nextTop ? prev : nextTop));
  });

  useEffect(() => {
    const entryTimer = window.setTimeout(() => setShowEntry(false), 1150);
    return () => window.clearTimeout(entryTimer);
  }, []);

  const showFeedbackToast = useCallback((label: string, sub?: string) => {
    setAddedToast({ label, sub, key: Date.now() });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setAddedToast(null), 2100);
  }, []);

  const fetchTableHistory = useCallback(async (tbl: number, signal?: AbortSignal) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const res = await fetch(`/api/orders/table/${tbl}`, { signal });
      if (!res.ok) {
        throw new Error('Unable to load past orders for this table.');
      }
      const data = (await res.json()) as { tableNumber: number; orders: OrderRecord[] };
      setTableHistory(Array.isArray(data.orders) ? data.orders : []);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setHistoryError(err instanceof Error ? err.message : 'Unable to load order history.');
      setTableHistory([]);
    } finally {
      if (!signal?.aborted) {
        setHistoryLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetch('/api/menu')
      .then((r) => r.json())
      .then((data: MenuItem[]) => setMenu(Array.isArray(data) ? data : []))
      .catch(() => setMenu([]))
      .finally(() => setMenuLoading(false));

    const socket = io({ withCredentials: true });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('track:table', { tableNumber: tableNumberRef.current });
    });

    socket.on('menu:updated', (updatedMenu: MenuItem[]) => {
      setMenu(updatedMenu);
    });

    socket.on('order:updated', (ord: OrderRecord) => {
      setActiveOrder((cur) => (cur?.id === ord.id ? ord : cur));
      if (ord.tableNumber === tableNumberRef.current) {
        setTableHistory((prev) => {
          const exists = prev.some((o) => o.id === ord.id);
          return exists ? prev.map((o) => (o.id === ord.id ? ord : o)) : [ord, ...prev];
        });
      }
    });

    socket.on('table:order-updated', (ord: OrderRecord) => {
      setActiveOrder((cur) => (cur?.id === ord.id ? ord : cur));
      if (ord.tableNumber === tableNumberRef.current) {
        setTableHistory((prev) => {
          const exists = prev.some((o) => o.id === ord.id);
          return exists ? prev.map((o) => (o.id === ord.id ? ord : o)) : [ord, ...prev];
        });
      }
    });

    try {
      const saved = sessionStorage.getItem(TRACK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { orderId: string; token: string };
        if (parsed.orderId && parsed.token) {
          setTrackingToken(parsed.token);
          fetch(`/api/orders/${parsed.orderId}`, {
            headers: { 'X-Order-Token': parsed.token },
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((ord: OrderRecord | null) => {
              if (ord) {
                setActiveOrder(ord);
                socket.emit('track:order', { orderId: ord.id, trackingToken: parsed.token });
              }
            })
            .catch(() => {});
        }
      }
    } catch {
      // Ignore storage errors
    }

    return () => {
      socket.disconnect();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchTableHistory(tableNumber, controller.signal);
    if (socketRef.current?.connected) {
      socketRef.current.emit('track:table', { tableNumber });
    } else {
      socketRef.current?.emit('track:table', { tableNumber });
    }
    return () => controller.abort();
  }, [tableNumber, fetchTableHistory]);

  useEffect(() => {
    if (!activeOrder || activeOrder.status === 'Served') return;
    const pollTimer = window.setInterval(() => {
      if (trackingToken) {
        fetch(`/api/orders/${activeOrder.id}`, {
          headers: { 'X-Order-Token': trackingToken },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((ord: OrderRecord | null) => {
            if (ord) {
              setActiveOrder(ord);
              setTableHistory((prev) => {
                const exists = prev.some((o) => o.id === ord.id);
                return exists ? prev.map((o) => (o.id === ord.id ? ord : o)) : [ord, ...prev];
              });
            }
          })
          .catch(() => {});
      }
    }, 4000);
    return () => window.clearInterval(pollTimer);
  }, [activeOrder?.id, activeOrder?.status, trackingToken]);

  useEffect(() => {
    if (activeOrder && trackingToken && socketRef.current) {
      socketRef.current.emit('track:order', {
        orderId: activeOrder.id,
        trackingToken,
      });
    }
  }, [activeOrder?.id, trackingToken]);

  function openCustomization(item: MenuItem) {
    setCustomizingItem(item);
    setSelectedSpice('Regular');
    setSelectedAddons({});
    setCustomNotes('');
    setCustomQty(1);
  }

  function handleAddCustomizedToCart() {
    if (!customizingItem) return;
    const addonsList = STANDARD_ADDONS.filter(a => selectedAddons[a.id]);
    const addonsTotal = addonsList.reduce((s, a) => s + a.price, 0);
    const unitPrice = customizingItem.price + addonsTotal;

    setCart(prev => [
      ...prev,
      {
        ...customizingItem,
        price: unitPrice,
        basePrice: customizingItem.price,
        quantity: customQty,
        notes: customNotes,
        spiceLevel: selectedSpice,
        addons: addonsList,
        customPrice: unitPrice,
      }
    ]);
    showFeedbackToast(`Added customized ${customizingItem.name}`, `₹${unitPrice * customQty}`);
    setCustomizingItem(null);
  }

  function addToCart(item: MenuItem) {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id && c.spiceLevel === 'Regular' && (!c.addons || c.addons.length === 0));
      if (existing) {
        return prev.map((c) => (c.id === item.id && c.spiceLevel === 'Regular' && (!c.addons || c.addons.length === 0) ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { ...item, quantity: 1, notes: '', spiceLevel: 'Regular', addons: [], customPrice: item.price }];
    });
    showFeedbackToast(`Added ${item.name}`, `₹${item.price}`);
  }

  function updateQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  function updateNotes(id: string, notes: string) {
    setCart((prev) => prev.map((c) => (c.id === id ? { ...c, notes } : c)));
  }

  function handleReorder(ord: OrderRecord) {
    const menuById = new Map(menu.map((m) => [m.id, m]));
    let addedUnits = 0;
    let unavailableCount = 0;

    setCart((prev) => {
      const next = [...prev];
      for (const pastItem of ord.items) {
        const liveItem = menuById.get(pastItem.id);
        if (!liveItem || !liveItem.available) {
          unavailableCount += 1;
          continue;
        }
        addedUnits += pastItem.quantity;
        const idx = next.findIndex((c) => c.id === liveItem.id);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + pastItem.quantity,
            notes: next[idx].notes || pastItem.notes || '',
          };
        } else {
          next.push({
            ...liveItem,
            quantity: pastItem.quantity,
            notes: pastItem.notes || '',
            spiceLevel: 'Regular',
            addons: [],
            customPrice: liveItem.price,
          });
        }
      }
      return next;
    });

    if (addedUnits === 0) {
      showFeedbackToast('Items unavailable', 'These dishes are currently off menu');
      return;
    }

    if (unavailableCount > 0) {
      showFeedbackToast(
        `Added ${addedUnits} item${addedUnits === 1 ? '' : 's'} from ${ord.id}`,
        `${unavailableCount} item unavailable`
      );
    } else {
      showFeedbackToast(`Reordered ${addedUnits} item${addedUnits === 1 ? '' : 's'}`, ord.id);
    }
    setCartOpen(true);
  }

  function focusOrderInTracker(ord: OrderRecord) {
    setActiveOrder(ord);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handlePlaceOrder() {
    setOrderError('');
    setPlacingOrder(true);
    try {
      const res = await apiFetch<{ order: OrderRecord; trackingToken: string }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          tableNumber,
          items: cart.map(({ id, quantity, notes, price, spiceLevel, addons }) => {
            const addonSummary = (addons || []).map(a => `${a.name} (+₹${a.price})`).join(', ');
            const fullNotes = [
              spiceLevel && spiceLevel !== 'Regular' ? `Spice: ${spiceLevel}` : '',
              addonSummary ? `Add-ons: ${addonSummary}` : '',
              notes ? `Note: ${notes}` : '',
            ].filter(Boolean).join(' | ');
            return {
              id,
              quantity,
              price,
              notes: fullNotes,
            };
          }),
        }),
      });

      setActiveOrder(res.order);
      setTrackingToken(res.trackingToken);
      setTableHistory((prev) =>
        prev.some((o) => o.id === res.order.id) ? prev : [res.order, ...prev]
      );

      try {
        sessionStorage.setItem(
          TRACK_STORAGE_KEY,
          JSON.stringify({ orderId: res.order.id, token: res.trackingToken })
        );
      } catch {
        // Ignore storage errors
      }
      socketRef.current?.emit('track:order', {
        orderId: res.order.id,
        trackingToken: res.trackingToken,
      });
      setCart([]);
      setCartOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Failed to place order.');
    } finally {
      setPlacingOrder(false);
    }
  }

  const [callingStaff, setCallingStaff] = useState(false);

  async function handleCallStaff() {
    setCallingStaff(true);
    try {
      await apiFetch('/api/table/call-staff', {
        method: 'POST',
        body: JSON.stringify({ tableNumber }),
      });
      showFeedbackToast(`Staff called to ${tableLabel}`, 'A waiter is on their way');
    } catch (err) {
      showFeedbackToast('Failed to call staff', err instanceof Error ? err.message : 'Please try again');
    } finally {
      setCallingStaff(false);
    }
  }

  function jumpToCategory(catName: string) {
    setCategory(catName);
    const el = document.getElementById('menu-catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const categories = useMemo(() => {
    const present = Array.from(new Set(menu.map((m) => m.category)));
    present.sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
    return ['All', ...present];
  }, [menu]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menu.filter((item) => {
      const matchesCategory = category === 'All' || item.category === category;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        String(item.itemNumber) === q;
      return matchesCategory && matchesSearch;
    });
  }, [menu, category, searchQuery]);

  const groupedMenu = useMemo(() => {
    const groups: Array<{ category: string; items: MenuItem[] }> = [];
    const map = new Map<string, MenuItem[]>();
    for (const item of filteredMenu) {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    }
    for (const [cat, items] of map.entries()) {
      groups.push({ category: cat, items });
    }
    return groups;
  }, [filteredMenu]);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cart) {
      map.set(c.id, c.quantity);
    }
    return map;
  }, [cart]);

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const cartTotal = cart.reduce((s, c) => s + c.price * c.quantity, 0);
  const tableLabel = tableNumber === 0 ? 'Parcel / Takeaway' : `Table ${tableNumber}`;
  const activeStepIdx = activeOrder ? ORDER_STEPS.indexOf(activeOrder.status) : -1;

  // Professional animated layout without hidden opacity states

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] pb-28">
      {/* Scroll Progress Indicator (GPU accelerated transform) */}
      <motion.div
        style={{ scaleX: scrollBarScaleX }}
        className="fixed top-0 left-0 right-0 h-[2px] bg-[#0E4B3A] origin-left z-50 pointer-events-none will-change-transform"
        aria-hidden="true"
      />

      {/* Choreographed Physical Entry Curtain */}
      <AnimatePresence>
        {showEntry && (
          <motion.div
            initial={{ y: 0 }}
            exit={{ y: '-100%' }}
            transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setShowEntry(false)}
            className="fixed inset-0 z-50 bg-[#0D0F12] text-[#F5F4F0] flex flex-col items-center justify-center px-6 cursor-pointer select-none will-change-transform"
          >
            <motion.div
              initial={{ scale: 0.72, opacity: 0, rotate: -6 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              className="w-16 h-16 border border-[#D8B55B]/55 flex items-center justify-center mb-6 bg-[#15181E]"
            >
              <UtensilsCrossed className="w-7 h-7 text-[#D8B55B]" />
            </motion.div>
            <div className="flex items-center gap-4 mb-5">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="w-14 h-px bg-[#D8B55B] origin-right"
              />
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3, delay: 0.14 }}
                className="font-mono text-[10px] tracking-[0.3em] uppercase text-[#EAD28B]"
              >
                Est. Kitchen
              </motion.span>
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="w-14 h-px bg-[#D8B55B] origin-left"
              />
            </div>
            <div className="overflow-hidden">
              <motion.h1
                initial={{ y: '105%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.46, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                className="font-serif text-5xl sm:text-6xl tracking-tight text-center"
              >
                AGM Hotel
              </motion.h1>
            </div>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 0.8, y: 0 }}
              transition={{ duration: 0.38, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="mt-3 text-xs tracking-[0.22em] uppercase text-[#C2C6CE]"
            >
              Good Food · Good Mood
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Three-Zone Editorial Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b px-5 lg:px-10 py-3.5 flex items-center justify-between gap-8 transition-colors duration-200 ${
          isScrolled
            ? 'bg-[#F7F7F5]/95 backdrop-blur-md border-[#CFCFC7]'
            : 'bg-white border-[#E2E1DC]'
        }`}
      >
        <Link
          to="/order"
          className="font-serif text-xl font-semibold tracking-tight text-[#111315] flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <UtensilsCrossed className="w-4 h-4 text-[#856414]" />
          <span>AGM Hotel</span>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-[#4D5156]">
          <button
            type="button"
            onClick={() => jumpToCategory('All')}
            className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0"
          >
            Full Menu
          </button>
          <button
            type="button"
            onClick={() => jumpToCategory('Breakfast')}
            className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0"
          >
            Breakfast
          </button>
          <button
            type="button"
            onClick={() => jumpToCategory('Meals')}
            className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0"
          >
            Meals
          </button>
          <a
            href="#order-history"
            className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <span>Order History</span>
            {tableHistory.length > 0 && (
              <span className="font-mono text-[11px] text-[#856414] tabular-nums">
                ({tableHistory.length})
              </span>
            )}
          </a>
          <Link to="/staff/login" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Staff Portal
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            disabled={callingStaff}
            onClick={handleCallStaff}
            className="px-3.5 py-2 bg-white border border-[#CFCFC7] hover:border-[#0E4B3A] text-xs font-semibold text-[#111315] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Bell className={`w-3.5 h-3.5 text-[#856414] ${callingStaff ? 'animate-bounce' : ''}`} />
            <span>{callingStaff ? 'Calling...' : 'Call Waiter'}</span>
          </motion.button>

          <motion.button
            key={cartCount}
            initial={cartCount > 0 ? { scale: 0.94 } : false}
            animate={{ scale: 1 }}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 450, damping: 24 }}
            type="button"
            onClick={() => setCartOpen(true)}
            className="px-4 py-2 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{cartCount > 0 ? `Order (${cartCount}) · ₹${cartTotal}` : 'Selected (0)'}</span>
          </motion.button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-5 lg:px-10 pt-8 space-y-10">
        {/* Live Order Status Tracker */}
        <AnimatePresence>
          {activeOrder && (
            <motion.section
              id="live-tracker"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#12151A] text-[#F5F4F0] p-6 border border-[#262B33]"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <p className="font-mono text-xs text-[#C2C6CE] tabular-nums">
                    {activeOrder.id} ·{' '}
                    {activeOrder.tableNumber === 0 ? 'Parcel / Takeaway' : `Table ${activeOrder.tableNumber}`}
                  </p>
                  <motion.h2
                    key={activeOrder.status}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="font-serif text-2xl mt-0.5"
                  >
                    {activeOrder.status === 'Pending' && 'Order received — sent straight to kitchen'}
                    {activeOrder.status === 'Preparing' && 'Kitchen is cooking your food fresh'}
                    {activeOrder.status === 'Ready' && 'Your order is hot and ready'}
                    {activeOrder.status === 'Served' && 'Order served — enjoy your meal'}
                  </motion.h2>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <p className="text-[#C2C6CE]">Order Total</p>
                  <p className="text-base font-semibold text-[#D8B55B]">₹{activeOrder.total}</p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 mb-4">
                {ORDER_STEPS.map((st, idx) => {
                  const done = idx <= activeStepIdx;
                  const current = idx === activeStepIdx;
                  const activelyCooking = current && (st === 'Pending' || st === 'Preparing');
                  return (
                    <div key={st}>
                      <div className="h-1.5 mb-2 bg-white/15 overflow-hidden">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: done ? 1 : 0 }}
                          transition={{ type: 'spring', stiffness: 260, damping: 28, delay: idx * 0.05 }}
                          className={`h-full origin-left ${
                            activelyCooking
                              ? 'cooking-shimmer'
                              : current
                              ? 'bg-[#34D399]'
                              : 'bg-[#34D399]/80'
                          }`}
                        />
                      </div>
                      <p className={`text-xs font-medium ${done ? 'text-white' : 'text-white/45'}`}>{st}</p>
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-[#C2C6CE]">
                Items: {activeOrder.items.map((it) => `${it.quantity}× ${it.name}`).join(', ')}
              </p>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Culinary Bistro Split Hero */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="grid lg:grid-cols-12 gap-6 items-stretch border-b border-[#E2E1DC] pb-8"
        >
          <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-[#E2E1DC] p-7 sm:p-10">
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wide text-[#856414]">
                AGM Hotel · Fresh Kitchen · Parcel Available
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl leading-[1.06] tracking-tight text-[#111315]">
                Freshly Cooked Dishes, Straight to Your Table
              </h1>
              <p className="text-sm text-[#4D5156] max-w-xl leading-relaxed">
                Crisp ghee dosas, homestyle thalis, fragrant rice bowls, stone-baked pizzas, burgers, thick shakes, and evening snacks. Pick your table or Parcel and order directly.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E2E1DC] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex items-center gap-2 bg-[#F7F7F5] border border-[#CFCFC7] px-3.5 py-2.5">
                <label htmlFor="order-table-select" className="text-xs text-[#4D5156] whitespace-nowrap">
                  Serving:
                </label>
                <select
                  id="order-table-select"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(Number(e.target.value))}
                  className="text-xs font-mono font-semibold text-[#111315] bg-transparent focus:outline-none tabular-nums"
                >
                  <option value={0}>Parcel / Takeaway</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                    <option key={n} value={n}>
                      Table {n}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6B7075] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search item # or dish..."
                  className="pl-9 pr-4 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm text-[#111315] placeholder:text-[#6B7075] w-full focus:outline-none focus:border-[#0E4B3A]"
                />
              </div>

              <motion.a
                href="#menu-catalog"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                className="px-5 py-2.5 bg-[#111315] hover:bg-[#0E4B3A] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Browse Menu</span>
                <ArrowDown className="w-3.5 h-3.5" />
              </motion.a>
            </div>
          </div>

          <div className="lg:col-span-5 relative overflow-hidden border border-[#E2E1DC] bg-[#EFEFEA] min-h-[240px] lg:min-h-full">
            <motion.div
              style={{ y: heroParallaxY, scale: heroParallaxScale }}
              className="w-full h-full will-change-transform"
            >
              <img
                src="/src/assets/images/food_indian_thali_1796725318736.jpg"
                alt="AGM Hotel fresh thali and kitchen dishes"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </motion.div>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D0F12]/90 via-[#0D0F12]/45 to-transparent p-6 text-white">
              <p className="font-mono text-xs text-[#D8B55B] tabular-nums">
                {menu.length > 0 ? `${menu.length} Freshly Made Dishes` : 'Freshly Made Kitchen Menu'}
              </p>
              <p className="font-serif text-xl mt-0.5">Breakfast, Meals, Pizzas, Shakes &amp; Snacks</p>
            </div>
          </div>
        </motion.section>

        {/* Animated Sliding Category Tabs */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none">
            {categories.map((cat) => {
              const active = category === cat;
              return (
                <motion.button
                  key={cat}
                  type="button"
                  whileHover={{ scale: 1.04, y: -1 }}
                  whileTap={{ scale: 0.90 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                  onClick={() => setCategory(cat)}
                  className="relative px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer select-none"
                >
                  {active && (
                    <motion.span
                      layoutId="agmCategoryPill"
                      transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                      className="absolute inset-0 bg-[#111315] shadow-[0_4px_14px_rgba(17,19,21,0.25)]"
                    />
                  )}
                  <span className={`relative z-10 transition-colors ${active ? 'text-white font-semibold' : 'text-[#4D5156] hover:text-[#111315]'}`}>
                    {cat}
                  </span>
                </motion.button>
              );
            })}
          </div>

          <a
            href="#order-history"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#0E4B3A] hover:text-[#083428] whitespace-nowrap shrink-0"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{tableLabel} History ({tableHistory.length})</span>
          </a>
        </div>

        {/* Categorized 93-Item Food Catalog (120fps CSS-composited grid) */}
        <section id="menu-catalog" className="space-y-12 scroll-mt-24">
          {menuLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="h-80 bg-[#EFEFEA] border border-[#E2E1DC]" />
              ))}
            </div>
          ) : groupedMenu.length === 0 ? (
            <div className="bg-white border border-[#E2E1DC] p-12 text-center">
              <p className="font-serif text-2xl mb-1 text-[#111315]">No matching dishes</p>
              <p className="text-sm text-[#4D5156] mb-4">Clear your search or switch to All categories.</p>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setSearchQuery('');
                }}
                className="px-4 py-2 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold transition-colors active:scale-95"
              >
                Show Full Menu
              </button>
            </div>
          ) : (
            groupedMenu.map((group) => (
              <div key={group.category} className="space-y-5">
                <div className="flex items-baseline justify-between border-b border-[#CFCFC7] pb-2.5">
                  <h2 className="font-serif text-2xl lg:text-3xl text-[#111315]">{group.category}</h2>
                  <span className="font-mono text-xs text-[#6B7075] tabular-nums">
                    {group.items.length} items
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {group.items.map((item, idx) => {
                    const qtyInCart = cartQtyMap.get(item.id) || 0;
                    const staggerMs = (idx % 3) * 55;
                    return (
                      <motion.article
                        key={item.id}
                        initial={{ opacity: 0, y: 16, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 340, damping: 28, delay: (idx % 6) * 0.03 }}
                        className={`group dish-card-perf gpu-layer bg-white border flex flex-col justify-between transition-[box-shadow,border-color] duration-200 ${
                          item.available
                            ? 'hover:-translate-y-1.5 hover:shadow-[0_18px_36px_-14px_rgba(17,19,21,0.18)]'
                            : 'opacity-60'
                        } ${qtyInCart > 0 ? 'border-[#0E4B3A] shadow-[0_8px_22px_-12px_rgba(14,75,58,0.28)]' : 'border-[#E2E1DC]'}`}
                      >
                        <div>
                          {/* Dish Photography Container with Specular Glint */}
                          <div className="relative photo-sheen aspect-[4/3] w-full overflow-hidden border-b border-[#E2E1DC]">
                            <DishImage
                              src={item.image}
                              alt={item.name}
                              itemId={item.id}
                              category={item.category}
                              hoverZoom={item.available}
                              className="w-full h-full"
                            />
                            <div
                              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0D0F12]/40 to-transparent"
                              aria-hidden="true"
                            />
                            {!item.available && (
                              <div className="absolute inset-0 bg-[#0D0F12]/50 flex items-center justify-center">
                                <span className="px-3 py-1 bg-[#F7F7F5] text-[#111315] text-xs font-medium">
                                  Out of Stock
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Card Typography & Details */}
                          <div className="p-4 pb-2">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs text-[#6B7075] font-mono tabular-nums mb-1">
                                  <span>#{String(item.itemNumber).padStart(2, '0')}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-sans truncate">{item.category}</span>
                                  {item.tags.length > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-sans font-medium text-[#0E4B3A]">{item.tags[0]}</span>
                                    </>
                                  )}
                                </div>
                                <h3 className="font-semibold text-base text-[#111315] leading-snug">
                                  {item.name}
                                </h3>
                              </div>
                              <span className="font-mono text-base font-semibold tabular-nums shrink-0 text-[#856414]">
                                ₹{item.price}
                              </span>
                            </div>
                            <p className="text-xs text-[#4D5156] mt-1.5 line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        {/* Selection & Quantity Stepper */}
                        <div className="p-4 pt-3">
                          {!item.available ? (
                            <p className="text-xs font-medium text-[#6B7075] py-2 text-center bg-[#F7F7F5] border border-[#E2E1DC]">
                              Currently Unavailable
                            </p>
                          ) : qtyInCart > 0 ? (
                            <div className="flex items-center justify-between border border-[#0E4B3A] bg-[#ECF6F2]">
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, -1)}
                                aria-label={`Remove one ${item.name}`}
                                className="px-3.5 py-2 text-[#111315] hover:bg-white transition-colors active:scale-90"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <div className="overflow-hidden h-5 flex items-center">
                                <AnimatePresence mode="popLayout" initial={false}>
                                  <motion.span
                                    key={qtyInCart}
                                    initial={{ y: 8, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    exit={{ y: -8, opacity: 0 }}
                                    transition={{ duration: 0.14 }}
                                    className="font-mono text-xs font-semibold tabular-nums text-[#0E4B3A]"
                                  >
                                    {qtyInCart} selected
                                  </motion.span>
                                </AnimatePresence>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateQty(item.id, 1)}
                                aria-label={`Add one ${item.name}`}
                                className="px-3.5 py-2 text-[#111315] hover:bg-white transition-colors active:scale-90"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.92 }}
                                type="button"
                                onClick={() => openCustomization(item)}
                                className="py-2 border border-[#0E4B3A] text-[#0E4B3A] hover:bg-[#0E4B3A] hover:text-white text-xs font-semibold transition-colors"
                              >
                                + Customize
                              </motion.button>
                              <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.92 }}
                                type="button"
                                onClick={() => addToCart(item)}
                                className="py-2 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold transition-colors"
                              >
                                + Add
                              </motion.button>
                            </div>
                          )}
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>

        {/* Active Table Order History Section */}
        <section
          id="order-history"
          className="scroll-mt-24 pt-6 border-t border-[#CFCFC7] space-y-5"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#856414] mb-1">
                {tableLabel} · Live Kitchen Records
              </p>
              <h2 className="font-serif text-3xl text-[#111315]">Order History</h2>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-[#6B7075] tabular-nums">
                {tableHistory.length} order{tableHistory.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={() => fetchTableHistory(tableNumber)}
                disabled={historyLoading}
                className="px-3.5 py-2 bg-white border border-[#CFCFC7] hover:border-[#111315] text-xs font-medium text-[#111315] flex items-center gap-1.5 transition-colors active:scale-95 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {historyLoading ? (
            <div className="grid md:grid-cols-2 gap-5">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-44 bg-[#EFEFEA] border border-[#E2E1DC]" />
              ))}
            </div>
          ) : historyError ? (
            <div className="bg-white border border-[#FECACA] p-6 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-[#B91C1C]">{historyError}</p>
              <button
                type="button"
                onClick={() => fetchTableHistory(tableNumber)}
                className="px-4 py-2 bg-[#111315] text-white text-xs font-medium"
              >
                Retry
              </button>
            </div>
          ) : tableHistory.length === 0 ? (
            <div className="bg-white border border-dashed border-[#CFCFC7] p-10 text-center space-y-2">
              <Clock className="w-7 h-7 mx-auto text-[#6B7075] opacity-60" />
              <p className="font-serif text-xl text-[#111315]">No past orders yet for {tableLabel}</p>
              <p className="text-xs text-[#4D5156]">
                Orders placed for {tableLabel} will appear here immediately with live status updates and one-tap reordering.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-5">
              {tableHistory.map((ord) => (
                <article
                  key={ord.id}
                  className="bg-white border border-[#E2E1DC] p-5 flex flex-col justify-between gap-4 transition-[border-color,box-shadow] duration-200 hover:border-[#CFCFC7]"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EFEFEA]">
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#111315] tabular-nums">
                          {ord.id}
                        </p>
                        <p className="text-xs text-[#6B7075] mt-0.5 tabular-nums">
                          {ord.tableNumber === 0 ? 'Parcel / Takeaway' : `Table ${ord.tableNumber}`} ·{' '}
                          {formatOrderTimestamp(ord.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 border text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          STATUS_STYLE[ord.status]
                        }`}
                      >
                        {ord.status}
                      </span>
                    </div>

                    <ul className="space-y-1.5 text-sm">
                      {ord.items.map((it, i) => (
                        <li key={i} className="flex items-baseline justify-between gap-3">
                          <span className="text-[#111315] min-w-0 truncate">
                            <span className="font-mono text-xs font-semibold text-[#856414] mr-1.5 tabular-nums">
                              {it.quantity}×
                            </span>
                            {it.name}
                            {it.notes && (
                              <span className="text-xs text-[#6B7075] ml-1.5">({it.notes})</span>
                            )}
                          </span>
                          <span className="font-mono text-xs text-[#4D5156] tabular-nums shrink-0">
                            ₹{it.price * it.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-[#E2E1DC] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] text-[#6B7075] block">Order Total</span>
                      <span className="font-mono text-base font-semibold text-[#111315] tabular-nums">
                        ₹{ord.total}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {ord.status !== 'Served' && (
                        <button
                          type="button"
                          onClick={() => focusOrderInTracker(ord)}
                          className="px-3.5 py-2 border border-[#CFCFC7] hover:border-[#111315] text-xs font-medium text-[#111315] transition-colors active:scale-95"
                        >
                          Track Live
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleReorder(ord)}
                        className="px-3.5 py-2 bg-[#111315] hover:bg-[#0E4B3A] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reorder</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Floating Scroll-To-Top Button */}
      <AnimatePresence>
        {showBackTop && (
          <motion.button
            type="button"
            aria-label="Scroll to top"
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-20 right-5 z-20 p-3 bg-white border border-[#CFCFC7] text-[#111315] hover:border-[#0E4B3A] shadow-sm transition-colors"
          >
            <ArrowUp className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Brief Feedback Toast */}
      <AnimatePresence>
        {addedToast && !cartOpen && (
          <motion.div
            key={addedToast.key}
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-20 right-5 z-30 bg-[#12151A] text-[#F5F4F0] px-4 py-2.5 border border-[#262B33] text-xs flex items-center gap-2.5 shadow-lg pointer-events-none"
          >
            <Check className="w-3.5 h-3.5 text-[#D8B55B]" />
            <span>
              <strong className="font-medium">{addedToast.label}</strong>
              {addedToast.sub && (
                <>
                  {' '}
                  · <span className="font-mono tabular-nums text-[#EAD28B]">{addedToast.sub}</span>
                </>
              )}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Order Bar */}
      <AnimatePresence>
        {cartCount > 0 && !cartOpen && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="fixed bottom-4 left-4 right-4 z-30 max-w-2xl mx-auto"
          >
            <div className="bg-[#12151A] text-[#F5F4F0] px-5 py-3 flex items-center justify-between gap-4 border border-[#262B33] shadow-xl">
              <div>
                <p className="font-mono text-xs text-[#C2C6CE] tabular-nums">
                  {tableLabel} · {cartCount} item{cartCount === 1 ? '' : 's'}
                </p>
                <p className="font-mono text-base font-semibold text-[#D8B55B] tabular-nums">
                  <AnimatedNumber value={cartTotal} prefix="₹" duration={360} />
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 480, damping: 24 }}
                onClick={() => setCartOpen(true)}
                className="px-5 py-2.5 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Review &amp; Order</span>
                <ShoppingBag className="w-4 h-4" />
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-Over Direct Order Drawer (No Payment Step) */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-40 bg-[#0D0F12]/55 flex justify-end"
            onClick={() => setCartOpen(false)}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#E2E1DC]"
            >
              <div className="px-6 py-5 border-b border-[#E2E1DC] flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-[#856414]">{tableLabel}</p>
                  <h2 className="font-serif text-2xl text-[#111315]">Selected Items</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close order drawer"
                  className="p-2 hover:bg-[#F7F7F5] transition-colors active:scale-90"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {cart.length === 0 ? (
                  <div className="py-16 text-center text-sm text-[#4D5156]">
                    No items selected yet. Choose dishes from the menu first.
                  </div>
                ) : (
                  <AnimatePresence mode="popLayout">
                    {cart.map((c) => (
                      <motion.div
                        key={c.id}
                        layout
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.18 }}
                        className="border-b border-[#E2E1DC] pb-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <DishImage
                              src={c.image}
                              alt={c.name}
                              itemId={c.id}
                              category={c.category}
                              className="w-14 h-12 shrink-0 border border-[#E2E1DC]"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-sm text-[#111315] truncate">
                                <span className="font-mono text-xs text-[#6B7075] mr-1.5">
                                  #{String(c.itemNumber).padStart(2, '0')}
                                </span>
                                {c.name}
                              </p>
                              <p className="font-mono text-xs text-[#4D5156] tabular-nums mt-0.5">
                                ₹{c.price} × {c.quantity} = ₹{c.price * c.quantity}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center border border-[#CFCFC7] shrink-0">
                            <button
                              type="button"
                              onClick={() => updateQty(c.id, -1)}
                              className="p-1.5 hover:bg-[#F7F7F5] active:scale-90"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 font-mono text-xs tabular-nums">{c.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQty(c.id, 1)}
                              className="p-1.5 hover:bg-[#F7F7F5] active:scale-90"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          maxLength={120}
                          placeholder="Special instructions (e.g., no onions, extra cheese, parcel)"
                          value={c.notes}
                          onChange={(e) => updateNotes(c.id, e.target.value)}
                          className="w-full px-3 py-2 bg-[#F7F7F5] border border-[#E2E1DC] text-xs focus:outline-none focus:border-[#0E4B3A]"
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>

              {cart.length > 0 && (
                <div className="p-6 border-t border-[#E2E1DC] bg-[#F7F7F5] space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#4D5156]">Serving Location</span>
                    <select
                      value={tableNumber}
                      onChange={(e) => setTableNumber(Number(e.target.value))}
                      className="px-2.5 py-1.5 bg-white border border-[#CFCFC7] font-mono text-xs"
                    >
                      <option value={0}>Parcel / Takeaway</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                        <option key={n} value={n}>
                          Table {n}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex justify-between text-base font-semibold font-mono text-[#111315] tabular-nums pt-2 border-t border-[#CFCFC7]">
                    <span>Total Order Value</span>
                    <span className="text-[#856414]">₹{cartTotal}</span>
                  </div>

                  {orderError && (
                    <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
                      {orderError}
                    </p>
                  )}

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.97 }}
                    disabled={placingOrder}
                    onClick={handlePlaceOrder}
                    className="w-full py-3.5 bg-[#0E4B3A] hover:bg-[#083428] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{placingOrder ? 'Sending Order...' : `Place Order · ₹${cartTotal}`}</span>
                  </motion.button>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Item Customization & Add-ons Modal */}
      <AnimatePresence>
        {customizingItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#0D0F12]/60 flex items-center justify-center p-4 backdrop-blur-sm"
            onClick={() => setCustomizingItem(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#E2E1DC] w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E2E1DC] pb-4">
                <div>
                  <p className="font-mono text-xs text-[#856414] tabular-nums mb-1">
                    #{String(customizingItem.itemNumber).padStart(2, '0')} · {customizingItem.category}
                  </p>
                  <h2 className="font-serif text-2xl text-[#111315]">{customizingItem.name}</h2>
                  <p className="font-mono text-sm font-semibold text-[#856414] mt-1 tabular-nums">
                    Base: ₹{customizingItem.price}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomizingItem(null)}
                  className="p-2 hover:bg-[#F7F7F5] transition-colors"
                >
                  <X className="w-5 h-5 text-[#111315]" />
                </button>
              </div>

              {/* Spice Level Section */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-[#111315] uppercase tracking-wider">
                  Spice Level Preference
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['Regular', 'Less Spicy', 'Extra Spicy', 'No Spice'] as const).map((lvl) => (
                    <motion.button
                      key={lvl}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.95 }}
                      type="button"
                      onClick={() => setSelectedSpice(lvl)}
                      className={`py-2 px-3 text-xs font-medium border transition-all ${
                        selectedSpice === lvl
                          ? 'bg-[#0E4B3A] text-white border-[#0E4B3A] shadow-sm'
                          : 'bg-[#F7F7F5] text-[#4D5156] border-[#CFCFC7] hover:border-[#111315]'
                      }`}
                    >
                      {lvl}
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Add-ons & Sub-ons Section */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-[#111315] uppercase tracking-wider">
                  Custom Add-ons &amp; Sub-ons
                </label>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {STANDARD_ADDONS.map((addon) => {
                    const checked = Boolean(selectedAddons[addon.id]);
                    return (
                      <motion.button
                        key={addon.id}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() => setSelectedAddons((prev) => ({ ...prev, [addon.id]: !prev[addon.id] }))}
                        className={`p-3 text-left border flex items-center justify-between gap-3 transition-colors ${
                          checked
                            ? 'bg-[#ECF6F2] border-[#0E4B3A] text-[#0E4B3A]'
                            : 'bg-[#F7F7F5] border-[#CFCFC7] text-[#4D5156] hover:border-[#111315]'
                        }`}
                      >
                        <span className="text-xs font-medium">{addon.name}</span>
                        <span className="font-mono text-xs font-semibold tabular-nums">
                          +₹{addon.price}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Special Instructions */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#111315] uppercase tracking-wider">
                  Special Instructions
                </label>
                <input
                  type="text"
                  maxLength={120}
                  placeholder="e.g. extra crispy dosa, no onions, pack in separate box"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-xs text-[#111315] focus:outline-none focus:border-[#0E4B3A]"
                />
              </div>

              {/* Quantity & Add to Cart Button */}
              <div className="pt-4 border-t border-[#E2E1DC] flex items-center justify-between gap-4">
                <div className="flex items-center border border-[#CFCFC7] bg-[#F7F7F5]">
                  <button
                    type="button"
                    onClick={() => setCustomQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 hover:bg-white transition-colors active:scale-90"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 font-mono text-sm font-semibold tabular-nums">{customQty}</span>
                  <button
                    type="button"
                    onClick={() => setCustomQty((q) => q + 1)}
                    className="p-2.5 hover:bg-white transition-colors active:scale-90"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={handleAddCustomizedToCart}
                  className="flex-1 py-3 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-lg"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    Add to Order · ₹
                    {(customizingItem.price +
                      STANDARD_ADDONS.filter((a) => selectedAddons[a.id]).reduce(
                        (s, a) => s + a.price,
                        0
                      )) *
                      customQty}
                  </span>
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Professional Footer */}
      <footer className="max-w-7xl mx-auto px-5 lg:px-10 pt-16 pb-8 mt-16 border-t border-[#E2E1DC] flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-[#6B7075]">
        <div className="flex items-center gap-2 font-serif text-sm text-[#111315]">
          <UtensilsCrossed className="w-4 h-4 text-[#856414]" />
          <span>AGM Hotel · Good Food · Good Mood</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-6">
          <Link to="/about" className="hover:text-[#111315] transition-colors">About Us</Link>
          <Link to="/contact" className="hover:text-[#111315] transition-colors">Contact</Link>
          <Link to="/pricing" className="hover:text-[#111315] transition-colors">Pricing</Link>
          <Link to="/privacy" className="hover:text-[#111315] transition-colors">Privacy Policy (DPDP Act)</Link>
          <Link to="/terms" className="hover:text-[#111315] transition-colors">Terms &amp; Conditions</Link>
          <Link to="/refunds" className="hover:text-[#111315] transition-colors">Refund &amp; Cancellation</Link>
        </div>
        <p className="font-mono text-[11px]">© 2026 AGM Hotel. All rights reserved.</p>
      </footer>
    </div>
  );
}
