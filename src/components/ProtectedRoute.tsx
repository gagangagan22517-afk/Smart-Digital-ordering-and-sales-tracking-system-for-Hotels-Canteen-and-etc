import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { StaffRole } from '../types';

export default function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: StaffRole[];
  children: ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F5] text-[#111315]">
        <div className="text-center space-y-2">
          <p className="font-serif text-2xl">Verifying session</p>
          <p className="font-mono text-xs text-[#6B7075] tabular-nums">Checking staff authorization...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/staff/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const fallback: Record<StaffRole, string> = {
      cook: '/kitchen',
      reception: '/reception',
      owner: '/owner',
    };
    return <Navigate to={fallback[user.role] || '/staff/login'} replace />;
  }

  return <>{children}</>;
}
