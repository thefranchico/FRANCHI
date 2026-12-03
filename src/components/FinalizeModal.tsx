import { useEffect, useState } from 'react';
import {
  Bike,
  Building2,
  Check,
  Copy,
  ExternalLink,
  X,
} from 'lucide-react';
import { CourierContact, ProstheticOrder } from '../types/prosthetics';
import {
  addDaysISO,
  formatCurrencyBRL,
  formatDateBR,
  formatNumberInputBRL,
  getOrderPaidAmount,
  getTodayISODate,
  parseBRLInput,
} from '../utils/formatters';
import {
  buildClinicFinishedMessage,
  buildCourierDeliveryMessage,
  buildWhatsAppUrl,
} from '../utils/messageParser';
import { CleanSelect } from './CleanSelect';

interface FinalizeModalProps {
  order: ProstheticOrder;
  mode: 'finalize' | 'dispatch';
  clinicPhoneDefault?: string;
  couriers: CourierContact[];
  labName: string;
  onClose: () => void;
  onConfirmFinalize: (
    orderId: string,
    payload: {
      price: number;
      paidAmount: number;
      paidAt?: string;
      dueDate?: string;
    }
  ) => void;
  onMarkDispatched: (orderId: string, target: 'clinic' | 'courier') => void;
}

export function FinalizeModal({
  order,
  mode,
  clinicPhoneDefault,
  couriers,
  labName,
  onClose,
  onConfirmFinalize,
  onMarkDispatched,
}: FinalizeModalProps) {
  const today = getTodayISODate();
  const [step, setStep] = useState<'pricing' | 'dispatch'>(
    mode === 'dispatch' ? 'dispatch' : 'pricing'
  );

  // Passo 1: Valor Final + quanto pagou / quanto ficou para outra data
  const [priceInput, setPriceInput] = useState<string>(
    typeof order.price === 'number' ? formatNumberInputBRL(order.price) : ''
  );
  const [paymentMode, setPaymentMode] = useState<'integral' | 'parcial_ou_prazo'>(
    order.paymentStatus === 'a_receber' || order.paymentStatus === 'parcial'
      ? 'parcial_ou_prazo'
      : 'integral'
  );
  const [paidNowInput, setPaidNowInput] = useState<string>(
    typeof order.paidAmount === 'number' ? formatNumberInputBRL(order.paidAmount) : '0,00'
  );
  const [paidAt, setPaidAt] = useState<string>(order.paidAt || today);
  const [dueDate, setDueDate] = useState<string>(order.dueDate || addDaysISO(today, 15));
  const [formError, setFormError] = useState<string>('');

  // Passo 2: Mensagens automáticas para Clínica e Motoboy
  const [clinicPhone, setClinicPhone] = useState<string>(
    order.clinicPhone || clinicPhoneDefault || ''
  );
  const defaultCourier = couriers.find((c) => c.isDefault) || couriers[0];
  const [selectedCourierId, setSelectedCourierId] = useState<string>(
    defaultCourier?.id || 'custom'
  );
  const [customCourierPhone, setCustomCourierPhone] = useState<string>(
    defaultCourier?.phone || ''
  );

  const [clinicMessage, setClinicMessage] = useState<string>(() =>
    buildClinicFinishedMessage(order, labName)
  );
  const [courierMessage, setCourierMessage] = useState<string>(() =>
    buildCourierDeliveryMessage(order)
  );
  const [copiedTarget, setCopiedTarget] = useState<'clinic' | 'courier' | null>(null);

  useEffect(() => {
    const selected = couriers.find((c) => c.id === selectedCourierId);
    if (selected) {
      setCustomCourierPhone(selected.phone);
    }
  }, [selectedCourierId, couriers]);

  const numericPrice = parseBRLInput(priceInput);
  const validPrice = !Number.isNaN(numericPrice) && numericPrice >= 0 ? numericPrice : 0;

  const numericPaidPartial = parseBRLInput(paidNowInput);
  const effectivePaidAmount =
    paymentMode === 'integral'
      ? validPrice
      : Number.isNaN(numericPaidPartial)
      ? 0
      : Math.min(validPrice, Math.max(0, numericPaidPartial));

  const remainingForAnotherDate = Math.max(
    0,
    Number((validPrice - effectivePaidAmount).toFixed(2))
  );

  function handleFinalizeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      setFormError('Informe um valor final válido para o serviço (ex: 350,00).');
      return;
    }

    if (paymentMode === 'parcial_ou_prazo') {
      if (Number.isNaN(numericPaidPartial) || numericPaidPartial < 0) {
        setFormError('Informe quanto o cliente pagou (ou 0,00 se ficou tudo para depois).');
        return;
      }
      if (numericPaidPartial > numericPrice + 0.01) {
        setFormError('O valor pago não pode ser maior que o valor final do serviço.');
        return;
      }
      if (remainingForAnotherDate > 0.009 && !dueDate) {
        setFormError('Selecione a data para acertar o valor restante.');
        return;
      }
    }

    setFormError('');
    onConfirmFinalize(order.id, {
      price: validPrice,
      paidAmount: effectivePaidAmount,
      paidAt: effectivePaidAmount > 0 ? paidAt || today : undefined,
      dueDate: remainingForAnotherDate > 0.009 ? dueDate : undefined,
    });
    setStep('dispatch');
  }

  async function handleCopyMessage(target: 'clinic' | 'courier', text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      onMarkDispatched(order.id, target);
      setTimeout(() => setCopiedTarget((curr) => (curr === target ? null : curr)), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  const clinicWaUrl = buildWhatsAppUrl(clinicPhone, clinicMessage);
  const courierWaUrl = buildWhatsAppUrl(customCourierPhone, courierMessage);

  const archivedPaid = typeof order.price === 'number' ? getOrderPaidAmount(order) : effectivePaidAmount;
  const archivedRemaining =
    typeof order.price === 'number'
      ? Math.max(0, Number((order.price - archivedPaid).toFixed(2)))
      : remainingForAnotherDate;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="finalize-modal-title"
    >
      <div className="bg-white border border-neutral-200 rounded-xl w-full max-w-3xl overflow-hidden my-auto">
        {/* Cabeçalho do Modal */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-neutral-200">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <span className="font-semibold text-neutral-900">{order.code}</span>
              <span aria-hidden="true">·</span>
              <span>{order.clinicName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Entrega {formatDateBR(order.deliveryDate)} às {order.deliveryTime}
              </span>
            </div>
            <h2 id="finalize-modal-title" className="text-lg font-bold text-neutral-950 mt-1">
              {step === 'pricing'
                ? 'Finalizar Serviço e Registrar Valor'
                : 'Serviço Arquivado — Enviar Avisos'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'pricing' ? (
          <form onSubmit={handleFinalizeSubmit} className="p-6 space-y-5">
            {/* Resumo técnico do serviço */}
            <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-neutral-500 block">Paciente</span>
                <span className="font-medium text-neutral-950">{order.patientName}</span>
              </div>
              <div>
                <span className="text-xs text-neutral-500 block">Trabalho e Cor</span>
                <span className="font-medium text-neutral-950">
                  {order.workType}
                  {order.shade ? ` · Cor ${order.shade}` : ''}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-neutral-500 block">Endereço cadastrado</span>
                <span className="text-neutral-800">{order.deliveryAddress || 'Não informado'}</span>
              </div>
            </div>

            {/* Valor Final */}
            <div>
              <label htmlFor="order-price" className="block text-sm font-medium text-neutral-900 mb-1.5">
                Valor final do serviço (R$)
              </label>
              <div className="relative max-w-xs">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
                  R$
                </span>
                <input
                  id="order-price"
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  placeholder="0,00"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-neutral-300 rounded-lg text-base tabular-nums text-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-950 focus:border-neutral-950"
                />
              </div>
            </div>

            {/* Pagamento: integral ou parcial / outra data */}
            <div className="space-y-3">
              <span className="block text-sm font-medium text-neutral-900">
                Forma de acerto
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMode('integral')}
                  className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    paymentMode === 'integral'
                      ? 'border-neutral-950 bg-neutral-950 text-white'
                      : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                  }`}
                >
                  <div className="font-medium text-sm">Já pagou tudo</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      paymentMode === 'integral' ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    Valor final quitado integralmente
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMode('parcial_ou_prazo')}
                  className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    paymentMode === 'parcial_ou_prazo'
                      ? 'border-neutral-950 bg-neutral-950 text-white'
                      : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                  }`}
                >
                  <div className="font-medium text-sm">Pagou uma parte ou ficou para outra data</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      paymentMode === 'parcial_ou_prazo' ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    Informe quanto pagou e o restante fica para a data escolhida
                  </div>
                </button>
              </div>

              {paymentMode === 'integral' ? (
                <div className="max-w-xs pt-1">
                  <label htmlFor="paid-date" className="block text-xs font-medium text-neutral-600 mb-1">
                    Data do pagamento
                  </label>
                  <input
                    id="paid-date"
                    type="date"
                    value={paidAt}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>
              ) : (
                <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="paid-now" className="block text-xs font-medium text-neutral-700 mb-1">
                        Quanto o cliente pagou (R$)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-neutral-500">
                          R$
                        </span>
                        <input
                          id="paid-now"
                          type="text"
                          inputMode="decimal"
                          placeholder="0,00"
                          value={paidNowInput}
                          onChange={(e) => setPaidNowInput(e.target.value)}
                          className="w-full pl-10 pr-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm tabular-nums text-neutral-950 focus:outline-none focus:ring-2 focus:ring-neutral-950"
                        />
                      </div>
                      <p className="text-[11px] text-neutral-500 mt-1">
                        Deixe 0,00 se o cliente ainda não pagou nada.
                      </p>
                    </div>

                    <div className="flex flex-col justify-center bg-white border border-neutral-200 rounded-lg px-3.5 py-2.5">
                      <span className="text-xs text-neutral-500">Ficou para outra data</span>
                      <span className="text-lg font-bold text-neutral-950 tabular-nums mt-0.5">
                        {formatCurrencyBRL(remainingForAnotherDate)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {effectivePaidAmount > 0 && (
                      <div>
                        <label htmlFor="partial-paid-date" className="block text-xs font-medium text-neutral-700 mb-1">
                          Data do valor já pago
                        </label>
                        <input
                          id="partial-paid-date"
                          type="date"
                          value={paidAt}
                          onChange={(e) => setPaidAt(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-neutral-950"
                        />
                      </div>
                    )}

                    {remainingForAnotherDate > 0.009 && (
                      <div>
                        <label htmlFor="due-date" className="block text-xs font-medium text-neutral-700 mb-1">
                          Data para acertar o restante
                        </label>
                        <input
                          id="due-date"
                          type="date"
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                          required
                          className="w-full px-3 py-2 bg-white border border-neutral-400 rounded-lg text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-neutral-950"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {formError && (
              <p className="text-sm text-red-600 font-medium" role="alert">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Finalizar e Arquivar
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-5">
            {/* Confirmação do arquivamento */}
            <div className="bg-neutral-100 border border-neutral-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-900">
              <span className="tabular-nums">
                <strong>{order.code}</strong> arquivado · Valor final{' '}
                <strong>{formatCurrencyBRL(order.price ?? validPrice)}</strong>
                {archivedPaid > 0 && archivedRemaining > 0 && (
                  <>
                    {' '}· Pago {formatCurrencyBRL(archivedPaid)} · Restante{' '}
                    {formatCurrencyBRL(archivedRemaining)}
                  </>
                )}
              </span>
              <span className="text-xs font-medium text-neutral-700 tabular-nums">
                {archivedRemaining <= 0.009
                  ? `Pago em ${formatDateBR(order.paidAt || paidAt)}`
                  : `Acerto de ${formatCurrencyBRL(archivedRemaining)} em ${formatDateBR(
                      order.dueDate || dueDate
                    )}`}
              </span>
            </div>

            {/* Duas opções de envio automático */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Opção 1: Mensagem para a Clínica */}
              <div className="border border-neutral-200 rounded-lg p-4 flex flex-col gap-3 bg-white">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-neutral-950">
                    <Building2 className="w-4 h-4 text-neutral-900 shrink-0" />
                    <span>1. Avisar Clínica</span>
                  </div>
                  <span className="text-xs text-neutral-500 truncate max-w-[140px]">
                    {order.clinicName}
                  </span>
                </div>

                <div>
                  <label htmlFor="clinic-wa-phone" className="block text-xs text-neutral-500 mb-1">
                    WhatsApp da clínica (opcional)
                  </label>
                  <input
                    id="clinic-wa-phone"
                    type="tel"
                    placeholder="(11) 99999-9999"
                    value={clinicPhone}
                    onChange={(e) => setClinicPhone(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>

                <textarea
                  rows={6}
                  value={clinicMessage}
                  onChange={(e) => setClinicMessage(e.target.value)}
                  className="w-full p-2.5 text-xs leading-relaxed text-neutral-800 bg-neutral-50 border border-neutral-200 rounded-md focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />

                <div className="flex items-center gap-2 pt-1 mt-auto">
                  <a
                    href={clinicWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onMarkDispatched(order.id, 'clinic')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Enviar WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyMessage('clinic', clinicMessage)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedTarget === 'clinic' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-neutral-950" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Opção 2: Mensagem para o Motoboy */}
              <div className="border border-neutral-200 rounded-lg p-4 flex flex-col gap-3 bg-white">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-neutral-950">
                    <Bike className="w-4 h-4 text-neutral-900 shrink-0" />
                    <span>2. Acionar Motoboy</span>
                  </div>
                  <span className="text-xs text-neutral-500">Entrega no endereço</span>
                </div>

                <div className="space-y-1.5">
                  {couriers.length > 0 && (
                    <CleanSelect
                      value={selectedCourierId}
                      onChange={(val) => setSelectedCourierId(val)}
                      options={[
                        ...couriers.map((c) => ({
                          value: c.id,
                          label: c.name,
                          hint: c.phone || 'Sem telefone',
                        })),
                        { value: 'custom', label: 'Outro número / escolher no WhatsApp' },
                      ]}
                    />
                  )}
                  <input
                    type="tel"
                    placeholder="WhatsApp do motoboy (opcional)"
                    value={customCourierPhone}
                    onChange={(e) => {
                      setSelectedCourierId('custom');
                      setCustomCourierPhone(e.target.value);
                    }}
                    className="w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>

                <textarea
                  rows={6}
                  value={courierMessage}
                  onChange={(e) => setCourierMessage(e.target.value)}
                  className="w-full p-2.5 text-xs leading-relaxed text-neutral-800 bg-neutral-50 border border-neutral-200 rounded-md focus:outline-none focus:ring-2 focus:ring-neutral-950"
                />

                <div className="flex items-center gap-2 pt-1 mt-auto">
                  <a
                    href={courierWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onMarkDispatched(order.id, 'courier')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Enviar WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyMessage('courier', courierMessage)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-700 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedTarget === 'courier' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-neutral-950" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Concluir
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
