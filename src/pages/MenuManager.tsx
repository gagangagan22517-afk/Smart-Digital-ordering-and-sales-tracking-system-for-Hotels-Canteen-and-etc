import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Search,
  Check,
  X,
  LogOut,
  Image as ImageIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getMemoryBearerToken } from '../lib/api';
import DishImage from '../components/DishImage';
import type { MenuItem } from '../types';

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

async function compressImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    el.src = dataUrl;
  });

  const maxW = 720;
  const maxH = 540;
  let w = img.naturalWidth || 720;
  let h = img.naturalHeight || 540;
  const ratio = Math.min(maxW / w, maxH / h, 1);
  w = Math.max(1, Math.round(w * ratio));
  h = Math.max(1, Math.round(h * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to process image in browser.');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.82);
}

interface EditorDraft {
  id: string | null;
  itemNumber: string;
  name: string;
  category: string;
  customCategory: string;
  price: string;
  description: string;
  tag: string;
  image: string;
  available: boolean;
}

const EMPTY_DRAFT: EditorDraft = {
  id: null,
  itemNumber: '',
  name: '',
  category: 'Breakfast',
  customCategory: '',
  price: '',
  description: '',
  tag: '',
  image: '',
  available: true,
};

export default function MenuManager() {
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState<EditorDraft>(EMPTY_DRAFT);
  const [drawerError, setDrawerError] = useState('');
  const [drawerSaving, setDrawerSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const quickUploadItemRef = useRef<string | null>(null);
  const quickFileInputRef = useRef<HTMLInputElement | null>(null);
  const drawerFileInputRef = useRef<HTMLInputElement | null>(null);

  function notifySaved(msg: string) {
    setSavedToast(msg);
    window.setTimeout(() => {
      setSavedToast((cur) => (cur === msg ? '' : cur));
    }, 2400);
  }

  useEffect(() => {
    fetch('/api/menu')
      .then((r) => r.json())
      .then((data: MenuItem[]) => {
        if (Array.isArray(data)) setMenu(data);
      })
      .catch(() => setMenu([]))
      .finally(() => setLoading(false));

    const token = getMemoryBearerToken();
    const socket = io({ withCredentials: true, auth: token ? { token } : undefined });
    socket.on('menu:updated', (updatedMenu: MenuItem[]) => {
      if (Array.isArray(updatedMenu)) setMenu(updatedMenu);
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  const categories = useMemo(() => {
    const present = Array.from(new Set([...CATEGORY_ORDER, ...menu.map((m) => m.category)]));
    present.sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
    return present;
  }, [menu]);

  const filterTabs = useMemo(() => {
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
      const matchesCat = category === 'All' || item.category === category;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        String(item.itemNumber) === q;
      return matchesCat && matchesQuery;
    });
  }, [menu, category, searchQuery]);

  function openAddDrawer() {
    setDrawerError('');
    setDraft({
      ...EMPTY_DRAFT,
      category: category !== 'All' ? category : 'Breakfast',
    });
    setDrawerOpen(true);
  }

  function openEditDrawer(item: MenuItem) {
    setDrawerError('');
    const inKnown = categories.includes(item.category);
    setDraft({
      id: item.id,
      itemNumber: String(item.itemNumber || ''),
      name: item.name,
      category: inKnown ? item.category : '__custom__',
      customCategory: inKnown ? '' : item.category,
      price: String(item.price),
      description: item.description,
      tag: item.tags[0] || '',
      image: item.image || '',
      available: item.available,
    });
    setDrawerOpen(true);
  }

  async function handleQuickPriceSave(item: MenuItem) {
    setErrorBanner('');
    const raw = priceDrafts[item.id];
    const nextPrice = Math.round(Number(raw));
    if (!Number.isFinite(nextPrice) || nextPrice < 1 || nextPrice > 50000) {
      setErrorBanner(`Invalid price for ${item.name}. Enter a value between ₹1 and ₹50,000.`);
      return;
    }
    setSavingId(item.id);
    try {
      await apiFetch(`/api/staff/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ price: nextPrice }),
      });
      setPriceDrafts((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
      notifySaved(`Updated price for ${item.name} to ₹${nextPrice}`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update price.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleToggleAvailable(item: MenuItem) {
    setErrorBanner('');
    setSavingId(item.id);
    try {
      await apiFetch(`/api/kitchen/menu/${item.id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({ available: !item.available }),
      });
      notifySaved(`${item.name} marked ${!item.available ? 'In Stock' : 'Out of Stock'}`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to toggle availability.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleRemoveItem(item: MenuItem) {
    setErrorBanner('');
    setSavingId(item.id);
    try {
      await apiFetch(`/api/staff/menu/${item.id}`, { method: 'DELETE' });
      setConfirmRemoveId(null);
      notifySaved(`Removed ${item.name} from menu`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to remove item.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleQuickPhotoSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const targetId = quickUploadItemRef.current;
    e.target.value = '';
    if (!file || !targetId) return;

    setErrorBanner('');
    setSavingId(targetId);
    try {
      const compressed = await compressImageFile(file);
      await apiFetch(`/api/staff/menu/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify({ image: compressed }),
      });
      notifySaved('Updated food photo');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      quickUploadItemRef.current = null;
      setSavingId(null);
    }
  }

  async function handleDrawerFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDrawerError('');
    setUploadingImage(true);
    try {
      const compressed = await compressImageFile(file);
      setDraft((cur) => ({ ...cur, image: compressed }));
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Could not process image file.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSaveDrawer(e: FormEvent) {
    e.preventDefault();
    setDrawerError('');

    const finalCategory =
      draft.category === '__custom__' ? draft.customCategory.trim() : draft.category.trim();
    const numericPrice = Math.round(Number(draft.price));
    const numericItemNum = Number(draft.itemNumber);

    if (!draft.name.trim() || !finalCategory || !Number.isFinite(numericPrice) || numericPrice < 1) {
      setDrawerError('Please enter a food name, category, and valid price (₹1 or higher).');
      return;
    }

    setDrawerSaving(true);
    try {
      const payload = {
        name: draft.name.trim(),
        category: finalCategory,
        price: numericPrice,
        description: draft.description.trim(),
        tags: draft.tag.trim() ? [draft.tag.trim()] : [],
        image: draft.image.trim(),
        available: draft.available,
        ...(Number.isInteger(numericItemNum) && numericItemNum > 0 ? { itemNumber: numericItemNum } : {}),
      };

      if (draft.id) {
        await apiFetch(`/api/staff/menu/${draft.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notifySaved(`Saved changes to ${payload.name}`);
      } else {
        await apiFetch('/api/staff/menu', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifySaved(`Added ${payload.name} to menu`);
      }
      setDrawerOpen(false);
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Unable to save food item.');
    } finally {
      setDrawerSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] pb-16">
      <input
        ref={quickFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleQuickPhotoSelected}
      />

      <header className="bg-white border-b border-[#E2E1DC] px-6 lg:px-10 py-4 flex items-center justify-between gap-8 sticky top-0 z-20">
        <Link to="/staff/menu" className="font-serif text-xl font-semibold tracking-tight text-[#111315] whitespace-nowrap shrink-0">
          AGM Hotel · Menu Manager
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-[#4D5156]">
          <span className="text-[#0E4B3A] font-semibold whitespace-nowrap shrink-0">Menu &amp; Prices</span>
          <Link to="/staff/history" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Order History
          </Link>
          {(user?.role === 'cook' || user?.role === 'owner') && (
            <Link to="/kitchen" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
              Kitchen Pass
            </Link>
          )}
          {(user?.role === 'reception' || user?.role === 'owner') && (
            <Link to="/reception" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
              Reception Desk
            </Link>
          )}
          {user?.role === 'owner' && (
            <Link to="/owner" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
              Owner Console
            </Link>
          )}
          <Link to="/order?table=1" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Guest Menu
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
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
        {/* Header & Primary Action */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#E2E1DC] pb-6">
          <div>
            <p className="text-xs font-semibold text-[#856414] mb-1">
              Signed in as {user?.name} ({user?.role})
            </p>
            <h1 className="font-serif text-3xl lg:text-4xl tracking-tight text-[#111315]">
              Manage Dishes, Food Photos &amp; Prices
            </h1>
            <p className="text-xs text-[#4D5156] mt-1.5">
              Changes sync instantaneously to customer QR menus and kitchen displays.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7075] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item # or dish..."
                className="pl-9 pr-4 py-2.5 bg-white border border-[#CFCFC7] text-sm w-60 focus:outline-none focus:border-[#0E4B3A]"
              />
            </div>

            <button
              type="button"
              onClick={openAddDrawer}
              className="px-5 py-2.5 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Food Item</span>
            </button>
          </div>
        </div>

        {/* Feedback Banners */}
        <AnimatePresence>
          {errorBanner && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-4 py-3 text-xs flex items-center justify-between"
            >
              <span>{errorBanner}</span>
              <button type="button" onClick={() => setErrorBanner('')} className="p-1">
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Category Filter Tabs */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {filterTabs.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className="relative px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 active:scale-95"
                >
                  {active && (
                    <motion.span
                      layoutId="menuMgrCategoryPill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 bg-[#111315]"
                    />
                  )}
                  <span className={`relative z-10 ${active ? 'text-white' : 'text-[#4D5156] hover:text-[#111315]'}`}>
                    {cat}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="font-mono text-xs text-[#6B7075] whitespace-nowrap shrink-0 tabular-nums">
            {filteredMenu.length} / {menu.length} items
          </span>
        </div>

        {/* Menu Items Editor Grid (120fps CSS-composited) */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 bg-[#EFEFEA] border border-[#E2E1DC]" />
            ))}
          </div>
        ) : filteredMenu.length === 0 ? (
          <div className="bg-white border border-[#E2E1DC] p-12 text-center space-y-3">
            <p className="font-serif text-2xl">No dishes found</p>
            <p className="text-sm text-[#4D5156]">Adjust your filter or add a new food item.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredMenu.map((item) => {
              const draftPrice = priceDrafts[item.id] ?? String(item.price);
              const priceChanged = draftPrice !== String(item.price);
              const isBusy = savingId === item.id;
              const confirmingRemove = confirmRemoveId === item.id;

              return (
                <article
                  key={item.id}
                  className={`dish-card-perf gpu-layer bg-white border flex flex-col justify-between transition-[transform,border-color] duration-150 hover:-translate-y-0.5 ${
                    item.available ? 'border-[#E2E1DC]' : 'border-[#E2E1DC] opacity-80'
                  }`}
                >
                  <div>
                    <div className="photo-sheen relative aspect-[4/3] w-full overflow-hidden border-b border-[#E2E1DC] group">
                      <DishImage
                        src={item.image}
                        alt={item.name}
                        itemId={item.id}
                        category={item.category}
                        className="w-full h-full"
                      />
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            quickUploadItemRef.current = item.id;
                            quickFileInputRef.current?.click();
                          }}
                          className="px-2.5 py-1.5 bg-white/95 hover:bg-[#111315] hover:text-white text-[#111315] text-[11px] font-medium border border-[#CFCFC7] flex items-center gap-1 transition-colors active:scale-95 shadow-sm"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Photo</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-4 space-y-3">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#6B7075] font-mono tabular-nums mb-1">
                          <span>
                            #{String(item.itemNumber).padStart(2, '0')} · {item.category}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleAvailable(item)}
                            className={`font-sans text-[11px] font-semibold ${
                              item.available ? 'text-[#0E4B3A]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {item.available ? 'In Stock' : 'Out'}
                          </button>
                        </div>
                        <h2 className="font-semibold text-base text-[#111315] leading-snug truncate">
                          {item.name}
                        </h2>
                      </div>

                      {/* Quick Inline Price Control */}
                      <div className="flex items-center gap-2 pt-1">
                        <label htmlFor={`price-${item.id}`} className="text-xs text-[#856414] font-mono font-semibold">
                          ₹
                        </label>
                        <input
                          id={`price-${item.id}`}
                          type="number"
                          min={1}
                          max={50000}
                          value={draftPrice}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && priceChanged) {
                              e.preventDefault();
                              handleQuickPriceSave(item);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 bg-[#F7F7F5] border border-[#CFCFC7] font-mono text-sm tabular-nums focus:outline-none focus:border-[#0E4B3A]"
                        />
                        {priceChanged && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleQuickPriceSave(item)}
                            className="px-3 py-1.5 bg-[#0E4B3A] hover:bg-[#083428] text-white text-xs font-semibold shrink-0 transition-colors active:scale-95"
                          >
                            {isBusy ? '...' : 'Save'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Edit & Remove Controls */}
                  <div className="px-4 py-3 bg-[#F7F7F5] border-t border-[#E2E1DC]">
                    {confirmingRemove ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#B91C1C]">Remove dish?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="px-2.5 py-1 border border-[#CFCFC7] bg-white text-[11px]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemoveItem(item)}
                            className="px-2.5 py-1 bg-[#B91C1C] text-white text-[11px] font-medium"
                          >
                            Confirm
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(item)}
                          className="py-1.5 px-3 bg-white border border-[#CFCFC7] hover:border-[#111315] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(item.id)}
                          className="py-1.5 px-3 bg-white border border-[#CFCFC7] hover:border-[#B91C1C] hover:text-[#B91C1C] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Saved Toast */}
      <AnimatePresence>
        {savedToast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-5 right-5 z-40 bg-[#12151A] text-[#F5F4F0] px-4 py-3 border border-[#262B33] text-xs flex items-center gap-2 shadow-lg"
          >
            <Check className="w-4 h-4 text-[#D8B55B]" />
            <span>{savedToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Dish Slide-Over Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-[#0D0F12]/55 flex justify-end"
            onClick={() => setDrawerOpen(false)}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white h-full flex flex-col border-l border-[#E2E1DC]"
            >
              <div className="px-6 py-5 border-b border-[#E2E1DC] flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-[#856414]">{draft.id ? 'Editing Dish' : 'New Dish'}</p>
                  <h2 className="font-serif text-2xl">
                    {draft.id ? draft.name || 'Edit Food Item' : 'Add Food Item'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 hover:bg-[#F7F7F5]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveDrawer} className="flex-1 overflow-y-auto p-6 space-y-5">
                {/* Image Upload & URL Preview */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#4D5156] flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Food Image</span>
                    </label>
                    {draft.image && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, image: '' })}
                        className="text-[11px] text-[#B91C1C] hover:underline"
                      >
                        Clear Custom Image
                      </button>
                    )}
                  </div>

                  <div className="aspect-[4/3] w-full border border-[#CFCFC7] overflow-hidden bg-[#F7F7F5]">
                    <DishImage
                      src={draft.image}
                      alt={draft.name || 'Food preview'}
                      itemId={draft.id || undefined}
                      category={draft.category === '__custom__' ? draft.customCategory : draft.category}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="flex gap-2">
                    <input
                      ref={drawerFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleDrawerFileChange}
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => drawerFileInputRef.current?.click()}
                      className="px-4 py-2.5 border border-[#111315] bg-[#F7F7F5] hover:bg-[#111315] hover:text-white text-xs font-medium flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingImage ? 'Processing...' : 'Upload Photo'}</span>
                    </button>
                    <input
                      type="text"
                      value={draft.image.startsWith('data:') ? '' : draft.image}
                      onChange={(e) => setDraft({ ...draft, image: e.target.value })}
                      placeholder={
                        draft.image.startsWith('data:')
                          ? 'Uploaded photo stored (paste URL to replace)'
                          : 'Or paste image URL (https://...)'
                      }
                      className="flex-1 px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-xs focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">Food Name</label>
                    <input
                      required
                      maxLength={80}
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      placeholder="e.g. Ghee Masala Dosa"
                      className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">Menu #</label>
                    <input
                      type="number"
                      min={1}
                      value={draft.itemNumber}
                      onChange={(e) => setDraft({ ...draft, itemNumber: e.target.value })}
                      placeholder="Auto"
                      className="w-full px-3 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm font-mono focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">Category</label>
                    <select
                      value={draft.category}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="__custom__">+ New Category</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">Price (₹)</label>
                    <input
                      required
                      type="number"
                      min={1}
                      max={50000}
                      value={draft.price}
                      onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                      placeholder="60"
                      className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm font-mono focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>
                </div>

                {draft.category === '__custom__' && (
                  <div>
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">New Category Name</label>
                    <input
                      required
                      maxLength={40}
                      value={draft.customCategory}
                      onChange={(e) => setDraft({ ...draft, customCategory: e.target.value })}
                      placeholder="e.g. Desserts"
                      className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">Tag (Optional)</label>
                    <input
                      maxLength={24}
                      value={draft.tag}
                      onChange={(e) => setDraft({ ...draft, tag: e.target.value })}
                      placeholder="e.g. Bestseller, Spicy"
                      className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={draft.available}
                        onChange={(e) => setDraft({ ...draft, available: e.target.checked })}
                        className="w-4 h-4 accent-[#0E4B3A]"
                      />
                      <span>Available for Order</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4D5156] mb-1">Description</label>
                  <textarea
                    rows={3}
                    maxLength={240}
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    placeholder="Short appetizing description for customers..."
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                  />
                </div>

                {drawerError && (
                  <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
                    {drawerError}
                  </p>
                )}

                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="px-5 py-3 border border-[#CFCFC7] text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={drawerSaving}
                    className="flex-1 py-3 bg-[#0E4B3A] hover:bg-[#083428] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors active:scale-95 disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{drawerSaving ? 'Saving...' : draft.id ? 'Save Changes' : 'Add to Menu'}</span>
                  </button>
                </div>
              </form>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
