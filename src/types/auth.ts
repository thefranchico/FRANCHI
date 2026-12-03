export type UserRole = 'admin' | 'client';

export interface AdminSessionUser {
  role: 'admin';
  email: string;
  envControlled?: boolean;
}

export interface ClientSessionUser {
  role: 'client';
  id: string;
  email: string;
  labName: string;
  ownerName: string;
  planName: string;
  dueDay: number;
  isDemo?: boolean;
  mustChangePassword: boolean;
  currentMonth: string;
  paidCurrentMonth: boolean;
}

export type SessionUser = AdminSessionUser | ClientSessionUser;

export interface BootstrapStatus {
  adminConfigured: boolean;
  envControlled: boolean;
}

export interface PlanOfferConfig {
  planName: string;
  monthlyPrice: number;
  whatsappNumber: string;
  includedItems: string[];
}

export interface MonthlyPaymentRecord {
  month: string;
  amount: number;
  paid: boolean;
  paidAt?: string;
  notes?: string;
}

export interface AdminClientRecord {
  id: string;
  labName: string;
  ownerName: string;
  email: string;
  phone: string;
  planName: string;
  monthlyPrice: number;
  dueDay: number;
  isActive: boolean;
  isDemo?: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  currentMonth: string;
  paidCurrentMonth: boolean;
  monthlyPayments: Record<string, MonthlyPaymentRecord>;
}

export interface AdminMonthlyReport {
  month: string;
  summary: {
    totalClients: number;
    activeClients: number;
    paidCount: number;
    unpaidActiveCount: number;
    totalExpected: number;
    totalReceived: number;
    totalPending: number;
  };
  rows: Array<{
    clientId: string;
    labName: string;
    ownerName: string;
    email: string;
    phone: string;
    planName: string;
    dueDay: number;
    isActive: boolean;
    isDemo?: boolean;
    month: string;
    amount: number;
    paid: boolean;
    paidAt: string | null;
    notes: string;
  }>;
}
