import { Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import StaffOrderHistorySection from '../components/StaffOrderHistorySection';

export default function StaffOrderHistory() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111315] pb-16">
      <header className="bg-white border-b border-[#E2E1DC] px-6 lg:px-10 py-4 flex items-center justify-between gap-8 sticky top-0 z-20">
        <Link
          to="/staff/history"
          className="font-serif text-xl font-semibold tracking-tight text-[#111315] whitespace-nowrap shrink-0"
        >
          AGM Hotel · Order History
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-[#4D5156]">
          <span className="text-[#0E4B3A] font-semibold whitespace-nowrap shrink-0">Order History</span>
          <Link to="/staff/menu" className="hover:text-[#111315] transition-colors whitespace-nowrap shrink-0">
            Menu &amp; Prices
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

      <main className="max-w-7xl mx-auto p-6 lg:p-10 space-y-6">
        <div className="border-b border-[#E2E1DC] pb-5">
          <p className="text-xs font-semibold text-[#856414] mb-1">
            Signed in as {user?.name} ({user?.role})
          </p>
          <h1 className="font-serif text-3xl lg:text-4xl tracking-tight text-[#111315]">
            Staff &amp; Owner Order Archive
          </h1>
        </div>

        <StaffOrderHistorySection theme="light" id="staff-history-page" />
      </main>
    </div>
  );
}
