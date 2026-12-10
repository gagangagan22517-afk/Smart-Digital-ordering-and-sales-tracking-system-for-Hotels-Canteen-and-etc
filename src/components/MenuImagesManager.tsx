import { useMemo, useState, type ChangeEvent } from 'react';
import { motion } from 'motion/react';
import { Image as ImageIcon, Upload, Check, RotateCcw, Search, Layers } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { getDishVisualSpec } from '../lib/foodVisuals';
import DishImage from './DishImage';
import type { MenuItem } from '../types';

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const targetW = 640;
        const targetH = 480;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        // Center-crop to 4:3
        const srcRatio = img.width / img.height;
        const dstRatio = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcRatio > dstRatio) {
          sw = img.height * dstRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / dstRatio;
          sy = (img.height - sh) / 2;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export default function MenuImagesManager({
  menu,
  onMenuUpdated,
}: {
  menu: MenuItem[];
  onMenuUpdated: (nextMenu: MenuItem[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [draftUrls, setDraftUrls] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [bulkCategory, setBulkCategory] = useState('Breakfast');
  const [bulkUrl, setBulkUrl] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkMessage, setBulkMessage] = useState('');

  const categories = useMemo(() => {
    return Array.from(new Set(menu.map((m) => m.category)));
  }, [menu]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menu.filter((item) => {
      const matchCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        String(item.itemNumber) === q;
      return matchCat && matchQ;
    });
  }, [menu, search, selectedCategory]);

  async function saveItemImage(item: MenuItem, imageVal: string) {
    setErrorMsg('');
    setSavingId(item.id);
    try {
      const updated = await apiFetch<MenuItem>(`/api/owner/menu/${item.id}/image`, {
        method: 'PATCH',
        body: JSON.stringify({ image: imageVal }),
      });
      onMenuUpdated(menu.map((m) => (m.id === updated.id ? updated : m)));
      setDraftUrls((prev) => ({ ...prev, [item.id]: updated.image }));
      setSavedId(item.id);
      window.setTimeout(() => {
        setSavedId((cur) => (cur === item.id ? null : cur));
      }, 1800);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save dish image.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleFileSelect(item: MenuItem, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setSavingId(item.id);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await saveItemImage(item, dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process image file.');
      setSavingId(null);
    }
  }

  async function handleBulkApply(imageVal: string) {
    if (!imageVal.trim()) return;
    setErrorMsg('');
    setBulkMessage('');
    setBulkSaving(true);
    try {
      const res = await apiFetch<{ updatedCount: number; menu: MenuItem[] }>(
        '/api/owner/menu/category-image',
        {
          method: 'PATCH',
          body: JSON.stringify({ category: bulkCategory, image: imageVal.trim() }),
        }
      );
      onMenuUpdated(res.menu);
      setBulkMessage(`Updated ${res.updatedCount} items in ${bulkCategory}.`);
      setBulkUrl('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update category images.');
    } finally {
      setBulkSaving(false);
    }
  }

  async function handleBulkFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await handleBulkApply(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process bulk image.');
    }
  }

  return (
    <motion.section
      id="owner-menu-images"
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.04 }}
      transition={{ duration: 0.35 }}
      className="bg-white border border-[#E2E1DC] p-7 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E1DC] pb-5">
        <div>
          <h2 className="font-serif text-2xl flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#0E4B3A]" />
            <span>Menu Reference Images ({menu.length} Dishes)</span>
          </h2>
          <p className="text-xs text-[#4D5156] mt-1">
            Paste any image URL or upload a photo from your device for each dish. Changes sync immediately to guest menus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter dishes by category"
            className="px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-xs focus:outline-none focus:border-[#0E4B3A]"
          >
            <option value="All">All Categories ({menu.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-[#6B7075] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item # or dish..."
              className="pl-9 pr-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-xs w-52 focus:outline-none focus:border-[#0E4B3A]"
            />
          </div>
        </div>
      </div>

      {/* Bulk Update by Category */}
      <div className="bg-[#F7F7F5] border border-[#CFCFC7] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[#111315]">
          <Layers className="w-4 h-4 text-[#0E4B3A]" />
          <span>Bulk Replace Image for an Entire Category</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <select
            value={bulkCategory}
            onChange={(e) => setBulkCategory(e.target.value)}
            aria-label="Bulk target category"
            className="px-3 py-2 bg-white border border-[#CFCFC7] text-xs focus:outline-none focus:border-[#0E4B3A]"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <input
            type="url"
            value={bulkUrl}
            onChange={(e) => setBulkUrl(e.target.value)}
            placeholder="Paste image URL to apply to all items in category..."
            className="flex-1 px-3 py-2 bg-white border border-[#CFCFC7] text-xs font-mono focus:outline-none focus:border-[#0E4B3A]"
          />
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            disabled={bulkSaving || !bulkUrl.trim()}
            onClick={() => handleBulkApply(bulkUrl)}
            className="px-4 py-2 bg-[#111315] hover:bg-[#0E4B3A] text-white text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {bulkSaving ? 'Applying...' : 'Apply URL to Category'}
          </motion.button>
          <label className="px-4 py-2 border border-[#CFCFC7] bg-white hover:border-[#111315] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload for Category</span>
            <input type="file" accept="image/*" onChange={handleBulkFile} className="sr-only" />
          </label>
        </div>
        {bulkMessage && <p className="text-xs text-[#0E4B3A]">{bulkMessage}</p>}
      </div>

      {errorMsg && (
        <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
          {errorMsg}
        </p>
      )}

      {/* Per-Dish Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[680px] overflow-y-auto pr-1">
        {filteredItems.map((item) => {
          const currentDraft = draftUrls[item.id] ?? item.image;
          const isSaving = savingId === item.id;
          const isSaved = savedId === item.id;
          const defaultSpec = getDishVisualSpec(item.id, item.category);
          const hasCustomImage = item.image !== defaultSpec.fallbackImage;

          return (
            <div
              key={item.id}
              className="border border-[#E2E1DC] bg-[#F7F7F5] flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#E2E1DC]">
                  <DishImage
                    src={currentDraft}
                    alt={item.name}
                    itemId={item.id}
                    category={item.category}
                    className="w-full h-full"
                  />
                </div>
                <div className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#6B7075] tabular-nums">
                        #{String(item.itemNumber).padStart(2, '0')} · {item.category}
                      </p>
                      <p className="font-medium text-sm text-[#111315] truncate">{item.name}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums shrink-0 text-[#856414]">
                      ₹{item.price}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={currentDraft.startsWith('data:') ? '' : currentDraft}
                    onChange={(e) =>
                      setDraftUrls((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder={
                      currentDraft.startsWith('data:')
                        ? 'Custom uploaded photo active (paste URL to replace)'
                        : 'Paste image URL...'
                    }
                    aria-label={`Image URL for ${item.name}`}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#CFCFC7] text-xs font-mono focus:outline-none focus:border-[#0E4B3A]"
                  />
                </div>
              </div>

              <div className="px-3.5 pb-3.5 flex items-center gap-1.5">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  disabled={isSaving || !currentDraft.trim()}
                  onClick={() => saveItemImage(item, currentDraft.trim())}
                  className={`flex-1 py-1.5 px-2.5 text-xs font-medium flex items-center justify-center gap-1 transition-colors disabled:opacity-50 ${
                    isSaved
                      ? 'bg-[#0E4B3A] text-white'
                      : 'bg-[#111315] hover:bg-[#0E4B3A] text-white'
                  }`}
                >
                  {isSaved ? <Check className="w-3.5 h-3.5" /> : null}
                  <span>{isSaving ? 'Saving...' : isSaved ? 'Saved' : 'Save URL'}</span>
                </motion.button>

                <label className="py-1.5 px-2.5 border border-[#CFCFC7] bg-white hover:border-[#111315] text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileSelect(item, e)}
                    className="sr-only"
                  />
                </label>

                {hasCustomImage && (
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    type="button"
                    title="Reset to default photo"
                    aria-label={`Reset ${item.name} image to default`}
                    onClick={() => saveItemImage(item, defaultSpec.fallbackImage)}
                    className="p-1.5 border border-[#CFCFC7] bg-white hover:border-[#111315] text-[#4D5156] hover:text-[#111315] transition-colors shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </motion.button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}
