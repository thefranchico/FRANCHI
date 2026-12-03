import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ClinicContact, ProstheticOrder } from '../types/prosthetics';
import {
  formatDateBR,
  getTodayISODate,
  isOverdueDate,
} from '../utils/formatters';
import {
  buildClientTemplateMessage,
  buildWhatsAppUrl,
  parsePastedOrderMessage,
  SAMPLE_CLIENT_MESSAGE,
} from '../utils/messageParser';

interface ProductionViewProps {
  activeOrders: ProstheticOrder[];
  clinics: ClinicContact[];
  templateIntro: string;
  onCreateOrder: (data: {
    clinicName: string;
    clinicPhone?: string;
    patientName: string;
    workType: string;
    shade: string;
    deliveryDate: string;
    deliveryTime: string;
    deliveryAddress: string;
    notes?: string;
    rawMessage?: string;
  }) => void;
  onUpdateOrder: (id: string, patch: Partial<ProstheticOrder>) => void;
  onDeleteOrder: (id: string) => void;
  onStartFinalize: (order: ProstheticOrder) => void;
}

export function ProductionView({
  activeOrders,
  clinics,
  templateIntro,
  onCreateOrder,
  onUpdateOrder,
  onDeleteOrder,
  onStartFinalize,
}: ProductionViewProps) {
  const today = getTodayISODate();
  const clientTemplate = useMemo(
    () => buildClientTemplateMessage(templateIntro),
    [templateIntro]
  );

  // Estado do fluxo Colar & Identificar
  const [rawPaste, setRawPaste] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [patientName, setPatientName] = useState('');
  const [workType, setWorkType] = useState('');
  const [shade, setShade] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(today);
  const [deliveryTime, setDeliveryTime] = useState('17:00');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [detectedCount, setDetectedCount] = useState(0);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [createdBanner, setCreatedBanner] = useState<string>('');
  const [formError, setFormError] = useState('');

  // Busca e filtro da fila ativa
  const [searchQuery, setSearchQuery] = useState('');
  const [queueFilter, setQueueFilter] = useState<'todos' | 'hoje' | 'atrasados'>('todos');
  const [editingOrder, setEditingOrder] = useState<ProstheticOrder | null>(null);

  function applyParsedText(text: string) {
    setRawPaste(text);
    if (!text.trim()) {
      setDetectedCount(0);
      return;
    }
    const parsed = parsePastedOrderMessage(text);
    setDetectedCount(parsed.detectedFieldsCount);
    if (parsed.clinicName) {
      setClinicName(parsed.clinicName);
      const matchedClinic = clinics.find(
        (c) => c.name.trim().toLowerCase() === parsed.clinicName.trim().toLowerCase()
      );
      if (matchedClinic) {
        if (matchedClinic.phone) setClinicPhone(matchedClinic.phone);
        if (!parsed.deliveryAddress && matchedClinic.defaultAddress) {
          setDeliveryAddress(matchedClinic.defaultAddress);
        }
      }
    }
    if (parsed.patientName) setPatientName(parsed.patientName);
    if (parsed.workType) setWorkType(parsed.workType);
    if (parsed.shade) setShade(parsed.shade);
    if (parsed.deliveryDate) setDeliveryDate(parsed.deliveryDate);
    if (parsed.deliveryTime) setDeliveryTime(parsed.deliveryTime);
    if (parsed.deliveryAddress) setDeliveryAddress(parsed.deliveryAddress);
    if (parsed.notes) setNotes(parsed.notes);
  }

  function handleClearIntake() {
    setRawPaste('');
    setClinicName('');
    setClinicPhone('');
    setPatientName('');
    setWorkType('');
    setShade('');
    setDeliveryDate(today);
    setDeliveryTime('17:00');
    setDeliveryAddress('');
    setNotes('');
    setDetectedCount(0);
    setFormError('');
  }

  function handleClinicChange(val: string) {
    setClinicName(val);
    const matched = clinics.find(
      (c) => c.name.trim().toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      if (!clinicPhone && matched.phone) setClinicPhone(matched.phone);
      if (!deliveryAddress && matched.defaultAddress) {
        setDeliveryAddress(matched.defaultAddress);
      }
    }
  }

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clinicName.trim() || !patientName.trim() || !workType.trim()) {
      setFormError('Preencha pelo menos Clínica, Paciente e Trabalho para abrir o serviço.');
      return;
    }
    setFormError('');
    onCreateOrder({
      clinicName,
      clinicPhone,
      patientName,
      workType,
      shade,
      deliveryDate: deliveryDate || today,
      deliveryTime: deliveryTime || '17:00',
      deliveryAddress,
      notes,
      rawMessage: rawPaste,
    });
    setCreatedBanner(`Serviço de ${patientName.trim()} aberto e agendado no calendário.`);
    handleClearIntake();
    setTimeout(() => setCreatedBanner(''), 3500);
  }

  async function handleCopyTemplate() {
    try {
      await navigator.clipboard.writeText(clientTemplate);
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 2000);
    } catch {
      // ignore
    }
  }

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...activeOrders]
      .sort((a, b) => {
        const dtA = `${a.deliveryDate} ${a.deliveryTime}`;
        const dtB = `${b.deliveryDate} ${b.deliveryTime}`;
        return dtA.localeCompare(dtB);
      })
      .filter((order) => {
        if (queueFilter === 'hoje' && order.deliveryDate !== today) return false;
        if (queueFilter === 'atrasados' && !isOverdueDate(order.deliveryDate, today)) return false;
        if (!q) return true;
        return (
          order.code.toLowerCase().includes(q) ||
          order.clinicName.toLowerCase().includes(q) ||
          order.patientName.toLowerCase().includes(q) ||
          order.workType.toLowerCase().includes(q) ||
          order.shade.toLowerCase().includes(q)
        );
      });
  }, [activeOrders, searchQuery, queueFilter, today]);

  const overdueCount = activeOrders.filter((o) => isOverdueDate(o.deliveryDate, today)).length;
  const todayCount = activeOrders.filter((o) => o.deliveryDate === today).length;

  return (
    <div className="space-y-8">
      {/* Seção Superior: Entrada Rápida + Modelo para Cliente */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Colar Mensagem e Abrir Serviço */}
        <section className="xl:col-span-8 bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-neutral-950">
                Colar Mensagem do Cliente e Abrir Serviço
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Cole o texto recebido da clínica; o sistema preenche os campos e agenda no calendário automaticamente.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyParsedText(SAMPLE_CLIENT_MESSAGE)}
                className="px-3 py-1.5 text-xs font-medium text-neutral-900 bg-neutral-100 border border-neutral-200 rounded-lg hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Testar com exemplo
              </button>
              {(rawPaste || clinicName || patientName || workType) && (
                <button
                  type="button"
                  onClick={handleClearIntake}
                  className="px-3 py-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="paste-order-box" className="text-xs font-medium text-neutral-700 flex items-center gap-1.5">
                <ClipboardPaste className="w-3.5 h-3.5 text-neutral-900" />
                <span>Cole aqui a mensagem do pedido</span>
              </label>
              {detectedCount > 0 && (
                <span className="text-xs font-medium text-neutral-900 tabular-nums">
                  {detectedCount} {detectedCount === 1 ? 'campo identificado' : 'campos identificados'}
                </span>
              )}
            </div>
            <textarea
              id="paste-order-box"
              rows={4}
              value={rawPaste}
              onChange={(e) => applyParsedText(e.target.value)}
              placeholder={`Exemplo:\nClínica: Odonto Vida\nPaciente: João Silva\nTrabalho: Coroa E-max dente 11\nCor: A2\nData e horário para entrega: 04/12 às 14:30\nEndereço da entrega: Rua das Flores, 210`}
              className="w-full p-3 text-sm bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-950 placeholder:text-neutral-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-950 focus:border-neutral-950"
            />
          </div>

          {/* Campos identificados (editáveis antes de abrir) */}
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="field-clinic" className="block text-xs font-medium text-neutral-700 mb-1">
                  Nome da Clínica *
                </label>
                <input
                  id="field-clinic"
                  type="text"
                  list="clinics-datalist"
                  value={clinicName}
                  onChange={(e) => handleClinicChange(e.target.value)}
                  placeholder="Ex: Clínica Sorriso"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
                <datalist id="clinics-datalist">
                  {clinics.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="field-patient" className="block text-xs font-medium text-neutral-700 mb-1">
                  Nome do Paciente *
                </label>
                <input
                  id="field-patient"
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: Maria Oliveira"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>

              <div>
                <label htmlFor="field-work" className="block text-xs font-medium text-neutral-700 mb-1">
                  Trabalho *
                </label>
                <input
                  id="field-work"
                  type="text"
                  value={workType}
                  onChange={(e) => setWorkType(e.target.value)}
                  placeholder="Ex: Coroa Zircônia"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>

              <div>
                <label htmlFor="field-shade" className="block text-xs font-medium text-neutral-700 mb-1">
                  Cor
                </label>
                <input
                  id="field-shade"
                  type="text"
                  value={shade}
                  onChange={(e) => setShade(e.target.value)}
                  placeholder="Ex: A2, BL3"
                  className="w-full px-3 py-2 text-sm uppercase border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>

              <div>
                <label htmlFor="field-date" className="block text-xs font-medium text-neutral-700 mb-1">
                  Data para entrega
                </label>
                <input
                  id="field-date"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm tabular-nums border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>

              <div>
                <label htmlFor="field-time" className="block text-xs font-medium text-neutral-700 mb-1">
                  Horário
                </label>
                <input
                  id="field-time"
                  type="time"
                  value={deliveryTime}
                  onChange={(e) => setDeliveryTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm tabular-nums border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="field-address" className="block text-xs font-medium text-neutral-700 mb-1">
                  Endereço da entrega
                </label>
                <input
                  id="field-address"
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Rua, número, sala, bairro"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>

              <div>
                <label htmlFor="field-phone" className="block text-xs font-medium text-neutral-700 mb-1">
                  WhatsApp da Clínica (opcional)
                </label>
                <input
                  id="field-phone"
                  type="tel"
                  value={clinicPhone}
                  onChange={(e) => setClinicPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>
            </div>

            {notes && (
              <div>
                <label htmlFor="field-notes" className="block text-xs font-medium text-neutral-700 mb-1">
                  Observações identificadas
                </label>
                <input
                  id="field-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>
            )}

            {formError && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {formError}
              </p>
            )}

            {createdBanner && (
              <div className="flex items-center gap-2 text-xs font-medium text-neutral-900 bg-neutral-100 border border-neutral-300 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4 text-neutral-950 shrink-0" />
                <span>{createdBanner}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-neutral-500">
                Valores são inseridos somente ao finalizar o serviço.
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Abrir Serviço</span>
              </button>
            </div>
          </form>
        </section>

        {/* Modelo Copia e Cola para Enviar ao Cliente */}
        <section className="xl:col-span-4 bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-bold text-neutral-950">
                Mensagem para o Cliente
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Copie e envie para a clínica preencher antes de mandar o pedido.
              </p>
            </div>

            <pre className="p-3.5 text-xs leading-relaxed text-neutral-800 bg-neutral-50 border border-neutral-200 rounded-lg whitespace-pre-wrap font-sans">
              {clientTemplate}
            </pre>
          </div>

          <div className="flex flex-col sm:flex-row xl:flex-col gap-2.5">
            <button
              type="button"
              onClick={handleCopyTemplate}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedTemplate ? (
                <>
                  <Check className="w-4 h-4 text-white shrink-0" />
                  <span>Modelo Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>Copiar Mensagem Modelo</span>
                </>
              )}
            </button>
            <a
              href={buildWhatsAppUrl(undefined, clientTemplate)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-neutral-800 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>Enviar no WhatsApp</span>
            </a>
          </div>
        </section>
      </div>

      {/* Fila de Produção (Sem valores até finalizar) */}
      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950">
              Serviços em Produção
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
              {activeOrders.length} em aberto · {todayCount} para hoje · {overdueCount} em atraso
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
              <button
                type="button"
                onClick={() => setQueueFilter('todos')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  queueFilter === 'todos'
                    ? 'bg-neutral-950 text-white'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                Todos ({activeOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('hoje')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  queueFilter === 'hoje'
                    ? 'bg-neutral-950 text-white'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                Hoje ({todayCount})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('atrasados')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  queueFilter === 'atrasados'
                    ? 'bg-neutral-950 text-white'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                Atrasados ({overdueCount})
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar clínica, paciente ou cor..."
                className="pl-9 pr-3 py-1.5 text-sm border border-neutral-300 rounded-lg w-60 focus:outline-none focus:ring-2 focus:ring-neutral-950"
              />
            </div>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-neutral-800">
              {activeOrders.length === 0
                ? 'Nenhum serviço em produção no momento.'
                : 'Nenhum serviço encontrado para este filtro.'}
            </p>
            <p className="text-xs text-neutral-500 mt-1">
              Cole a mensagem de um cliente acima para abrir o primeiro pedido rapidamente.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                  <th className="py-3 px-4">OS</th>
                  <th className="py-3 px-4">Clínica e Paciente</th>
                  <th className="py-3 px-4">Trabalho e Cor</th>
                  <th className="py-3 px-4">Entrega</th>
                  <th className="py-3 px-4">Endereço</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-sm">
                {filteredOrders.map((order) => {
                  const overdue = isOverdueDate(order.deliveryDate, today);
                  const isToday = order.deliveryDate === today;
                  return (
                    <tr key={order.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-3.5 px-4 text-xs font-semibold text-neutral-700 whitespace-nowrap tabular-nums">
                        {order.code}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-neutral-950">{order.clinicName}</div>
                        <div className="text-xs text-neutral-500">
                          Paciente: {order.patientName}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-neutral-900">{order.workType}</div>
                        <div className="text-xs text-neutral-500">
                          {order.shade ? `Cor ${order.shade}` : 'Cor não informada'}
                          {order.notes ? ` · ${order.notes}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-xs font-medium tabular-nums text-neutral-900">
                          {formatDateBR(order.deliveryDate)} · {order.deliveryTime}
                        </div>
                        <div
                          className={`text-xs font-medium mt-0.5 ${
                            overdue
                              ? 'text-red-600'
                              : isToday
                              ? 'text-amber-700'
                              : 'text-neutral-500'
                          }`}
                        >
                          {overdue
                            ? 'Prazo atrasado'
                            : isToday
                            ? 'Entrega hoje'
                            : 'Agendado'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-neutral-600 max-w-[240px] truncate" title={order.deliveryAddress}>
                        {order.deliveryAddress || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingOrder(order)}
                            className="p-2 text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
                            title="Editar dados do serviço"
                            aria-label="Editar serviço"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteOrder(order.id)}
                            className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Excluir serviço"
                            aria-label="Excluir serviço"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartFinalize(order)}
                            className="ml-1 px-3.5 py-1.5 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Finalizar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal rápido de edição de pedido em produção */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-neutral-200 rounded-xl w-full max-w-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-base font-bold text-neutral-950">
                Editar {editingOrder.code}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateOrder(editingOrder.id, editingOrder);
                setEditingOrder(null);
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
            >
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Clínica</label>
                <input
                  type="text"
                  required
                  value={editingOrder.clinicName}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, clinicName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Paciente</label>
                <input
                  type="text"
                  required
                  value={editingOrder.patientName}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, patientName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Trabalho</label>
                <input
                  type="text"
                  required
                  value={editingOrder.workType}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, workType: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Cor</label>
                <input
                  type="text"
                  value={editingOrder.shade}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, shade: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3 py-2 text-sm uppercase border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Data</label>
                <input
                  type="date"
                  value={editingOrder.deliveryDate}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, deliveryDate: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm tabular-nums border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Horário</label>
                <input
                  type="time"
                  value={editingOrder.deliveryTime}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, deliveryTime: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm tabular-nums border border-neutral-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 mb-1">Endereço</label>
                <input
                  type="text"
                  value={editingOrder.deliveryAddress}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, deliveryAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 border border-neutral-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
                >
                  Salvar alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
