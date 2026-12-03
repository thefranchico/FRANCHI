import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { AdminMasterView } from './components/AdminMasterView';
import { ArchivedView } from './components/ArchivedView';
import { CalendarView } from './components/CalendarView';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { ContactsView } from './components/ContactsView';
import { FinalizeModal } from './components/FinalizeModal';
import { LoginView } from './components/LoginView';
import { PaymentSettleModal, SettleTarget } from './components/PaymentSettleModal';
import { ProductionView } from './components/ProductionView';
import { ReportsView } from './components/ReportsView';
import { Sidebar } from './components/Sidebar';
import { SubscribeView } from './components/SubscribeView';
import { useLabStore } from './hooks/useLabStore';
import {
  BootstrapStatus,
  ClientSessionUser,
  PlanOfferConfig,
  SessionUser,
} from './types/auth';
import { ActiveTab, ProstheticOrder } from './types/prosthetics';
import {
  getEffectivePaymentStatus,
  getOrderPaidAmount,
  getOrderRemainingAmount,
} from './utils/formatters';
import { buildClientTemplateMessage } from './utils/messageParser';

const TAB_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  producao: {
    title: 'Entrada e Produção',
    subtitle: 'Envie o modelo ao cliente, cole a resposta recebida e gerencie os trabalhos abertos.',
  },
  calendario: {
    title: 'Calendário de Entregas',
    subtitle: 'Visualize todos os prazos de entrega organizados por data e horário.',
  },
  arquivados: {
    title: 'Serviços Arquivados',
    subtitle: 'Histórico de trabalhos finalizados com valores, pagamentos e avisos de entrega.',
  },
  relatorios: {
    title: 'Relatórios Financeiros e Operacionais',
    subtitle: 'Filtre por qualquer período para conferir valores pagos e o que ficou para outra data.',
  },
  contatos: {
    title: 'Clínicas, Motoboy e Modelo',
    subtitle: 'Cadastre contatos de WhatsApp para agilizar pedidos e avisos automáticos.',
  },
  assinar: {
    title: 'Assinar Plano FRANCHI',
    subtitle: 'Confira tudo o que está incluído na assinatura mensal e solicite a liberação pelo WhatsApp.',
  },
};

const DEFAULT_PLAN_OFFER_UI: PlanOfferConfig = {
  planName: 'Plano Mensal FRANCHI',
  monthlyPrice: 110,
  whatsappNumber: '43988633561',
  includedItems: [
    'Captura automática de pedidos por mensagem copia e cola',
    'Mensagem modelo pronta para enviar às clínicas antes do pedido',
    'Calendário completo de prazos e horários de entrega',
    'Controle financeiro liberado apenas ao finalizar cada serviço',
    'Registro de quanto o cliente pagou e quanto ficou para outra data',
    'Mensagens automáticas no WhatsApp para Clínica e Motoboy com endereço',
    'Relatórios por qualquer período com fechamento por clínica e exportação CSV',
    'Acesso individual liberado pela administração e suporte direto',
  ],
};

interface ClientWorkspaceAppProps {
  token: string;
  user: ClientSessionUser;
  onUpdateUser: (patch: Partial<ClientSessionUser>) => void;
  onOpenChangePassword: () => void;
  onAccessBlocked: (reason: string) => void;
  onLogout: () => void;
}

