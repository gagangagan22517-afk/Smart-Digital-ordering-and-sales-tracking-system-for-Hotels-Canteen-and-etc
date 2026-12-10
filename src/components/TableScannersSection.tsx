import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Copy, Check, ExternalLink, Download, Globe, Info } from 'lucide-react';

const TABLE_NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const SCANNER_BASE_STORAGE_KEY = 'agm_scanner_base_url';

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function getDefaultBaseUrl(origin: string): string {
  if (!origin) return '';
  if (origin.includes('://ais-dev-')) {
    return origin.replace('://ais-dev-', '://ais-pre-');
  }
  return origin;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export default function TableScannersSection({
  theme = 'light',
  id = 'table-scanners',
}: {
  theme?: 'light' | 'dark';
  id?: string;
}) {
  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const sharedOrigin = getDefaultBaseUrl(browserOrigin);
  const isDevPreview = browserOrigin.includes('://ais-dev-');

  const [baseUrl, setBaseUrl] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(SCANNER_BASE_STORAGE_KEY);
      if (saved && /^https?:\/\//i.test(saved)) {
        return normalizeBaseUrl(saved);
      }
    } catch {
      // Ignore storage error
    }
    return normalizeBaseUrl(sharedOrigin);
  });

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const svgRefs = useRef<Record<number, SVGSVGElement | null>>({});

  const isDark = theme === 'dark';
  const effectiveBase = normalizeBaseUrl(baseUrl) || normalizeBaseUrl(sharedOrigin);

  function updateBaseUrl(next: string) {
    setBaseUrl(next);
    const cleaned = normalizeBaseUrl(next);
    try {
      if (cleaned && /^https?:\/\//i.test(cleaned)) {
        localStorage.setItem(SCANNER_BASE_STORAGE_KEY, cleaned);
      } else if (!cleaned) {
        localStorage.removeItem(SCANNER_BASE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage error
    }
  }

  function getLabel(tbl: number) {
    return tbl === 0 ? 'Parcel Counter' : `Table ${tbl}`;
  }

  function getUrl(tbl: number) {
    return `${effectiveBase}/order?table=${tbl}`;
  }

  async function handleCopyOne(tbl: number) {
    const ok = await copyText(getUrl(tbl));
    if (ok) {
      setCopiedKey(`tbl-${tbl}`);
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === `tbl-${tbl}` ? null : cur));
      }, 1800);
    }
  }

  async function handleCopyAll() {
    const allLines = TABLE_NUMBERS.map((tbl) => `${getLabel(tbl)}: ${getUrl(tbl)}`).join('\n');
    const ok = await copyText(allLines);
    if (ok) {
      setCopiedKey('all');
      window.setTimeout(() => {
        setCopiedKey((cur) => (cur === 'all' ? null : cur));
      }, 2200);
    }
  }

  function handleDownloadQr(tbl: number) {
    const svgEl = svgRefs.current[tbl];
    if (!svgEl) return;

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 580;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return;
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = '#E2E1DC';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

      ctx.fillStyle = '#111315';
      ctx.font = '600 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('AGM Hotel', canvas.width / 2, 64);

      ctx.fillStyle = '#856414';
      ctx.font = '600 20px monospace';
      ctx.fillText(getLabel(tbl), canvas.width / 2, 102);

      ctx.drawImage(img, 80, 128, 320, 320);

      ctx.fillStyle = '#4D5156';
      ctx.font = '500 15px sans-serif';
      ctx.fillText('Scan to browse menu & place order', canvas.width / 2, 496);

      ctx.fillStyle = '#6B7075';
      ctx.font = '400 12px monospace';
      ctx.fillText(`/order?table=${tbl}`, canvas.width / 2, 528);

      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = tbl === 0 ? 'agm-hotel-parcel-qr.png' : `agm-hotel-table-${tbl}-qr.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  return (
    <section
      id={id}
      className={`border p-6 sm:p-7 ${
        isDark
          ? 'bg-[#14171C] border-[#262B33] text-[#F5F4F0]'
          : 'bg-white border-[#E2E1DC] text-[#111315]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="font-serif text-2xl flex items-center gap-2">
            <QrCode className={`w-5 h-5 ${isDark ? 'text-[#D8B55B]' : 'text-[#856414]'}`} />
            <span>Table &amp; Parcel QR Scanners (All 12 Tables + Parcel)</span>
          </h2>
          <p className={`text-xs mt-1 ${isDark ? 'text-[#B4B8BF]' : 'text-[#4D5156]'}`}>
            Copy any scanner link, download a printable stand QR, or open the guest menu directly.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyAll}
          className={`px-4 py-2 text-xs font-semibold flex items-center gap-2 transition-colors active:scale-95 whitespace-nowrap shrink-0 border ${
            copiedKey === 'all'
              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
              : isDark
              ? 'border-[#363D49] bg-[#1B1F26] hover:border-[#D8B55B] text-white'
              : 'border-[#111315] bg-[#111315] hover:bg-[#0E4B3A] hover:border-[#0E4B3A] text-white'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {copiedKey === 'all' ? (
              <motion.span
                key="all-done"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>All 13 Links Copied</span>
              </motion.span>
            ) : (
              <motion.span
                key="all-copy"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy All Scanner Links</span>
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* Scanner Target URL Configuration */}
      <div
        className={`mb-6 p-4 border space-y-3 ${
          isDark ? 'bg-[#0D0F12] border-[#262B33]' : 'bg-[#F7F7F5] border-[#CFCFC7]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium">
            <Globe className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#D8B55B]' : 'text-[#856414]'}`} />
            <span>QR Scanner Target Base URL</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isDevPreview && (
              <button
                type="button"
                onClick={() => updateBaseUrl(sharedOrigin)}
                className={`px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                  effectiveBase === normalizeBaseUrl(sharedOrigin)
                    ? isDark
                      ? 'border-[#D8B55B]/60 bg-[#D8B55B]/15 text-[#EAD28B]'
                      : 'border-[#0E4B3A] bg-[#0E4B3A] text-white'
                    : isDark
                    ? 'border-[#262B33] bg-[#14171C] text-[#B4B8BF] hover:text-white'
                    : 'border-[#CFCFC7] bg-white text-[#4D5156] hover:text-[#111315]'
                }`}
              >
                Use Shared App URL
              </button>
            )}
            <button
              type="button"
              onClick={() => updateBaseUrl(browserOrigin)}
              className={`px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                effectiveBase === normalizeBaseUrl(browserOrigin)
                  ? isDark
                    ? 'border-[#D8B55B]/60 bg-[#D8B55B]/15 text-[#EAD28B]'
                    : 'border-[#0E4B3A] bg-[#0E4B3A] text-white'
                  : isDark
                  ? 'border-[#262B33] bg-[#14171C] text-[#B4B8BF] hover:text-white'
                  : 'border-[#CFCFC7] bg-white text-[#4D5156] hover:text-[#111315]'
              }`}
            >
              Use Current Window URL
            </button>
          </div>
        </div>

        <input
          type="url"
          value={baseUrl}
          onChange={(e) => updateBaseUrl(e.target.value)}
          placeholder="https://your-published-app-url.run.app"
          aria-label="QR Scanner Target Base URL"
          className={`w-full px-3 py-2 border font-mono text-xs focus:outline-none ${
            isDark
              ? 'bg-[#14171C] border-[#262B33] text-white focus:border-[#D8B55B]'
              : 'bg-white border-[#CFCFC7] text-[#111315] focus:border-[#0E4B3A]'
          }`}
        />

        {isDevPreview && (
          <p className={`flex items-start gap-2 text-[11px] leading-relaxed ${isDark ? 'text-[#EAD28B]/90' : 'text-[#4D5156]'}`}>
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              Private dev preview URLs (<span className="font-mono">ais-dev-...</span>) require your developer login and show a 404/access error on customer phones. QR codes default to your Shared App URL (<span className="font-mono">ais-pre-...</span>); for unrestricted public phone scanning without login, publish your app and paste the published URL above.
            </span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7 gap-3.5">
        {TABLE_NUMBERS.map((tbl) => {
          const tableUrl = getUrl(tbl);
          const label = getLabel(tbl);
          const isCopied = copiedKey === `tbl-${tbl}`;
          return (
            <div
              key={tbl}
              className={`p-3.5 border flex flex-col justify-between gap-3 transition-transform duration-150 hover:-translate-y-0.5 will-change-transform ${
                isDark
                  ? 'bg-[#0D0F12] border-[#262B33]'
                  : 'bg-[#F7F7F5] border-[#E2E1DC]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs font-semibold truncate">{label}</p>
                <span className={`font-mono text-[11px] tabular-nums ${isDark ? 'text-[#B4B8BF]' : 'text-[#6B7075]'}`}>
                  #{tbl}
                </span>
              </div>

              <div className="bg-white p-2.5 border border-[#E2E1DC] flex justify-center">
                <QRCodeSVG
                  ref={(el) => {
                    svgRefs.current[tbl] = el;
                  }}
                  value={tableUrl}
                  size={88}
                  level="M"
                />
              </div>

              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyOne(tbl)}
                    className={`py-1.5 px-2 border text-[11px] font-medium flex items-center justify-center gap-1 transition-colors active:scale-95 whitespace-nowrap ${
                      isCopied
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                        : isDark
                        ? 'border-[#262B33] bg-[#14171C] hover:border-[#D8B55B] text-[#F5F4F0]'
                        : 'border-[#CFCFC7] bg-white hover:border-[#0E4B3A] text-[#111315]'
                    }`}
                  >
                    {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{isCopied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadQr(tbl)}
                    aria-label={`Download QR for ${label}`}
                    className={`py-1.5 px-2 border text-[11px] font-medium flex items-center justify-center gap-1 transition-colors active:scale-95 whitespace-nowrap ${
                      isDark
                        ? 'border-[#262B33] bg-[#14171C] hover:border-[#D8B55B] text-[#F5F4F0]'
                        : 'border-[#CFCFC7] bg-white hover:border-[#0E4B3A] text-[#111315]'
                    }`}
                  >
                    <Download className="w-3 h-3" />
                    <span>Save</span>
                  </button>
                </div>

                <Link
                  to={`/order?table=${tbl}`}
                  className={`text-[11px] font-medium flex items-center justify-between pt-1 transition-colors ${
                    isDark
                      ? 'text-[#D8B55B] hover:text-white'
                      : 'text-[#0E4B3A] hover:text-[#111315]'
                  }`}
                >
                  <span>Open Menu</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
