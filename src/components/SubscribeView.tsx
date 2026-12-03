import { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  ClipboardCheck,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  Shield,
} from 'lucide-react';
import { PlanOfferConfig } from '../types/auth';
import { formatCurrencyBRL } from '../utils/formatters';
import { buildWhatsAppUrl } from '../utils/messageParser';

interface SubscribeViewProps {
  planOffer: PlanOfferConfig;
  defaultLabName?: string;
  userEmail?: string;
}

function formatWhatsAppDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return raw;
}

const HIGHLIGHTS = [
  {
    icon: ClipboardCheck,
    title: 'Pedido pronto em segundos',
    description:
      'Envie o modelo no WhatsApp, cole a resposta da clínica e o sistema preenche a OS e agenda no calendário.',
  },
  {
    icon: Shield,
    title: 'Valores protegidos na bancada',
    description:
      'Os preços ficam ocultos durante a produção e aparecem somente na hora de finalizar o serviço.',
  },
  {
    icon: CalendarClock,
    title: 'Controle de fiado e parcelas',
    description:
      'Lance quanto o cliente já pagou e acompanhe exatamente quanto ficou para acertar em outra data.',
  },
  {
    icon: Send,
    title: 'Aviso para Clínica e Motoboy',
    description:
      'Ao finalizar, envie em 1 clique a confirmação para a clínica e o endereço de entrega para o motoboy.',
  },
];

export function SubscribeView({
  planOffer,
  defaultLabName,
  userEmail,
}: SubscribeViewProps) {
  const [labNameInput, setLabNameInput] = useState(
    defaultLabName && defaultLabName !== 'FRANCHI Demo' ? defaultLabName : ''
  );
  const [contactNameInput, setContactNameInput] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);

  const formattedPrice = formatCurrencyBRL(planOffer.monthlyPrice);
  const displayPhone = formatWhatsAppDisplay(planOffer.whatsappNumber);

  const subscribeMessage = [
    `Olá! Gostaria de assinar o sistema *FRANCHI* (${planOffer.planName} — ${formattedPrice}/mês).`,
    contactNameInput.trim() ? `Nome: ${contactNameInput.trim()}` : null,
    labNameInput.trim() ? `Laboratório: ${labNameInput.trim()}` : null,
    userEmail && userEmail !== 'demo@franchi.com' ? `E-mail: ${userEmail}` : null,
    '',
    'Pode liberar o meu acesso?',
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappUrl = buildWhatsAppUrl(planOffer.whatsappNumber, subscribeMessage);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(subscribeMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Hero escuro em alto contraste */}
      <section className="bg-neutral-950 text-white rounded-2xl p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="text-xs font-medium tracking-wide uppercase text-neutral-400">
            Assinatura FRANCHI · {planOffer.planName}
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance leading-tight">
            Seu laboratório protético organizado do pedido ao fechamento do mês.
          </h2>

          <p className="text-sm text-neutral-300 leading-relaxed max-w-xl">
            Pare de perder tempo digitando ficha manual ou somando cobrança no caderno. Tenha um fluxo rápido feito para a rotina real de quem trabalha na prótese.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-neutral-800">
            <div>
              <div className="text-xs font-semibold text-white">1. Receba e cole</div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Identificação automática dos dados e prazo
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-white">2. Finalize e entregue</div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Valor na saída + aviso à clínica e motoboy
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-white">3. Feche sem erro</div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Relatório exato do que entrou e do que falta pagar
              </p>
            </div>
          </div>
        </div>

        {/* Cartão de preço em destaque */}
        <div className="lg:col-span-5 bg-white text-neutral-950 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-4">
            <div>
              <div className="text-xs font-medium text-neutral-500">Valor único mensal</div>
              <div className="text-base font-bold text-neutral-950 mt-0.5">
                {planOffer.planName}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-3xl font-bold tabular-nums tracking-tight text-neutral-950">
                {formattedPrice}
              </div>
              <div className="text-xs text-neutral-500">por mês</div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-neutral-700">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-neutral-950 shrink-0" />
              <span>Sem taxa de adesão e sem fidelidade</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-neutral-950 shrink-0" />
              <span>Acesso exclusivo liberado com seu login próprio</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-neutral-950 shrink-0" />
              <span>Suporte direto pelo WhatsApp para começar hoje</span>
            </div>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Assinar agora pelo WhatsApp</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </a>
        </div>
      </section>

      {/* 4 pilares práticos do sistema */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
            >
              <div className="w-9 h-9 rounded-lg bg-neutral-950 text-white flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-neutral-950">{item.title}</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">{item.description}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Lista completa + Formulário de liberação */}
      <section className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Tudo que inclui */}
        <div className="lg:col-span-7 space-y-5">
          <div>
            <h3 className="text-lg font-bold text-neutral-950">
              Tudo o que está incluído na assinatura
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Recursos liberados imediatamente após a confirmação do seu acesso.
            </p>
          </div>

          <ul className="divide-y divide-neutral-100 border-t border-b border-neutral-200">
            {planOffer.includedItems.map((item, idx) => (
              <li
                key={idx}
                className="py-3 flex items-start gap-3 text-sm text-neutral-800"
              >
                <span className="w-5 h-5 rounded-full bg-neutral-950 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Cartão de envio direto ao WhatsApp */}
        <div className="lg:col-span-5 bg-neutral-50 border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-neutral-950">
              Solicitar liberação do meu acesso
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Preencha seu nome e laboratório abaixo (opcional) e envie sua mensagem pronta no WhatsApp.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="sub-name" className="block text-xs font-medium text-neutral-700 mb-1">
                Seu nome
              </label>
              <input
                id="sub-name"
                type="text"
                value={contactNameInput}
                onChange={(e) => setContactNameInput(e.target.value)}
                placeholder="Ex: João Protético"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
              />
            </div>

            <div>
              <label htmlFor="sub-lab" className="block text-xs font-medium text-neutral-700 mb-1">
                Nome do seu laboratório
              </label>
              <input
                id="sub-lab"
                type="text"
                value={labNameInput}
                onChange={(e) => setLabNameInput(e.target.value)}
                placeholder="Ex: Laboratório FRANCHI"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
              />
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-lg p-3 text-xs text-neutral-600 whitespace-pre-line leading-relaxed">
            {subscribeMessage}
          </div>

          <div className="space-y-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>Assinar pelo WhatsApp · {formattedPrice}/mês</span>
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedMsg ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Mensagem copiada</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar mensagem para enviar depois</span>
                </>
              )}
            </button>

            <p className="text-xs text-center text-neutral-500 tabular-nums pt-1">
              WhatsApp oficial FRANCHI: {displayPhone}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
