import { ParsedOrderDraft, ProstheticOrder } from '../types/prosthetics';
import { addDaysISO, formatDateBR, formatShortDateBR, getTodayISODate } from './formatters';

export const DEFAULT_TEMPLATE_INTRO =
  'Olá! Para agilizar o cadastro do seu pedido no laboratório, por favor preencha os dados abaixo e envie por aqui:';

export function buildClientTemplateMessage(intro = DEFAULT_TEMPLATE_INTRO): string {
  return `${intro.trim()}

Clínica: 
Paciente: 
Trabalho: 
Cor: 
Data e horário para entrega: 
Endereço da entrega: `;
}

export const SAMPLE_CLIENT_MESSAGE = `Clínica: Odontologia Sorriso Real
Paciente: Mariana Almeida Costa
Trabalho: Coroa em Zircônia sobre implante (14)
Cor: A2
Data e horário para entrega: ${formatShortDateBR(addDaysISO(getTodayISODate(), 2))} às 14:30
Endereço da entrega: Av. Paulista, 1420 - Sala 804, Bela Vista`;

function normalizeKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[*_~`]/g, '')
    .replace(/^[^a-z0-9]+/i, '')
    .trim();
}

function cleanValue(raw: string): string {
  return raw
    .replace(/^\s*[:\-–—]+\s*/, '')
    .replace(/[*_~`]/g, '')
    .trim();
}

function extractDateAndTime(text: string): { date: string; time: string } {
  const today = getTodayISODate();
  let date = '';
  let time = '';

  const lower = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Time: 14:30, 14h30, 14h, às 9h, 9:00
  const timeMatch = lower.match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b/);
  if (timeMatch) {
    const hh = Number(timeMatch[1]);
    const mm = timeMatch[2] ? Number(timeMatch[2]) : 0;
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }

  // Relative date keywords
  if (/\bhoje\b/.test(lower)) {
    date = today;
  } else if (/\bamanha\b/.test(lower)) {
    date = addDaysISO(today, 1);
  } else if (/\bdepois de amanha\b/.test(lower)) {
    date = addDaysISO(today, 2);
  } else {
    // Explicit DD/MM/YYYY or DD/MM or DD-MM-YYYY
    const dateMatch = lower.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
    if (dateMatch) {
      const day = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      let year = dateMatch[3] ? Number(dateMatch[3]) : new Date().getFullYear();
      if (year < 100) year += 2000;
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
  }

  return { date, time };
}

