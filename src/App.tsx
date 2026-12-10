import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import CustomerOrder from './pages/CustomerOrder';
import StaffLogin from './pages/StaffLogin';
import KitchenPanel from './pages/KitchenPanel';
import ReceptionPanel from './pages/ReceptionPanel';
import OwnerPanel from './pages/OwnerPanel';
import MenuManager from './pages/MenuManager';
import StaffOrderHistory from './pages/StaffOrderHistory';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsConditions from './pages/TermsConditions';
import RefundCancellation from './pages/RefundCancellation';
import AboutUs from './pages/AboutUs';
import ContactUs from './pages/ContactUs';
import PricingInfo from './pages/PricingInfo';

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <Routes location={location}>
          <Route path="/order" element={<CustomerOrder />} />
          <Route path="/staff/login" element={<StaffLogin />} />

          <Route
            path="/kitchen"
            element={
              <ProtectedRoute allowedRoles={['cook', 'owner']}>
                <KitchenPanel />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reception"
            element={
              <ProtectedRoute allowedRoles={['reception', 'owner']}>
                <ReceptionPanel />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner"
            element={
              <ProtectedRoute allowedRoles={['owner']}>
                <OwnerPanel />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/menu"
            element={
              <ProtectedRoute allowedRoles={['cook', 'reception', 'owner']}>
                <MenuManager />
              </ProtectedRoute>
            }
          />
          <Route
            path="/staff/history"
            element={
              <ProtectedRoute allowedRoles={['cook', 'reception', 'owner']}>
                <StaffOrderHistory />
              </ProtectedRoute>
            }
          />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsConditions />} />
          <Route path="/refunds" element={<RefundCancellation />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/contact" element={<ContactUs />} />
          <Route path="/pricing" element={<PricingInfo />} />
          <Route path="*" element={<Navigate to="/order?table=5" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <AnimatedRoutes />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}
