import { useState } from 'react';
import { X } from 'lucide-react';
import {
  addDaysISO,
  formatCurrencyBRL,
  formatNumberInputBRL,
  getTodayISODate,
  parseBRLInput,
} from '../utils/formatters';

export interface SettleTarget {
  title: string;
  subtitle: string;
  totalFinal: number;
  alreadyPaid: number;
  remainingBalance: number;
  currentDueDate?: string;
  onConfirm: (amountPaidNow: number, paidDate: string, nextDueDate?: string) => void;
}

interface PaymentSettleModalProps {
  target: SettleTarget;
  onClose: () => void;
}

export function PaymentSettleModal({ target, onClose }: PaymentSettleModalProps) {
  const today = getTodayISODate();
  const [paidNowInput, setPaidNowInput] = useState<string>(
    formatNumberInputBRL(target.remainingBalance)
  );
  const [paidDate, setPaidDate] = useState<string>(today);
  const [nextDueDate, setNextDueDate] = useState<string>(
    target.currentDueDate || addDaysISO(today, 15)
  );
  const [error, setError] = useState<string>('');

  const parsedPaidNow = parseBRLInput(paidNowInput);
  const safePaidNow = Number.isNaN(parsedPaidNow)
    ? 0
    : Math.min(target.remainingBalance, Math.max(0, parsedPaidNow));
  const leftForAnotherDate = Math.max(
    0,
    Number((target.remainingBalance - safePaidNow).toFixed(2))
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (Number.isNaN(parsedPaidNow) || parsedPaidNow < 0) {
      setError('Informe um valor válido (ou 0,00 caso não tenha pago nada hoje).');
      return;
    }
    if (parsedPaidNow > target.remainingBalance + 0.01) {
      setError(
        `O valor pago não pode ultrapassar o saldo devendo (${formatCurrencyBRL(
          target.remainingBalance
        )}).`
      );
      return;
    }
    if (leftForAnotherDate > 0.009 && !nextDueDate) {
      setError('Escolha a data para acertar o saldo que ficou pendente.');
      return;
    }

    setError('');
    target.onConfirm(
      safePaidNow,
      paidDate || today,
      leftForAnotherDate > 0.009 ? nextDueDate : undefined
    );
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settle-modal-title"
    >
      <div className="bg-white border border-neutral-200 rounded-xl w-full max-w-lg overflow-hidden my-auto">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-neutral-200">
          <div>
            <p className="text-xs text-neutral-500">{target.subtitle}</p>
            <h2 id="settle-modal-title" className="text-lg font-bold text-neutral-950 mt-0.5">
              {target.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Quadro de valores */}
          <div className="grid grid-cols-3 gap-3 bg-neutral-50 border border-neutral-200 rounded-lg p-4 text-sm">
            <div>
              <span className="text-xs text-neutral-500 block">Valor final</span>
              <span className="font-semibold text-neutral-950 tabular-nums">
                {formatCurrencyBRL(target.totalFinal)}
              </span>
            </div>
            <div>
              <span className="text-xs text-neutral-500 block">Já pago</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {formatCurrencyBRL(target.alreadyPaid)}
              </span>
            </div>
            <div>
              <span className="text-xs text-neutral-500 block">Falta acertar</span>
              <span className="font-semibold text-neutral-950 tabular-nums">
                {formatCurrencyBRL(target.remainingBalance)}
              </span>
            </div>
          </div>

          {/* Quanto o cliente pagou agora */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="settle-paid-now" className="text-sm font-medium text-neutral-900">
                Quanto o cliente pagou agora (R$)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPaidNowInput(formatNumberInputBRL(target.remainingBalance))}
                  className="text-xs font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600 cursor-pointer"
                >
                  Pagar tudo
                </button>
                <span className="text-neutral-300">·</span>
                <button
                  type="button"
                  onClick={() => setPaidNowInput('0,00')}
                  className="text-xs text-neutral-500 hover:text-neutral-900 cursor-pointer"
                >
                  Só remarcar data
                </button>
              </div>
            </div>

            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
                R$
              </span>
              <input
                id="settle-paid-now"
                type="text"
                inputMode="decimal"
                autoFocus
                value={paidNowInput}
                onChange={(e) => setPaidNowInput(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-neutral-300 rounded-lg text-base tabular-nums text-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-950 focus:border-neutral-950"
              />
            </div>
          </div>

          {/* Resumo automático do que ficou para outra data */}
          <div className="border border-neutral-200 rounded-lg p-4 flex items-center justify-between gap-4">
            <div>
              <span className="text-xs text-neutral-500 block">
                Ficou para outra data
              </span>
              <span className="text-lg font-bold text-neutral-950 tabular-nums">
                {formatCurrencyBRL(leftForAnotherDate)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-xs text-neutral-500 block">Situação após salvar</span>
              <span
                className={`text-xs font-semibold ${
                  leftForAnotherDate <= 0.009 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {leftForAnotherDate <= 0.009 ? 'Quitado integralmente' : 'Saldo para acertar'}
              </span>
            </div>
          </div>

          {/* Datas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {safePaidNow > 0 && (
              <div>
                <label htmlFor="settle-paid-date" className="block text-xs font-medium text-neutral-700 mb-1">
                  Data deste pagamento
                </label>
                <input
                  id="settle-paid-date"
                  type="date"
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>
            )}

            {leftForAnotherDate > 0.009 && (
              <div>
                <label htmlFor="settle-due-date" className="block text-xs font-medium text-neutral-700 mb-1">
                  Data para acertar o restante
                </label>
                <input
                  id="settle-due-date"
                  type="date"
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border border-neutral-400 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
            >
              Salvar acerto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
