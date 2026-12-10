export type StaffRole = 'cook' | 'reception' | 'owner';
export type VerificationStatus = 'approved' | 'pending' | 'rejected';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  active?: boolean;
  envManaged?: boolean;
  verificationStatus?: VerificationStatus;
  verifiedBy?: string | null;
}

export interface PendingVerificationRequest {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  authMethod: 'google' | 'password';
  createdAt: number;
}

export interface MenuItem {
  id: string;
  itemNumber: number;
  name: string;
  category: string;
  price: number;
  prepMinutes: number;
  description: string;
  tags: string[];
  available: boolean;
  image: string;
}

export interface AddonOption {
  id: string;
  name: string;
  price: number;
}

export interface CartItem extends MenuItem {
  quantity: number;
  notes: string;
  spiceLevel: 'Regular' | 'Less Spicy' | 'Extra Spicy' | 'No Spice';
  addons: AddonOption[];
  customPrice: number;
}

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  notes: string;
}

export type OrderStatus = 'Pending' | 'Preparing' | 'Ready' | 'Served';

export interface OrderRecord {
  id: string;
  tableNumber: number; // 0 = Parcel / Takeaway, 1-12 = Dining Table
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: OrderStatus;
  createdAt: number;
}

export interface OwnerOverview {
  totalOrderValue: number;
  activeOrdersCount: number;
  servedOrdersCount: number;
  totalOrders: number;
  topItems: Array<{ name: string; qty: number; revenue: number }>;
  staff: StaffUser[];
}
