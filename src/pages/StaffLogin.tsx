import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { AuthError, useAuth } from '../context/AuthContext';
import type { StaffRole } from '../types';

const ROLE_ROUTES: Record<StaffRole, string> = {
  cook: '/kitchen',
  reception: '/reception',
  owner: '/owner',
};

export default function StaffLogin() {
  const {
    user,
    needsSetup,
    login,
    loginWithGoogle,
    requestAccessWithGoogle,
    requestAccessWithEmail,
    bootstrap,
  } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'request'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [blockedEmail, setBlockedEmail] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  // Staff verification request state
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqPassword, setReqPassword] = useState('');
  const [reqRole, setReqRole] = useState<'cook' | 'reception'>('cook');
  const [reqSuccess, setReqSuccess] = useState('');

  // First-run owner & optional staff setup state (email+password only, never auto-claims random Google logins)
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [cookEmail, setCookEmail] = useState('');
  const [cookPassword, setCookPassword] = useState('');
  const [receptionEmail, setReceptionEmail] = useState('');
  const [receptionPassword, setReceptionPassword] = useState('');

  useEffect(() => {
    if (user) {
      navigate(ROLE_ROUTES[user.role] || '/', { replace: true });
    }
  }, [user, navigate]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setErrorCode(undefined);
    setBlockedEmail(undefined);
    setSubmitting(true);
    try {
      const signedIn = await login(email, password);
      navigate(ROLE_ROUTES[signedIn.role] || '/', { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setError(err.message);
        setErrorCode(err.code);
        setBlockedEmail(err.email);
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError('');
    setErrorCode(undefined);
    setBlockedEmail(undefined);
    setSubmitting(true);
    try {
      const signedIn = await loginWithGoogle();
      navigate(ROLE_ROUTES[signedIn.role] || '/', { replace: true });
    } catch (err) {
      if (err instanceof AuthError) {
        setError(err.message);
        setErrorCode(err.code);
        setBlockedEmail(err.email);
        if (err.applicantName && !reqName) setReqName(err.applicantName);
        if (err.email && !reqEmail) setReqEmail(err.email);
      } else {
        setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleVerificationRequest() {
    setError('');
    setReqSuccess('');
    setSubmitting(true);
    try {
      const outcome = await requestAccessWithGoogle({
        name: reqName.trim() || undefined,
        role: reqRole,
      });
      setReqSuccess(outcome.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit verification request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailVerificationRequest(e: FormEvent) {
    e.preventDefault();
    setError('');
    setReqSuccess('');
    setSubmitting(true);
    try {
      const outcome = await requestAccessWithEmail({
        name: reqName,
        email: reqEmail,
        password: reqPassword,
        role: reqRole,
      });
      setReqPassword('');
      setReqSuccess(outcome.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit verification request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBootstrap(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await bootstrap({
        ownerName: ownerName || 'AGM Hotel Owner',
        ownerEmail,
        ownerPassword,
        cookEmail: cookEmail.trim() || undefined,
        cookPassword: cookPassword || undefined,
        receptionEmail: receptionEmail.trim() || undefined,
        receptionPassword: receptionPassword || undefined,
      });
      navigate(ROLE_ROUTES[created.role] || '/owner', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Initial setup failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] flex flex-col">
      <header className="border-b border-[#E2E1DC] bg-white px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <Link to="/order" className="font-serif text-xl font-semibold tracking-tight whitespace-nowrap shrink-0">
          AGM Hotel
        </Link>
        <nav className="hidden md:flex items-center gap-6 text-sm text-[#4D5156]">
          <Link to="/order" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Table Ordering
          </Link>
          <span className="text-[#0E4B3A] font-semibold whitespace-nowrap shrink-0">Staff Portal</span>
        </nav>
        <Link
          to="/order"
          className="px-4 py-2 text-xs font-medium border border-[#111315] text-[#111315] hover:bg-[#0E4B3A] hover:border-[#0E4B3A] hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          Guest Menu
        </Link>
      </header>

      <div className="flex-1 grid lg:grid-cols-12 items-stretch">
        <motion.div
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="hidden lg:flex lg:col-span-6 bg-[#0D0F12] text-[#F5F4F0] p-14 flex-col justify-between"
        >
          <div>
            <p className="text-xs font-semibold text-[#D8B55B] tracking-wide mb-4">
              Restricted Staff Operations
            </p>
            <h1 className="font-serif text-5xl leading-[1.06] tracking-tight max-w-lg mb-6">
              Verified staff access only, approved before sign-in.
            </h1>
            <p className="text-[#C2C6CE] text-base leading-relaxed max-w-md">
              Unrecognized emails and unapproved Google accounts cannot open staff operations. New team members submit a verification request and enter only after approval by an existing staff member.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 border-t border-white/15 pt-8 text-xs">
            <div>
              <p className="font-medium text-white mb-1">Kitchen Display</p>
              <p className="text-[#8C939E]">Live tickets, Kannada/English voice alerts, and stock toggles.</p>
            </div>
            <div>
              <p className="font-medium text-white mb-1">Reception Desk</p>
              <p className="text-[#8C939E]">Table &amp; parcel tracking, order slips, and staff verification.</p>
            </div>
            <div>
              <p className="font-medium text-white mb-1">Owner Console</p>
              <p className="text-[#8C939E]">Staff approvals, role controls, revenue, and QR stands.</p>
            </div>
          </div>
        </motion.div>

        <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md bg-white border border-[#E2E1DC] p-8 sm:p-10"
          >
            {needsSetup ? (
              <>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#856414] mb-4">
                  <UserCheck className="w-4 h-4" />
                  <span>First-Run Owner Initialization</span>
                </div>
                <h2 className="font-serif text-3xl mb-2">Initialize Owner Account</h2>
                <p className="text-sm text-[#4D5156] mb-5">
                  Configure the primary Owner email and password (10+ characters) before inviting staff.
                </p>

                <form onSubmit={handleBootstrap} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">Owner Full Name</label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Aarav Mehta"
                      className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">Owner Email</label>
                    <input
                      type="email"
                      required
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder="owner@yourcanteen.com"
                      className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4D5156] mb-1">
                      Owner Password (min 10 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={10}
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      placeholder="Choose a strong password"
                      className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                    />
                  </div>

                  <div className="pt-3 border-t border-[#E2E1DC] space-y-3">
                    <p className="text-xs font-medium text-[#4D5156]">
                      Optional: Pre-authorize Cook &amp; Reception accounts now
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="email"
                        value={cookEmail}
                        onChange={(e) => setCookEmail(e.target.value)}
                        placeholder="Cook email"
                        className="px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-xs focus:outline-none focus:border-[#0E4B3A]"
                      />
                      <input
                        type="password"
                        value={cookPassword}
                        onChange={(e) => setCookPassword(e.target.value)}
                        placeholder="Cook password (10+)"
                        className="px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-xs focus:outline-none focus:border-[#0E4B3A]"
                      />
                      <input
                        type="email"
                        value={receptionEmail}
                        onChange={(e) => setReceptionEmail(e.target.value)}
                        placeholder="Reception email"
                        className="px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-xs focus:outline-none focus:border-[#0E4B3A]"
                      />
                      <input
                        type="password"
                        value={receptionPassword}
                        onChange={(e) => setReceptionPassword(e.target.value)}
                        placeholder="Reception password (10+)"
                        className="px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-xs focus:outline-none focus:border-[#0E4B3A]"
                      />
                    </div>
                  </div>

                  <AnimatePresence>
                    {error && (
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2"
                      >
                        {error}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-5 bg-[#0E4B3A] hover:bg-[#083428] text-white text-sm font-semibold flex items-center justify-between transition-colors active:scale-95 disabled:opacity-50"
                  >
                    <span>{submitting ? 'Securing accounts...' : 'Complete Setup & Enter'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="flex items-center bg-[#EFEFEA] p-1 mb-6 border border-[#E2E1DC]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setReqSuccess('');
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      mode === 'login'
                        ? 'bg-white text-[#111315] shadow-xs'
                        : 'text-[#4D5156] hover:text-[#111315]'
                    }`}
                  >
                    Verified Staff Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('request');
                      setError('');
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      mode === 'request'
                        ? 'bg-white text-[#111315] shadow-xs'
                        : 'text-[#4D5156] hover:text-[#111315]'
                    }`}
                  >
                    Request Staff Access
                  </button>
                </div>

                {mode === 'login' ? (
                  <>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#856414] mb-3">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Strict Verified-Only Access</span>
                    </div>
                    <h2 className="font-serif text-3xl mb-2">Sign in to your panel</h2>
                    <p className="text-sm text-[#4D5156] mb-6">
                      Only emails verified by existing staff can sign in. All other emails and Google accounts are denied until approved.
                    </p>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleGoogleLogin}
                      className="w-full py-2.5 px-4 mb-5 border border-[#CFCFC7] hover:border-[#0E4B3A] bg-[#F7F7F5] text-sm font-medium flex items-center justify-center gap-2.5 transition-colors active:scale-95 disabled:opacity-50"
                    >
                      <span>Sign in with Verified Google Account</span>
                    </button>

                    <div className="relative flex items-center justify-center mb-5">
                      <div className="border-t border-[#E2E1DC] w-full" />
                      <span className="bg-white px-3 text-xs text-[#6B7075] shrink-0">or verified password</span>
                      <div className="border-t border-[#E2E1DC] w-full" />
                    </div>

                    <form onSubmit={handleLogin} className="space-y-4">
                      <div>
                        <label htmlFor="staff-email" className="block text-xs font-medium text-[#4D5156] mb-1.5">
                          Verified Staff Email
                        </label>
                        <input
                          id="staff-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@yourcanteen.com"
                          className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                        />
                      </div>

                      <div>
                        <label htmlFor="staff-password" className="block text-xs font-medium text-[#4D5156] mb-1.5">
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="staff-password"
                            type={showPw ? 'text' : 'password'}
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter password"
                            className="w-full px-3.5 py-2.5 pr-11 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPw(!showPw)}
                            aria-label={showPw ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7075] hover:text-[#111315]"
                          >
                            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <AnimatePresence>
                        {error && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs px-3.5 py-3 space-y-2"
                          >
                            <div className="flex items-start gap-2">
                              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>{error}</span>
                            </div>
                            {errorCode === 'VERIFICATION_REQUIRED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMode('request');
                                  setError('');
                                }}
                                className="inline-flex items-center gap-1.5 font-semibold text-[#0E4B3A] underline underline-offset-2"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>
                                  Request Staff Verification{blockedEmail ? ` for ${blockedEmail}` : ''}
                                </span>
                              </button>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <button
                        disabled={submitting}
                        type="submit"
                        className="w-full py-3 px-5 bg-[#111315] hover:bg-[#0E4B3A] text-white text-sm font-semibold flex items-center justify-between transition-colors active:scale-95 disabled:opacity-50"
                      >
                        <span className="flex items-center gap-2">
                          <Lock className="w-4 h-4 text-white/70" />
                          <span>{submitting ? 'Verifying credentials...' : 'Sign In & Open Panel'}</span>
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0E4B3A] mb-3">
                      <UserPlus className="w-4 h-4" />
                      <span>New Staff Verification Request</span>
                    </div>
                    <h2 className="font-serif text-3xl mb-2">Request team approval</h2>
                    <p className="text-sm text-[#4D5156] mb-5">
                      Submit your details for verification. Your account remains locked until an existing verified staff member approves it.
                    </p>

                    <div className="space-y-3 mb-5 pb-5 border-b border-[#E2E1DC]">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="req-name" className="block text-xs font-medium text-[#4D5156] mb-1">
                            Your Full Name
                          </label>
                          <input
                            id="req-name"
                            type="text"
                            value={reqName}
                            onChange={(e) => setReqName(e.target.value)}
                            placeholder="e.g. Kiran Rao"
                            className="w-full px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                          />
                        </div>
                        <div>
                          <label htmlFor="req-role" className="block text-xs font-medium text-[#4D5156] mb-1">
                            Requested Role
                          </label>
                          <select
                            id="req-role"
                            value={reqRole}
                            onChange={(e) => setReqRole(e.target.value as 'cook' | 'reception')}
                            className="w-full px-3 py-2 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                          >
                            <option value="cook">Cook (Kitchen Pass)</option>
                            <option value="reception">Reception (Order Desk)</option>
                          </select>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleGoogleVerificationRequest}
                        className="w-full py-2.5 px-4 border border-[#CFCFC7] hover:border-[#0E4B3A] bg-[#F7F7F5] text-sm font-medium flex items-center justify-center gap-2 transition-colors active:scale-95 disabled:opacity-50"
                      >
                        <span>Verify Google Email &amp; Request Approval</span>
                      </button>
                    </div>

                    <form onSubmit={handleEmailVerificationRequest} className="space-y-4">
                      <p className="text-xs text-[#6B7075]">Or request access with email and password:</p>
                      <div>
                        <label htmlFor="req-email" className="block text-xs font-medium text-[#4D5156] mb-1">
                          Email Address
                        </label>
                        <input
                          id="req-email"
                          type="email"
                          required
                          value={reqEmail}
                          onChange={(e) => setReqEmail(e.target.value)}
                          placeholder="staff@yourcanteen.com"
                          className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                        />
                      </div>

                      <div>
                        <label htmlFor="req-password" className="block text-xs font-medium text-[#4D5156] mb-1">
                          Choose Password (min 10 chars)
                        </label>
                        <input
                          id="req-password"
                          type="password"
                          required
                          minLength={10}
                          value={reqPassword}
                          onChange={(e) => setReqPassword(e.target.value)}
                          placeholder="Create password"
                          className="w-full px-3.5 py-2.5 bg-[#F7F7F5] border border-[#CFCFC7] text-sm focus:outline-none focus:border-[#0E4B3A]"
                        />
                      </div>

                      <AnimatePresence>
                        {error && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs px-3.5 py-2.5"
                          >
                            {error}
                          </motion.div>
                        )}
                        {reqSuccess && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="bg-[#ECF6F2] border border-[#A7D7C5] text-[#0E4B3A] text-xs px-3.5 py-3 flex items-start gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{reqSuccess}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <button
                        disabled={submitting}
                        type="submit"
                        className="w-full py-3 px-5 bg-[#0E4B3A] hover:bg-[#083428] text-white text-sm font-semibold flex items-center justify-between transition-colors active:scale-95 disabled:opacity-50"
                      >
                        <span>{submitting ? 'Submitting request...' : 'Submit Verification Request'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                )}
              </>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
