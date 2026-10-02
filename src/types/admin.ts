export type SessionStatus = 'ongoing' | 'completed' | 'paused' | 'extended';
export type PlanType = 'hourly' | 'daily' | 'monthly';
export type PaymentStatus = 'pending' | 'successful' | 'failed';

export interface ActiveSession {
  sessionId: string;
  userId: string;
  customerName: string;
  preferredName?: string;
  phone: string;
  planName: string;
  planType: PlanType;
  checkInTime: string; // ISO string
  expectedCheckoutTime?: string; // Calculated for hourly passes
  unitsTotal: number;
  unitsRemaining: number;
  status: SessionStatus;
  deskNumber?: number;
}

export interface PaymentRecord {
  transactionId: string;
  userId: string;
  customerName: string;
  amountKobo: number;
  paymentMethod: 'bank_transfer' | 'cash' | 'gateway';
  reference: string;
  receiptImageUrl?: string;
  status: PaymentStatus;
  planName: string;
  submittedAt: string;
}

export interface OperationalMetrics {
  currentOccupancyCount: number;
  totalCheckInsToday: number;
  pendingPaymentCount: number;
  popularPlans: { name: string; count: number }[];
  highestPayingCustomers: { name: string; totalSpentKobo: number }[];
}

export interface SessionLog {
  logId: string;
  sessionId: string;
  customerName: string;
  phone: string;
  planName: string;
  checkInTime: string;
  checkOutTime?: string;
  durationMinutes?: number;
  authorizedBy: string;
  status: SessionStatus;
}

export interface CustomerSearchResult {
  userId: string;
  name: string;
  preferredName?: string;
  phone: string;
  email: string;
  activePlan?: string;
  unitsRemaining?: number;
  planType?: PlanType;
  lastCheckIn?: string;
}
