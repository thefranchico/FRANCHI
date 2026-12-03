import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
} from 'lucide-react';
import { ProstheticOrder } from '../types/prosthetics';
import {
  addDaysISO,
  exportOrdersToCSV,
  formatCurrencyBRL,
  formatDateBR,
  getEffectivePaymentStatus,
  getOrderPaidAmount,
  getOrderRemainingAmount,
  getTodayISODate,
  isOverdueDate,
} from '../utils/formatters';
import { CleanSelect } from './CleanSelect';

interface ReportsViewProps {
  orders: ProstheticOrder[];
  initialRange?: { start: string; end: string } | null;
  onSettleOrder: (order: ProstheticOrder) => void;
  onSettleClinic: (payload: {
    clinicName: string;
    orderIds: string[];
    totalFinal: number;
    alreadyPaid: number;
    remainingBalance: number;
    earliestDueDate?: string;
  }) => void;
}

export function ReportsView({
  orders,
  initialRange,
  onSettleOrder,
  onSettleClinic,
}: ReportsViewProps) {
  const today = getTodayISODate();
  const [todayY, todayM] = today.split('-').map(Number);
  const currentMonthStart = `${todayY}-${String(todayM).padStart(2, '0')}-01`;
  const currentMonthEndDay = new Date(todayY, todayM, 0).getDate();
  const currentMonthEnd = `${todayY}-${String(todayM).padStart(2, '0')}-${String(
    currentMonthEndDay
  ).padStart(2, '0')}`;

  const [startDate, setStartDate] = useState<string>(
    initialRange?.start || currentMonthStart
  );
  const [endDate, setEndDate] = useState<string>(
    initialRange?.end || currentMonthEnd
  );
  const [activePreset, setActivePreset] = useState<string>('mes');
  const [dateCriterion, setDateCriterion] = useState<'entrega' | 'acerto'>('entrega');
  const [clinicFilter, setClinicFilter] = useState<string>('todas');
  const [paymentFilter, setPaymentFilter] = useState<'todos' | 'pago' | 'a_receber'>('todos');
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    if (initialRange) {
      setStartDate(initialRange.start);
      setEndDate(initialRange.end);
      setActivePreset('custom');
    }
  }, [initialRange]);

  const clinicNames = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      if (o.clinicName.trim()) set.add(o.clinicName.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [orders]);

  function applyPreset(preset: 'hoje' | '7d' | 'mes' | '30d' | 'mes_anterior') {
    setActivePreset(preset);
    if (preset === 'hoje') {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === '7d') {
      setStartDate(addDaysISO(today, -6));
      setEndDate(today);
    } else if (preset === '30d') {
      setStartDate(addDaysISO(today, -29));
      setEndDate(today);
    } else if (preset === 'mes') {
      setStartDate(currentMonthStart);
      setEndDate(currentMonthEnd);
    } else if (preset === 'mes_anterior') {
      const d = new Date(todayY, todayM - 2, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const lastDay = new Date(y, m, 0).getDate();
      setStartDate(`${y}-${String(m).padStart(2, '0')}-01`);
      setEndDate(`${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`);
    }
  }

  const filteredOrders = useMemo(() => {
    return orders
      .filter((order) => {
        if (clinicFilter !== 'todas' && order.clinicName.trim() !== clinicFilter) {
          return false;
        }

        const effStatus = getEffectivePaymentStatus(order);
        const refDate =
          dateCriterion === 'entrega'
            ? order.deliveryDate
            : effStatus === 'pago'
            ? order.paidAt || order.deliveryDate
            : order.dueDate || order.deliveryDate;

        if (startDate && refDate < startDate) return false;
        if (endDate && refDate > endDate) return false;

        if (paymentFilter === 'pago' && effStatus !== 'pago') return false;
        if (paymentFilter === 'a_receber' && effStatus === 'pago') return false;

        return true;
      })
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  }, [orders, clinicFilter, dateCriterion, startDate, endDate, paymentFilter]);

  const metrics = useMemo(() => {
    let totalCount = filteredOrders.length;
    let archivedCount = 0;
    let openCount = 0;
    let totalBilled = 0;
    let totalPaid = 0;
    let totalPending = 0;

    for (const o of filteredOrders) {
      if (o.status === 'arquivado') {
        archivedCount++;
        const val = typeof o.price === 'number' ? o.price : 0;
        const paid = getOrderPaidAmount(o);
        const rem = getOrderRemainingAmount(o);
        totalBilled += val;
        totalPaid += paid;
        totalPending += rem;
      } else {
        openCount++;
      }
    }

    return {
      totalCount,
      archivedCount,
      openCount,
      totalBilled,
      totalPaid,
      totalPending,
    };
  }, [filteredOrders]);

  const clinicBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        clinic: string;
        count: number;
        total: number;
        paid: number;
        pending: number;
        pendingOrderIds: string[];
        earliestDueDate?: string;
      }
    >();

    for (const o of filteredOrders) {
      if (o.status !== 'arquivado') continue;
      const name = o.clinicName;
      const entry = map.get(name) || {
        clinic: name,
        count: 0,
        total: 0,
        paid: 0,
        pending: 0,
        pendingOrderIds: [],
        earliestDueDate: undefined,
      };
      const val = typeof o.price === 'number' ? o.price : 0;
      const paid = getOrderPaidAmount(o);
      const rem = getOrderRemainingAmount(o);

      entry.count += 1;
      entry.total += val;
      entry.paid += paid;
      entry.pending += rem;
      if (rem > 0.009) {
        entry.pendingOrderIds.push(o.id);
        if (o.dueDate && (!entry.earliestDueDate || o.dueDate < entry.earliestDueDate)) {
          entry.earliestDueDate = o.dueDate;
        }
      }
      map.set(name, entry);
    }

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredOrders]);

  async function handleCopyWhatsAppReport() {
    const lines = [
      `*Relatório de Serviços — ${formatDateBR(startDate)} a ${formatDateBR(endDate)}*`,
      clinicFilter !== 'todas' ? `Clínica: ${clinicFilter}` : 'Todas as clínicas',
      '',
      `Serviços finalizados: ${metrics.archivedCount}`,
      `Valor final total: ${formatCurrencyBRL(metrics.totalBilled)}`,
      `Já pago: ${formatCurrencyBRL(metrics.totalPaid)}`,
      `Ficou para outra data: ${formatCurrencyBRL(metrics.totalPending)}`,
      '',
      ...filteredOrders
        .filter((o) => o.status === 'arquivado')
        .map((o) => {
          const paid = getOrderPaidAmount(o);
          const rem = getOrderRemainingAmount(o);
          const payInfo =
            rem <= 0.009
              ? 'Pago integral'
              : paid > 0
              ? `Pago ${formatCurrencyBRL(paid)} · Restante ${formatCurrencyBRL(rem)} p/ ${formatDateBR(
                  o.dueDate
                )}`
              : `Acertar ${formatCurrencyBRL(rem)} em ${formatDateBR(o.dueDate)}`;
          return `• ${formatDateBR(o.deliveryDate)} | ${o.clinicName} | ${o.patientName} (${
            o.workType
          }) — Final: ${formatCurrencyBRL(o.price)} [${payInfo}]`;
        }),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6">
      {/* Barra Clean de Período e Filtros */}
      <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950">
              Relatório por Período
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Escolha o intervalo e clique nos seletores para filtrar por clínica, tipo de data ou situação financeira.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsAppReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer whitespace-nowrap"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-3.5 h-3.5 text-neutral-950" />
                  <span>Resumo Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Resumo WhatsApp</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                exportOrdersToCSV(
                  filteredOrders,
                  `relatorio-protetico-${startDate}-a-${endDate}.csv`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Linha única limpa: atalhos de período + datas */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 rounded-lg">
            {[
              { id: 'hoje', label: 'Hoje' },
              { id: '7d', label: '7 dias' },
              { id: 'mes', label: 'Este mês' },
              { id: '30d', label: '30 dias' },
              { id: 'mes_anterior', label: 'Mês passado' },
            ].map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  applyPreset(preset.id as 'hoje' | '7d' | 'mes' | '30d' | 'mes_anterior')
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activePreset === preset.id
                    ? 'bg-neutral-950 text-white'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <input
              aria-label="Data inicial"
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setActivePreset('custom');
              }}
              className="px-3 py-1.5 text-sm tabular-nums border border-neutral-200 rounded-lg bg-white hover:border-neutral-400 focus:outline-none focus:border-neutral-950"
            />
            <span className="text-xs text-neutral-400">até</span>
            <input
              aria-label="Data final"
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setActivePreset('custom');
              }}
              className="px-3 py-1.5 text-sm tabular-nums border border-neutral-200 rounded-lg bg-white hover:border-neutral-400 focus:outline-none focus:border-neutral-950"
            />
          </div>
        </div>

        {/* Seletores limpos clicáveis (sem select nativo) */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-neutral-100">
          <CleanSelect
            label="Filtrar por"
            value={dateCriterion}
            onChange={(val) => setDateCriterion(val as 'entrega' | 'acerto')}
            options={[
              { value: 'entrega', label: 'Data de entrega' },
              { value: 'acerto', label: 'Data de pagamento / acerto' },
            ]}
          />

          <CleanSelect
            label="Clínica"
            value={clinicFilter}
            onChange={(val) => setClinicFilter(val)}
            options={[
              { value: 'todas', label: 'Todas as clínicas' },
              ...clinicNames.map((name) => ({ value: name, label: name })),
            ]}
          />

          <CleanSelect
            label="Situação"
            value={paymentFilter}
            onChange={(val) => setPaymentFilter(val as 'todos' | 'pago' | 'a_receber')}
            options={[
              { value: 'todos', label: 'Todas' },
              { value: 'pago', label: 'Somente pagos' },
              { value: 'a_receber', label: 'Com valor a receber' },
            ]}
          />
        </div>
      </section>

      {/* Strip de Métricas do Período */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Serviços no período</div>
          <div className="text-2xl font-bold tabular-nums text-neutral-950 mt-1">
            {metrics.totalCount}
          </div>
          <div className="text-xs text-neutral-500 mt-1 tabular-nums">
            {metrics.archivedCount} finalizados · {metrics.openCount} em produção
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-neutral-500">Valor final no período</div>
          <div className="text-2xl font-bold tabular-nums text-neutral-950 mt-1">
            {formatCurrencyBRL(metrics.totalBilled)}
          </div>
          <div className="text-xs text-neutral-500 mt-1">
            Total dos serviços finalizados
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-emerald-700">Já pago pelo cliente</div>
          <div className="text-2xl font-bold tabular-nums text-emerald-700 mt-1">
            {formatCurrencyBRL(metrics.totalPaid)}
          </div>
          <div className="text-xs text-neutral-500 mt-1">
            Valores recebidos até o momento
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="text-xs font-medium text-amber-700">Ficou para outra data</div>
          <div className="text-2xl font-bold tabular-nums text-amber-700 mt-1">
            {formatCurrencyBRL(metrics.totalPending)}
          </div>
          <div className="text-xs text-neutral-500 mt-1">
            Saldo devendo pelas clínicas
          </div>
        </div>
      </section>

      {/* Fechamento por Clínica com acerto de quanto pagou e quanto ficou para outra data */}
      {clinicBreakdown.length > 0 && (
        <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-neutral-950">Fechamento por Clínica</h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Contabilize o valor final de cada clínica, quanto já foi pago e o que ficou para outra data.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                  <th className="py-2.5 px-4">Clínica</th>
                  <th className="py-2.5 px-4 text-right">Finalizados</th>
                  <th className="py-2.5 px-4 text-right">Valor Final</th>
                  <th className="py-2.5 px-4 text-right">Quanto Pagou</th>
                  <th className="py-2.5 px-4 text-right">Para outra data (Devendo)</th>
                  <th className="py-2.5 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-sm">
                {clinicBreakdown.map((row) => (
                  <tr key={row.clinic} className="hover:bg-neutral-50/80">
                    <td className="py-3 px-4 font-medium text-neutral-950">
                      <div>{row.clinic}</div>
                      {row.pending > 0.009 && row.earliestDueDate && (
                        <div className="text-xs text-neutral-500 tabular-nums">
                          Próximo acerto: {formatDateBR(row.earliestDueDate)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-neutral-700">
                      {row.count}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-neutral-950">
                      {formatCurrencyBRL(row.total)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-emerald-700">
                      {formatCurrencyBRL(row.paid)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium text-amber-700">
                      {formatCurrencyBRL(row.pending)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {row.pending > 0.009 ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSettleClinic({
                              clinicName: row.clinic,
                              orderIds: row.pendingOrderIds,
                              totalFinal: row.total,
                              alreadyPaid: row.paid,
                              remainingBalance: row.pending,
                              earliestDueDate: row.earliestDueDate,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Registrar acerto</span>
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-emerald-700">Quitado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Detalhamento de Lançamentos */}
      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-neutral-950 tabular-nums">
            Detalhamento do Período ({formatDateBR(startDate)} a {formatDateBR(endDate)})
          </h3>
          <span className="text-xs text-neutral-500 tabular-nums">
            {filteredOrders.length} registros
          </span>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-neutral-500">
            Nenhum serviço registrado para os filtros e datas selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                  <th className="py-2.5 px-4">Entrega</th>
                  <th className="py-2.5 px-4">OS</th>
                  <th className="py-2.5 px-4">Clínica / Paciente</th>
                  <th className="py-2.5 px-4">Trabalho</th>
                  <th className="py-2.5 px-4 text-right">Valor Final</th>
                  <th className="py-2.5 px-4 text-right">Pago</th>
                  <th className="py-2.5 px-4">Restante / Data</th>
                  <th className="py-2.5 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-sm">
                {filteredOrders.map((order) => {
                  const isArchived = order.status === 'arquivado';
                  const effStatus = getEffectivePaymentStatus(order);
                  const paid = isArchived ? getOrderPaidAmount(order) : 0;
                  const remaining = isArchived ? getOrderRemainingAmount(order) : 0;
                  const overdueDue =
                    isArchived && effStatus !== 'pago' && order.dueDate
                      ? isOverdueDate(order.dueDate, today)
                      : false;

                  return (
                    <tr key={order.id} className="hover:bg-neutral-50/80">
                      <td className="py-3 px-4 text-xs tabular-nums text-neutral-700 whitespace-nowrap">
                        {formatDateBR(order.deliveryDate)} · {order.deliveryTime}
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums font-medium text-neutral-600 whitespace-nowrap">
                        {order.code}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-neutral-950">{order.clinicName}</div>
                        <div className="text-xs text-neutral-500">{order.patientName}</div>
                      </td>
                      <td className="py-3 px-4 text-neutral-700">
                        {order.workType}
                        {order.shade ? ` · ${order.shade}` : ''}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-neutral-950 whitespace-nowrap">
                        {isArchived ? formatCurrencyBRL(order.price) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-700 whitespace-nowrap">
                        {isArchived ? formatCurrencyBRL(paid) : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {!isArchived ? (
                          <span className="text-xs text-neutral-500">Em produção</span>
                        ) : effStatus === 'pago' ? (
                          <span className="text-xs font-medium text-emerald-700 tabular-nums">
                            Quitado em {formatDateBR(order.paidAt)}
                          </span>
                        ) : (
                          <div>
                            <span
                              className={`text-xs font-semibold tabular-nums ${
                                overdueDue ? 'text-red-600' : 'text-amber-700'
                              }`}
                            >
                              {formatCurrencyBRL(remaining)}
                            </span>
                            <div className="text-xs text-neutral-500 tabular-nums">
                              {overdueDue ? 'Vencido em ' : 'Acertar em '}
                              {formatDateBR(order.dueDate)}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isArchived && effStatus !== 'pago' && (
                          <button
                            type="button"
                            onClick={() => onSettleOrder(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-neutral-950 rounded-md hover:bg-neutral-800 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Acertar</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
