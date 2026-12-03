export type OrderStatus = 'em_producao' | 'arquivado';

export type PaymentStatus = 'pago' | 'parcial' | 'a_receber';

export interface ProstheticOrder {
  id: string;
  code: string;
  clinicName: string;
  clinicPhone?: string;
  patientName: string;
  workType: string;
  shade: string;
  deliveryDate: string; // YYYY-MM-DD
  deliveryTime: string; // HH:MM
  deliveryAddress: string;
  notes?: string;
  rawMessage?: string;
  status: OrderStatus;
  createdAt: string; // ISO
  // Campos financeiros revelados e preenchidos apenas na finalização
  price?: number;
  paidAmount?: number; // Quanto o cliente já pagou
  paymentStatus?: PaymentStatus;
  paidAt?: string; // YYYY-MM-DD (data do último pagamento)
  dueDate?: string; // YYYY-MM-DD (data X para acertar o restante)
  finalizedAt?: string; // ISO
  clinicNotifiedAt?: string; // ISO
  courierNotifiedAt?: string; // ISO
}

export interface ParsedOrderDraft {
  clinicName: string;
  patientName: string;
  workType: string;
  shade: string;
  deliveryDate: string;
  deliveryTime: string;
  deliveryAddress: string;
  notes: string;
  detectedFieldsCount: number;
}

export interface ClinicContact {
  id: string;
  name: string;
  phone: string;
  defaultAddress: string;
}

export interface CourierContact {
  id: string;
  name: string;
  phone: string;
  isDefault: boolean;
}

export interface LabSettings {
  labName: string;
  clientTemplateIntro: string;
}

export type ActiveTab =
  | 'producao'
  | 'calendario'
  | 'arquivados'
  | 'relatorios'
  | 'contatos'
  | 'assinar';
