import { PaymentStatus, ProstheticOrder } from '../types/prosthetics';

export function formatCurrencyBRL(value?: number): string {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 'R$ 0,00';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function parseBRLInput(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return NaN;
  if (cleaned.includes(',')) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.'));
  }
  return Number(cleaned);
}

export function formatNumberInputBRL(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

export function getOrderPaidAmount(order: ProstheticOrder): number {
  const price = typeof order.price === 'number' ? order.price : 0;
  if (typeof order.paidAmount === 'number' && !Number.isNaN(order.paidAmount)) {
    return Math.min(price, Math.max(0, order.paidAmount));
  }
  if (order.paymentStatus === 'pago') return price;
  return 0;
}

export function getOrderRemainingAmount(order: ProstheticOrder): number {
  const price = typeof order.price === 'number' ? order.price : 0;
  const paid = getOrderPaidAmount(order);
  return Math.max(0, Number((price - paid).toFixed(2)));
}

export function getEffectivePaymentStatus(order: ProstheticOrder): PaymentStatus {
  const remaining = getOrderRemainingAmount(order);
  const paid = getOrderPaidAmount(order);
  if (remaining <= 0.009) return 'pago';
  if (paid > 0.009) return 'parcial';
  return 'a_receber';
}

export function getTodayISODate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatDateBR(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatShortDateBR(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function formatMonthYearBR(year: number, monthIndex: number): string {
  const date = new Date(year, monthIndex, 1);
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function isOverdueDate(isoDate?: string, todayISO = getTodayISODate()): boolean {
  if (!isoDate) return false;
  return isoDate < todayISO;
}

export function exportOrdersToCSV(rows: ProstheticOrder[], filename: string) {
  const headers = [
    'Código',
    'Clínica',
    'Paciente',
    'Trabalho',
    'Cor',
    'Data Entrega',
    'Horário',
    'Endereço',
    'Status',
    'Valor Final (R$)',
    'Valor Pago (R$)',
    'Restante / Outra Data (R$)',
    'Situação Pagamento',
    'Data Pagamento',
    'Data Acerto Combinada',
  ];

  const escapeCell = (val: string | number | undefined) => {
    const str = val === undefined ? '' : String(val);
    const escaped = str.replace(/"/g, '""');
    return `"${escaped}"`;
  };

  const lines = [
    headers.map(escapeCell).join(';'),
    ...rows.map((r) => {
      const isArchived = r.status === 'arquivado';
      const paid = isArchived ? getOrderPaidAmount(r) : undefined;
      const remaining = isArchived ? getOrderRemainingAmount(r) : undefined;
      const status = isArchived ? getEffectivePaymentStatus(r) : undefined;

      return [
        r.code,
        r.clinicName,
        r.patientName,
        r.workType,
        r.shade,
        formatDateBR(r.deliveryDate),
        r.deliveryTime,
        r.deliveryAddress,
        isArchived ? 'Finalizado / Arquivado' : 'Em Produção',
        typeof r.price === 'number' ? r.price.toFixed(2).replace('.', ',') : '',
        typeof paid === 'number' ? paid.toFixed(2).replace('.', ',') : '',
        typeof remaining === 'number' ? remaining.toFixed(2).replace('.', ',') : '',
        status === 'pago'
          ? 'Pago'
          : status === 'parcial'
          ? 'Pago parcialmente'
          : status === 'a_receber'
          ? 'A Receber'
          : 'Não finalizado',
        formatDateBR(r.paidAt),
        formatDateBR(r.dueDate),
      ]
        .map(escapeCell)
        .join(';');
    }),
  ];

  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
