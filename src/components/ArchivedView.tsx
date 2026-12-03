import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { ProstheticOrder } from '../types/prosthetics';
import {
  formatCurrencyBRL,
  formatDateBR,
  getEffectivePaymentStatus,
  getOrderPaidAmount,
  getOrderRemainingAmount,
  getTodayISODate,
  isOverdueDate,
} from '../utils/formatters';

interface ArchivedViewProps {
  archivedOrders: ProstheticOrder[];
  onSettleOrder: (order: ProstheticOrder) => void;
  onOpenDispatch: (order: ProstheticOrder) => void;
  onReopenOrder: (orderId: string) => void;
  onDeleteOrder: (orderId: string) => void;
}

export function ArchivedView({
  archivedOrders,
  onSettleOrder,
  onOpenDispatch,
  onReopenOrder,
  onDeleteOrder,
}: ArchivedViewProps) {
  const today = getTodayISODate();
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'todos' | 'pago' | 'pendente'>('todos');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...archivedOrders]
      .sort((a, b) => (b.finalizedAt || b.createdAt).localeCompare(a.finalizedAt || a.createdAt))
      .filter((order) => {
        const eff = getEffectivePaymentStatus(order);
        if (paymentFilter === 'pago' && eff !== 'pago') return false;
        if (paymentFilter === 'pendente' && eff === 'pago') return false;
        if (!q) return true;
        return (
          order.code.toLowerCase().includes(q) ||
          order.clinicName.toLowerCase().includes(q) ||
          order.patientName.toLowerCase().includes(q) ||
          order.workType.toLowerCase().includes(q)
        );
      });
  }, [archivedOrders, searchQuery, paymentFilter]);

  const paidCount = archivedOrders.filter((o) => getEffectivePaymentStatus(o) === 'pago').length;
  const pendingCount = archivedOrders.filter((o) => getEffectivePaymentStatus(o) !== 'pago').length;

  return (
    <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-950">
            Serviços Finalizados e Arquivados
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
            {archivedOrders.length} arquivados · {paidCount} pagos · {pendingCount} com saldo a acertar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
            <button
              type="button"
              onClick={() => setPaymentFilter('todos')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                paymentFilter === 'todos' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setPaymentFilter('pago')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                paymentFilter === 'pago' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
              }`}
            >
              Pagos ({paidCount})
            </button>
            <button
              type="button"
              onClick={() => setPaymentFilter('pendente')}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                paymentFilter === 'pendente' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
              }`}
            >
              A Receber ({pendingCount})
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar clínica, paciente ou OS..."
              className="pl-9 pr-3 py-1.5 text-sm border border-neutral-300 rounded-lg w-60 focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-neutral-800">
            Nenhum serviço arquivado encontrado.
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            Quando você finalizar um pedido em produção e informar o valor, ele aparecerá aqui.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                <th className="py-3 px-4">OS</th>
                <th className="py-3 px-4">Clínica e Paciente</th>
                <th className="py-3 px-4">Trabalho e Entrega</th>
                <th className="py-3 px-4 text-right">Valor Final</th>
                <th className="py-3 px-4 text-right">Pago</th>
                <th className="py-3 px-4">Para outra data</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-sm">
              {filtered.map((order) => {
                const effStatus = getEffectivePaymentStatus(order);
                const paid = getOrderPaidAmount(order);
                const remaining = getOrderRemainingAmount(order);
                const overduePayment =
                  effStatus !== 'pago' && order.dueDate
                    ? isOverdueDate(order.dueDate, today)
                    : false;

                return (
                  <tr key={order.id} className="hover:bg-neutral-50/80 transition-colors">
                    <td className="py-3.5 px-4 text-xs font-semibold text-neutral-700 whitespace-nowrap tabular-nums">
                      {order.code}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-neutral-950">{order.clinicName}</div>
                      <div className="text-xs text-neutral-500">Paciente: {order.patientName}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-neutral-900">
                        {order.workType}
                        {order.shade ? ` · Cor ${order.shade}` : ''}
                      </div>
                      <div className="text-xs tabular-nums text-neutral-500">
                        Entrega {formatDateBR(order.deliveryDate)} às {order.deliveryTime}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-neutral-950 whitespace-nowrap">
                      {formatCurrencyBRL(order.price)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-emerald-700 whitespace-nowrap">
                      {formatCurrencyBRL(paid)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {effStatus === 'pago' ? (
                        <div>
                          <span className="text-xs font-semibold text-emerald-700">Quitado</span>
                          <div className="text-xs tabular-nums text-neutral-500">
                            Pago em {formatDateBR(order.paidAt)}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <span
                            className={`text-xs font-semibold tabular-nums ${
                              overduePayment ? 'text-red-600' : 'text-amber-700'
                            }`}
                          >
                            {formatCurrencyBRL(remaining)}
                          </span>
                          <div className="text-xs tabular-nums text-neutral-500">
                            {overduePayment ? 'Vencido em ' : 'Acertar em '}
                            {formatDateBR(order.dueDate)}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {effStatus !== 'pago' && (
                          <button
                            type="button"
                            onClick={() => onSettleOrder(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Acertar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenDispatch(order)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-800 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer whitespace-nowrap"
                          title="Enviar ou reenviar mensagem para Clínica e Motoboy"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Avisos</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onReopenOrder(order.id)}
                          className="p-2 text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 rounded-lg cursor-pointer"
                          title="Reabrir para produção"
                          aria-label="Reabrir para produção"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOrder(order.id)}
                          className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Excluir registro"
                          aria-label="Excluir registro"
                        >
                          <Trash2 className="w-4 h-4" />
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
  );
}
