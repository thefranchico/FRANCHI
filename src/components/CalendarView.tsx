import { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Send,
} from 'lucide-react';
import { ProstheticOrder } from '../types/prosthetics';
import {
  formatDateBR,
  formatMonthYearBR,
  getTodayISODate,
} from '../utils/formatters';

interface CalendarViewProps {
  orders: ProstheticOrder[];
  onStartFinalize: (order: ProstheticOrder) => void;
  onOpenDispatch: (order: ProstheticOrder) => void;
  onOpenReportForRange: (startDate: string, endDate: string) => void;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function CalendarView({
  orders,
  onStartFinalize,
  onOpenDispatch,
  onOpenReportForRange,
}: CalendarViewProps) {
  const today = getTodayISODate();
  const [todayYear, todayMonth] = today.split('-').map(Number);

  const [viewYear, setViewYear] = useState<number>(todayYear);
  const [viewMonthIndex, setViewMonthIndex] = useState<number>(todayMonth - 1);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [statusFilter, setStatusFilter] = useState<'todos' | 'em_producao' | 'arquivado'>('todos');

  const ordersByDate = useMemo(() => {
    const map = new Map<string, ProstheticOrder[]>();
    for (const order of orders) {
      if (statusFilter !== 'todos' && order.status !== statusFilter) continue;
      const key = order.deliveryDate;
      const list = map.get(key) || [];
      list.push(order);
      map.set(key, list);
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.deliveryTime.localeCompare(b.deliveryTime));
    }
    return map;
  }, [orders, statusFilter]);

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonthIndex, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonthIndex + 1, 0).getDate();

    const cells: Array<{ iso: string; dayNumber: number; inMonth: boolean }> = [];

    const prevMonthLastDay = new Date(viewYear, viewMonthIndex, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonthIndex - 1, prevMonthLastDay - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      cells.push({ iso, dayNumber: d.getDate(), inMonth: false });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${viewYear}-${String(viewMonthIndex + 1).padStart(2, '0')}-${String(
        day
      ).padStart(2, '0')}`;
      cells.push({ iso, dayNumber: day, inMonth: true });
    }

    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const d = new Date(viewYear, viewMonthIndex + 1, nextDay++);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      cells.push({ iso, dayNumber: d.getDate(), inMonth: false });
    }

    return cells;
  }, [viewYear, viewMonthIndex]);

  function prevMonth() {
    if (viewMonthIndex === 0) {
      setViewYear((y) => y - 1);
      setViewMonthIndex(11);
    } else {
      setViewMonthIndex((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonthIndex === 11) {
      setViewYear((y) => y + 1);
      setViewMonthIndex(0);
    } else {
      setViewMonthIndex((m) => m + 1);
    }
  }

  function jumpToToday() {
    setViewYear(todayYear);
    setViewMonthIndex(todayMonth - 1);
    setSelectedDate(today);
  }

  const monthStartISO = `${viewYear}-${String(viewMonthIndex + 1).padStart(2, '0')}-01`;
  const monthEndDay = new Date(viewYear, viewMonthIndex + 1, 0).getDate();
  const monthEndISO = `${viewYear}-${String(viewMonthIndex + 1).padStart(2, '0')}-${String(
    monthEndDay
  ).padStart(2, '0')}`;

  const selectedDayOrders = ordersByDate.get(selectedDate) || [];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Grade Mensal do Calendário */}
      <section className="xl:col-span-8 bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prevMonth}
              className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base font-bold text-neutral-950 capitalize min-w-[160px] text-center">
              {formatMonthYearBR(viewYear, viewMonthIndex)}
            </h2>
            <button
              type="button"
              onClick={nextMonth}
              className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
              aria-label="Próximo mês"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="ml-1 px-3 py-1.5 text-xs font-medium text-neutral-800 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer whitespace-nowrap"
            >
              Hoje
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
              <button
                type="button"
                onClick={() => setStatusFilter('todos')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'todos' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('em_producao')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'em_producao' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
                }`}
              >
                Em Produção
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('arquivado')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === 'arquivado' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
                }`}
              >
                Finalizados
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenReportForRange(monthStartISO, monthEndISO)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-900 bg-neutral-100 border border-neutral-200 rounded-lg hover:bg-neutral-200 cursor-pointer whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Relatório do mês</span>
            </button>
          </div>
        </div>

        {/* Cabeçalho dos dias da semana */}
        <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2.5 text-center">
              {day}
            </div>
          ))}
        </div>

        {/* Células do Calendário */}
        <div className="grid grid-cols-7 divide-x divide-y divide-neutral-200">
          {calendarDays.map((cell) => {
            const dayOrders = ordersByDate.get(cell.iso) || [];
            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === today;
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDate(cell.iso)}
                className={`min-h-[92px] sm:min-h-[108px] p-2 text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                  cell.inMonth ? 'bg-white' : 'bg-neutral-50/60 text-neutral-400'
                } ${isSelected ? 'ring-2 ring-inset ring-neutral-950 bg-neutral-50' : 'hover:bg-neutral-50'}`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs tabular-nums ${
                      isToday
                        ? 'font-bold text-neutral-950 underline underline-offset-4'
                        : cell.inMonth
                        ? 'font-medium text-neutral-800'
                        : 'text-neutral-400'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  {dayOrders.length > 0 && (
                    <span className="text-[11px] tabular-nums text-neutral-500">
                      {dayOrders.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1 w-full overflow-hidden">
                  {dayOrders.slice(0, 3).map((ord) => (
                    <div
                      key={ord.id}
                      className={`text-[11px] leading-tight truncate px-1.5 py-0.5 rounded border ${
                        ord.status === 'arquivado'
                          ? 'bg-neutral-100 border-neutral-200 text-neutral-600'
                          : 'bg-neutral-950 border-neutral-950 text-white'
                      }`}
                    >
                      <span className="tabular-nums">{ord.deliveryTime}</span> {ord.clinicName}
                    </div>
                  ))}
                  {dayOrders.length > 3 && (
                    <div className="text-[11px] text-neutral-500 font-medium pl-1">
                      +{dayOrders.length - 3} mais
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Painel lateral: Entregas do dia selecionado */}
      <aside className="xl:col-span-4 bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-neutral-950 tabular-nums">
              Agenda de {formatDateBR(selectedDate)}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
              {selectedDayOrders.length}{' '}
              {selectedDayOrders.length === 1 ? 'serviço agendado' : 'serviços agendados'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenReportForRange(selectedDate, selectedDate)}
            className="text-xs font-medium text-neutral-900 hover:underline cursor-pointer whitespace-nowrap"
          >
            Ver no relatório
          </button>
        </div>

        {selectedDayOrders.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-neutral-600">Nenhuma entrega marcada para este dia.</p>
            <p className="text-xs text-neutral-400 mt-1">
              Selecione outro dia no calendário ou abra um novo pedido.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-200">
            {selectedDayOrders.map((order) => (
              <div key={order.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                  <span className="font-semibold text-neutral-900 tabular-nums">
                    {order.deliveryTime} · {order.code}
                  </span>
                  <span
                    className={`font-medium ${
                      order.status === 'arquivado' ? 'text-emerald-700' : 'text-neutral-900'
                    }`}
                  >
                    {order.status === 'arquivado' ? 'Finalizado' : 'Em produção'}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-semibold text-neutral-950">{order.clinicName}</div>
                  <div className="text-xs text-neutral-600">
                    Paciente: {order.patientName} · {order.workType}
                    {order.shade ? ` · Cor ${order.shade}` : ''}
                  </div>
                  {order.deliveryAddress && (
                    <div className="text-xs text-neutral-500 mt-0.5">{order.deliveryAddress}</div>
                  )}
                </div>

                <div className="pt-1 flex items-center gap-2">
                  {order.status === 'em_producao' ? (
                    <button
                      type="button"
                      onClick={() => onStartFinalize(order)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                    >
                      Finalizar Serviço
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenDispatch(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-800 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Avisar Clínica / Motoboy</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