export function parsePastedOrderMessage(rawText: string): ParsedOrderDraft {
  const draft: ParsedOrderDraft = {
    clinicName: '',
    patientName: '',
    workType: '',
    shade: '',
    deliveryDate: '',
    deliveryTime: '',
    deliveryAddress: '',
    notes: '',
    detectedFieldsCount: 0,
  };

  if (!rawText.trim()) {
    return draft;
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const unmatchedLines: string[] = [];

  for (const line of lines) {
    const cleanedLine = line.replace(/^[*_•\-–—\s]+/, '').trim();
    const sepMatch = cleanedLine.match(/^([^:\-–—]{2,42})\s*[:\-–—]\s*(.+)$/);

    if (sepMatch) {
      const key = normalizeKey(sepMatch[1]);
      const val = cleanValue(sepMatch[2]);
      if (!val) continue;

      if (/clinica|consultorio|dentista|doutor|dr\b|dra\b|cliente/.test(key)) {
        if (!draft.clinicName) draft.clinicName = val;
        continue;
      }
      if (/paciente|nome do paciente/.test(key)) {
        if (!draft.patientName) draft.patientName = val;
        continue;
      }
      if (/trabalho|servico|peca|protese|procedimento|item|descricao/.test(key)) {
        if (!draft.workType) draft.workType = val;
        continue;
      }
      if (/\bcor\b|escala|tonalidade|shade/.test(key)) {
        if (!draft.shade) draft.shade = val.toUpperCase();
        continue;
      }
      if (/data|horario|hora|entrega|prazo|previsto|quando/.test(key) && !/endereco|local/.test(key)) {
        const extracted = extractDateAndTime(val);
        if (extracted.date && !draft.deliveryDate) draft.deliveryDate = extracted.date;
        if (extracted.time && !draft.deliveryTime) draft.deliveryTime = extracted.time;
        if (!extracted.date && !extracted.time) {
          unmatchedLines.push(cleanedLine);
        }
        continue;
      }
      if (/endereco|local|rua|av\b|avenida|destino|entregar em/.test(key)) {
        if (!draft.deliveryAddress) draft.deliveryAddress = val;
        continue;
      }
      if (/obs|observacao|nota|detalhe/.test(key)) {
        draft.notes = draft.notes ? `${draft.notes}; ${val}` : val;
        continue;
      }
    }

    unmatchedLines.push(cleanedLine);
  }

  // Fallback heuristics for unlabeled lines or extra details
  const remainingForNotes: string[] = [];
  for (const line of unmatchedLines) {
    // Skip standard intro greeting if user pasted the entire prompt + reply
    const norm = normalizeKey(line);
    if (
      norm.startsWith('ola!') ||
      norm.includes('para agilizar o cadastro') ||
      norm.includes('preencha os dados abaixo')
    ) {
      continue;
    }

    const dt = extractDateAndTime(line);
    let consumed = false;
    if (dt.date && !draft.deliveryDate) {
      draft.deliveryDate = dt.date;
      consumed = true;
    }
    if (dt.time && !draft.deliveryTime) {
      draft.deliveryTime = dt.time;
      consumed = true;
    }

    const shadeMatch = line.match(/\b(BL[1-4]|OM[1-3]|[ABCD][1-4](?:\.5)?)\b/i);
    if (shadeMatch && !draft.shade && line.length <= 24) {
      draft.shade = shadeMatch[1].toUpperCase();
      consumed = true;
    }

    if (
      !draft.deliveryAddress &&
      /\b(rua|av\.?|avenida|travessa|alameda|praca|rodovia|estrada|sala|conj|cep)\b/i.test(line)
    ) {
      draft.deliveryAddress = line;
      consumed = true;
    }

    if (!consumed) {
      remainingForNotes.push(line);
    }
  }

  // If user pasted raw lines without keys in expected order, assign intelligently
  if (!draft.clinicName && remainingForNotes.length > 0) {
    draft.clinicName = remainingForNotes.shift() || '';
  }
  if (!draft.patientName && remainingForNotes.length > 0) {
    draft.patientName = remainingForNotes.shift() || '';
  }
  if (!draft.workType && remainingForNotes.length > 0) {
    draft.workType = remainingForNotes.shift() || '';
  }

  if (remainingForNotes.length > 0) {
    draft.notes = [draft.notes, ...remainingForNotes].filter(Boolean).join(' | ');
  }

  // Default fallback date/time if not specified so calendar placement always works cleanly
  if (!draft.deliveryDate) {
    draft.deliveryDate = getTodayISODate();
  }
  if (!draft.deliveryTime) {
    draft.deliveryTime = '17:00';
  }

  let count = 0;
  if (draft.clinicName) count++;
  if (draft.patientName) count++;
  if (draft.workType) count++;
  if (draft.shade) count++;
  if (draft.deliveryDate) count++;
  if (draft.deliveryAddress) count++;
  draft.detectedFieldsCount = count;

  return draft;
}

export function buildClinicFinishedMessage(order: ProstheticOrder, labName?: string): string {
  const labPrefix = labName?.trim() ? `*${labName.trim()}* — ` : '';
  const shadeText = order.shade ? ` (Cor ${order.shade})` : '';
  const addressText = order.deliveryAddress
    ? `\nEndereço de entrega: ${order.deliveryAddress}`
    : '';

  return `${labPrefix}Olá, equipe da *${order.clinicName}*!

Informamos que o serviço do(a) paciente *${order.patientName}* já foi *finalizado*:
• Trabalho: ${order.workType}${shadeText}${addressText}

Nosso motoboy já está sendo acionado e em breve chegará ao local para a entrega.`;
}

export function buildCourierDeliveryMessage(order: ProstheticOrder): string {
  const shadeText = order.shade ? ` (Cor ${order.shade})` : '';
  return `Olá! Temos um serviço pronto para entrega:

• Clínica: *${order.clinicName}*
• Paciente: ${order.patientName}
• Trabalho: ${order.workType}${shadeText}
• Previsão: ${formatDateBR(order.deliveryDate)} às ${order.deliveryTime}
• Endereço de entrega: *${order.deliveryAddress || 'Confirmar endereço com a clínica'}*`;
}

export function sanitizePhoneForWhatsApp(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