function ClientWorkspaceApp({
  token,
  user,
  onUpdateUser,
  onOpenChangePassword,
  onAccessBlocked,
  onLogout,
}: ClientWorkspaceAppProps) {
  const {
    workspaceLoaded,
    orders,
    clinics,
    couriers,
    settings,
    flushWorkspace,
    cancelPendingSave,
    createOrder,
    updateOrder,
    finalizeAndArchiveOrder,
    registerOrderPayment,
    registerClinicPayment,
    reopenOrderToProduction,
    deleteOrder,
    markDispatchNotified,
    saveClinic,
    deleteClinic,
    saveCourier,
    deleteCourier,
    updateSettings,
    findClinicPhone,
  } = useLabStore({
    token,
    defaultLabName: user.labName,
    isDemo: Boolean(user.isDemo),
    onAccessBlocked,
  });

  const handleSafeLogout = useCallback(async () => {
    if (user.isDemo) {
      cancelPendingSave();
      try {
        await fetch('/api/lab/reset-demo-session', {
          method: 'POST',
          keepalive: true,
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // fallback handled on next login
      }
    } else {
      await flushWorkspace();
    }
    onLogout();
  }, [user.isDemo, cancelPendingSave, flushWorkspace, token, onLogout]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('producao');
  const [modalState, setModalState] = useState<{
    orderId: string;
    mode: 'finalize' | 'dispatch';
  } | null>(null);
  const [settleTarget, setSettleTarget] = useState<SettleTarget | null>(null);
  const [reportRange, setReportRange] = useState<{ start: string; end: string } | null>(null);
  const [copiedQuickTemplate, setCopiedQuickTemplate] = useState(false);
  const [planOffer, setPlanOffer] = useState<PlanOfferConfig>(DEFAULT_PLAN_OFFER_UI);

  useEffect(() => {
    let cancelled = false;
    async function fetchPlanOffer() {
      try {
        const res = await fetch('/api/plan-offer', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!cancelled && res.ok && data.planOffer) {
          setPlanOffer(data.planOffer);
        }
      } catch {
        // keep default
      }
    }
    fetchPlanOffer();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status === 'em_producao'),
    [orders]
  );

  const archivedOrders = useMemo(
    () => orders.filter((o) => o.status === 'arquivado'),
    [orders]
  );

  const pendingPaymentCount = useMemo(
    () =>
      archivedOrders.filter((o) => getEffectivePaymentStatus(o) !== 'pago').length,
    [archivedOrders]
  );

  const modalOrder = useMemo(
    () => (modalState ? orders.find((o) => o.id === modalState.orderId) || null : null),
    [modalState, orders]
  );

  function handleStartFinalize(order: ProstheticOrder) {
    setModalState({ orderId: order.id, mode: 'finalize' });
  }

  function handleOpenDispatch(order: ProstheticOrder) {
    setModalState({ orderId: order.id, mode: 'dispatch' });
  }

  function handleOpenSettleOrder(order: ProstheticOrder) {
    const totalFinal = typeof order.price === 'number' ? order.price : 0;
    const alreadyPaid = getOrderPaidAmount(order);
    const remainingBalance = getOrderRemainingAmount(order);
    setSettleTarget({
      title: `Acerto ${order.code}`,
      subtitle: `${order.clinicName} · Paciente: ${order.patientName}`,
      totalFinal,
      alreadyPaid,
      remainingBalance,
      currentDueDate: order.dueDate,
      onConfirm: (amountPaidNow, paidDate, nextDueDate) => {
        registerOrderPayment(order.id, amountPaidNow, paidDate, nextDueDate);
      },
    });
  }

  function handleOpenSettleClinic(payload: {
    clinicName: string;
    orderIds: string[];
    totalFinal: number;
    alreadyPaid: number;
    remainingBalance: number;
    earliestDueDate?: string;
  }) {
    setSettleTarget({
      title: `Acerto — ${payload.clinicName}`,
      subtitle: `${payload.orderIds.length} ${
        payload.orderIds.length === 1 ? 'serviço com saldo pendente' : 'serviços com saldo pendente'
      }`,
      totalFinal: payload.totalFinal,
      alreadyPaid: payload.alreadyPaid,
      remainingBalance: payload.remainingBalance,
      currentDueDate: payload.earliestDueDate,
      onConfirm: (amountPaidNow, paidDate, nextDueDate) => {
        registerClinicPayment(payload.orderIds, amountPaidNow, paidDate, nextDueDate);
      },
    });
  }

  function handleOpenReportForRange(start: string, end: string) {
    setReportRange({ start, end });
    setActiveTab('relatorios');
  }

  async function handleCopyQuickTemplate() {
    try {
      await navigator.clipboard.writeText(
        buildClientTemplateMessage(settings.clientTemplateIntro)
      );
      setCopiedQuickTemplate(true);
      setTimeout(() => setCopiedQuickTemplate(false), 2000);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (settings.labName && settings.labName !== user.labName) {
      onUpdateUser({ labName: settings.labName });
    }
  }, [settings.labName, user.labName, onUpdateUser]);

  const headerMeta = TAB_TITLES[activeTab];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-neutral-50 text-neutral-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeCount={activeOrders.length}
        archivedCount={archivedOrders.length}
        pendingPaymentCount={pendingPaymentCount}
        labName={settings.labName}
        userEmail={user.email}
        mustChangePassword={user.mustChangePassword}
        onOpenChangePassword={onOpenChangePassword}
        onLogout={handleSafeLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print bg-white border-b border-neutral-200 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-neutral-500 flex items-center gap-1.5">
              <span>FRANCHI</span>
              <span aria-hidden="true">/</span>
              <span className="text-neutral-800 font-medium">{headerMeta.title}</span>
              {user.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-neutral-600">Modo Demo Interativa</span>
                </>
              )}
            </div>
            <h1 className="text-xl font-bold text-neutral-950 mt-0.5 text-balance">
              {headerMeta.title}
            </h1>
            <p className="text-xs text-neutral-500 mt-0.5">{headerMeta.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeTab !== 'assinar' && (
              <button
                type="button"
                onClick={() => setActiveTab('assinar')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Assinar</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyQuickTemplate}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedQuickTemplate ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>Modelo copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar modelo para cliente</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1400px] w-full mx-auto">
          {!workspaceLoaded ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-sm text-neutral-500">
              Carregando seu laboratório...
            </div>
          ) : (
            <>
              {activeTab === 'producao' && (
                <ProductionView
                  activeOrders={activeOrders}
                  clinics={clinics}
                  templateIntro={settings.clientTemplateIntro}
                  onCreateOrder={createOrder}
                  onUpdateOrder={updateOrder}
                  onDeleteOrder={deleteOrder}
                  onStartFinalize={handleStartFinalize}
                />
              )}

              {activeTab === 'calendario' && (
                <CalendarView
                  orders={orders}
                  onStartFinalize={handleStartFinalize}
                  onOpenDispatch={handleOpenDispatch}
                  onOpenReportForRange={handleOpenReportForRange}
                />
              )}

              {activeTab === 'arquivados' && (
                <ArchivedView
                  archivedOrders={archivedOrders}
                  onSettleOrder={handleOpenSettleOrder}
                  onOpenDispatch={handleOpenDispatch}
                  onReopenOrder={reopenOrderToProduction}
                  onDeleteOrder={deleteOrder}
                />
              )}

              {activeTab === 'relatorios' && (
                <ReportsView
                  orders={orders}
                  initialRange={reportRange}
                  onSettleOrder={handleOpenSettleOrder}
                  onSettleClinic={handleOpenSettleClinic}
                />
              )}

              {activeTab === 'contatos' && (
                <ContactsView
                  clinics={clinics}
                  couriers={couriers}
                  settings={settings}
                  onSaveClinic={saveClinic}
                  onDeleteClinic={deleteClinic}
                  onSaveCourier={saveCourier}
                  onDeleteCourier={deleteCourier}
                  onUpdateSettings={updateSettings}
                />
              )}

              {activeTab === 'assinar' && (
                <SubscribeView
                  planOffer={planOffer}
                  defaultLabName={settings.labName}
                  userEmail={user.email}
                />
              )}
            </>
          )}
        </main>
      </div>

      {modalOrder && modalState && (
        <FinalizeModal
          order={modalOrder}
          mode={modalState.mode}
          clinicPhoneDefault={findClinicPhone(modalOrder.clinicName)}
          couriers={couriers}
          labName={settings.labName}
          onClose={() => setModalState(null)}
          onConfirmFinalize={(orderId, payload) => {
            finalizeAndArchiveOrder(orderId, payload);
          }}
          onMarkDispatched={markDispatchNotified}
        />
      )}

      {settleTarget && (
        <PaymentSettleModal
          target={settleTarget}
          onClose={() => setSettleTarget(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);
  const [blockedBanner, setBlockedBanner] = useState<string>('');
  const [showChangePassword, setShowChangePassword] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status');
      const data = await res.json();
      if (res.ok) {
        setBootstrapStatus(data);
      } else {
        setBootstrapStatus({
          adminConfigured: false,
          envControlled: false,
        });
      }
    } catch {
      setBootstrapStatus({
        adminConfigured: false,
        envControlled: false,
      });
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setSessionUser(null);
    setShowChangePassword(false);
    loadBootstrap();
  }, [loadBootstrap]);

  const handleAccessBlocked = useCallback((reason: string) => {
    setBlockedBanner(reason);
    setAuthToken(null);
    setSessionUser(null);
    setShowChangePassword(false);
  }, []);

  const handleAuthenticated = useCallback((token: string, user: SessionUser) => {
    setBlockedBanner('');
    setAuthToken(token);
    setSessionUser(user);
  }, []);

  const handleUpdateClientUser = useCallback((patch: Partial<ClientSessionUser>) => {
    setSessionUser((prev) =>
      prev && prev.role === 'client' ? { ...prev, ...patch } : prev
    );
  }, []);

  if (!bootstrapStatus) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center text-sm text-neutral-500">
        Carregando FRANCHI...
      </div>
    );
  }

  if (!authToken || !sessionUser) {
    return (
      <div>
        {blockedBanner && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-center text-xs font-medium text-amber-900">
            {blockedBanner}
          </div>
        )}
        <LoginView
          bootstrapStatus={bootstrapStatus}
          onAuthenticated={handleAuthenticated}
        />
      </div>
    );
  }

  return (
    <>
      {sessionUser.role === 'admin' ? (
        <AdminMasterView
          token={authToken}
          user={sessionUser}
          onOpenChangePassword={() => setShowChangePassword(true)}
          onLogout={handleLogout}
        />
      ) : (
        <ClientWorkspaceApp
          key={sessionUser.id}
          token={authToken}
          user={sessionUser}
          onUpdateUser={handleUpdateClientUser}
          onOpenChangePassword={() => setShowChangePassword(true)}
          onAccessBlocked={handleAccessBlocked}
          onLogout={handleLogout}
        />
      )}

      {showChangePassword && (
        <ChangePasswordModal
          token={authToken}
          userEmail={sessionUser.email}
          onClose={() => setShowChangePassword(false)}
          onPasswordChanged={() => {
            if (sessionUser.role === 'client') {
              handleUpdateClientUser({ mustChangePassword: false });
            }
          }}
        />
      )}
    </>
  );
}
