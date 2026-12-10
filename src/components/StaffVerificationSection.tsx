import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Check, ShieldCheck, UserCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getMemoryBearerToken } from '../lib/api';
import type { PendingVerificationRequest, StaffRole } from '../types';

interface StaffVerificationSectionProps {
  theme?: 'light' | 'dark';
  id?: string;
  onUpdated?: () => void;
  onCountChange?: (count: number) => void;
}

export default function StaffVerificationSection({
  theme = 'light',
  id = 'staff-verification-queue',
  onUpdated,
  onCountChange,
}: StaffVerificationSectionProps) {
  const { user } = useAuth();
  const [pending, setPending] = useState<PendingVerificationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleOverrides, setRoleOverrides] = useState<Record<string, StaffRole>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isDark = theme === 'dark';

  useEffect(() => {
    let active = true;
    apiFetch<{ pending: PendingVerificationRequest[] }>('/api/staff/verifications')
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.pending) ? res.pending : [];
        setPending(list);
        onCountChange?.(list.length);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    const token = getMemoryBearerToken();
    const socket = io({ withCredentials: true, auth: token ? { token } : undefined });
    socket.on('staff:verification-updated', (updated: PendingVerificationRequest[]) => {
      if (!active || !Array.isArray(updated)) return;
      setPending(updated);
      onCountChange?.(updated.length);
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [onCountChange]);

  async function handleDecision(reqItem: PendingVerificationRequest, decision: 'approve' | 'reject') {
    setBusyId(reqItem.id);
    setStatusMsg('');
    setErrorMsg('');
    const chosenRole = roleOverrides[reqItem.id] || reqItem.role;

    try {
      const res = await apiFetch<{ pending: PendingVerificationRequest[] }>(
        `/api/staff/verifications/${reqItem.id}/decide`,
        {
          method: 'POST',
          body: JSON.stringify({
            decision,
            ...(decision === 'approve' ? { role: chosenRole } : {}),
          }),
        }
      );
      const nextList = Array.isArray(res.pending) ? res.pending : [];
      setPending(nextList);
      onCountChange?.(nextList.length);
      setStatusMsg(
        decision === 'approve'
          ? `Verified ${reqItem.email} as ${chosenRole}. They can now sign in.`
          : `Declined access request for ${reqItem.email}.`
      );
      onUpdated?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process verification.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section
      id={id}
      className={
        isDark
          ? 'bg-[#14171C] border-b border-[#262B33] px-6 lg:px-10 py-6 text-[#F5F4F0]'
          : 'bg-white border border-[#E2E1DC] p-6 sm:p-7 text-[#111315]'
      }
    >
      <div className={isDark ? 'max-w-7xl mx-auto space-y-4' : 'space-y-4'}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-current/10">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl flex items-center gap-2">
              <UserCheck className={isDark ? 'w-5 h-5 text-[#D8B55B]' : 'w-5 h-5 text-[#0E4B3A]'} />
              <span>Pending Staff Verifications ({pending.length})</span>
            </h2>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-[#B4B8BF]' : 'text-[#4D5156]'}`}>
              New emails and Google accounts stay blocked until verified by an existing staff member ({user?.email}).
            </p>
          </div>
          <div className={`flex items-center gap-1.5 text-xs font-medium ${isDark ? 'text-emerald-400' : 'text-[#0E4B3A]'}`}>
            <ShieldCheck className="w-4 h-4" />
            <span>Verified-Only Gate Active</span>
          </div>
        </div>

        {statusMsg && (
          <p
            className={
              isDark
                ? 'text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2'
                : 'text-xs text-[#0E4B3A] bg-[#ECF6F2] border border-[#A7D7C5] px-3.5 py-2'
            }
          >
            {statusMsg}
          </p>
        )}

        {errorMsg && (
          <p
            className={
              isDark
                ? 'text-xs text-red-300 bg-red-950/40 border border-red-500/40 px-3.5 py-2'
                : 'text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2'
            }
          >
            {errorMsg}
          </p>
        )}

        {loading ? (
          <p className={`text-xs py-4 ${isDark ? 'text-[#B4B8BF]' : 'text-[#6B7075]'}`}>
            Checking pending verification requests...
          </p>
        ) : pending.length === 0 ? (
          <p
            className={`text-xs py-6 text-center border border-dashed ${
              isDark ? 'border-[#262B33] text-[#B4B8BF]' : 'border-[#CFCFC7] text-[#6B7075]'
            }`}
          >
            No unverified staff requests waiting right now. All unrecognized logins are automatically blocked.
          </p>
        ) : (
          <div className={isDark ? 'divide-y divide-[#262B33]' : 'divide-y divide-[#EFEFEA]'}>
            {pending.map((item) => {
              const selectedRole = roleOverrides[item.id] || item.role;
              const busy = busyId === item.id;
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold truncate">{item.name}</p>
                    <div
                      className={`flex flex-wrap items-center gap-2 text-xs font-mono ${
                        isDark ? 'text-[#B4B8BF]' : 'text-[#4D5156]'
                      }`}
                    >
                      <span>{item.email}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.authMethod === 'google' ? 'Google Account' : 'Email & Password'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(item.createdAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Assign role for ${item.email}`}
                      value={selectedRole}
                      disabled={busy}
                      onChange={(e) =>
                        setRoleOverrides((prev) => ({
                          ...prev,
                          [item.id]: e.target.value as StaffRole,
                        }))
                      }
                      className={
                        isDark
                          ? 'px-3 py-2 bg-[#0D0F12] border border-[#262B33] text-xs text-white focus:outline-none focus:border-[#D8B55B]'
                          : 'px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-xs text-[#111315] focus:outline-none focus:border-[#0E4B3A]'
                      }
                    >
                      <option value="cook">Cook</option>
                      <option value="reception">Reception</option>
                      {user?.role === 'owner' && <option value="owner">Owner</option>}
                    </select>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision(item, 'approve')}
                      className={
                        isDark
                          ? 'px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0D0F12] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
                          : 'px-3.5 py-2 bg-[#0E4B3A] hover:bg-[#083428] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
                      }
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Verify &amp; Approve</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision(item, 'reject')}
                      className={
                        isDark
                          ? 'px-3 py-2 border border-red-500/40 bg-red-950/30 hover:bg-red-950/60 disabled:opacity-50 text-red-300 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
                          : 'px-3 py-2 border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] disabled:opacity-50 text-[#B91C1C] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
                      }
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
