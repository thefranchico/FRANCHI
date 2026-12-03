import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Edit3,
  KeyRound,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AdminClientRecord,
  AdminMonthlyReport,
  AdminSessionUser,
  PlanOfferConfig,
} from '../types/auth';
import {
  formatCurrencyBRL,
  formatDateBR,
  formatNumberInputBRL,
  parseBRLInput,
} from '../utils/formatters';
import { CleanSelect } from './CleanSelect';

interface AdminMasterViewProps {
  token: string;
  user: AdminSessionUser;
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

function getCurrentMonthISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function AdminMasterView({
  token,
  user,
  onOpenChangePassword,
  onLogout,
}: AdminMasterViewProps) {
  const [section, setSection] = useState<'clientes' | 'relatorio' | 'plano'>('clientes');
  const [clients, setClients] = useState<AdminClientRecord[]>([]);
  const [currentMonth, setCurrentMonth] = useState<string>(getCurrentMonthISO());
  const [reportMonth, setReportMonth] = useState<string>(getCurrentMonthISO());
  const [monthlyReport, setMonthlyReport] = useState<AdminMonthlyReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Configuração da aba Assinar
  const [offerPlanName, setOfferPlanName] = useState('Plano Mensal FRANCHI');
  const [offerPriceInput, setOfferPriceInput] = useState('110,00');
  const [offerWhatsapp, setOfferWhatsapp] = useState('43988633561');
  const [offerItemsText, setOfferItemsText] = useState('');
  const [savingOffer, setSavingOffer] = useState(false);
  const [offerFeedback, setOfferFeedback] = useState('');
  const [demoResetFeedback, setDemoResetFeedback] = useState('');
  const [copiedDemoInvite, setCopiedDemoInvite] = useState(false);
  const [dailyBackups, setDailyBackups] = useState<
    Array<{ date: string; fileName: string; sizeBytes: number; updatedAt: string }>
  >([]);

  // Filtros da lista de clientes
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'ativos' | 'pendentes' | 'bloqueados'>('todos');

  // Modal de Criar / Editar Cliente
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingClient, setEditingClient] = useState<AdminClientRecord | null>(null);

  // Campos do formulário de novo cliente
  const [formLabName, setFormLabName] = useState('');
  const [formOwnerName, setFormOwnerName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPlanName, setFormPlanName] = useState('Plano Mensal FRANCHI');
  const [formPrice, setFormPrice] = useState('110,00');
  const [formDueDay, setFormDueDay] = useState('10');
  const [formPassword, setFormPassword] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formPaidCurrentMonth, setFormPaidCurrentMonth] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Cópia de credenciais / relatório
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const loadClients = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/clients', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erro ao carregar clientes.');
        return;
      }
      setClients(data.clients || []);
      if (data.currentMonth) setCurrentMonth(data.currentMonth);
    } catch {
      setErrorMsg('Erro de conexão ao carregar clientes.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadPlanOffer = useCallback(async () => {
    try {
      const res = await fetch('/api/plan-offer', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.planOffer) {
        const po = data.planOffer as PlanOfferConfig;
        setOfferPlanName(po.planName);
        setOfferPriceInput(formatNumberInputBRL(po.monthlyPrice));
        setOfferWhatsapp(po.whatsappNumber);
        setOfferItemsText((po.includedItems || []).join('\n'));
      }
    } catch {
      // ignore
    }
  }, [token]);

  const loadMonthlyReport = useCallback(
    async (monthKey: string) => {
      try {
        const res = await fetch(`/api/admin/reports/monthly?month=${encodeURIComponent(monthKey)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setMonthlyReport(data);
        }
      } catch {
        // ignore
      }
    },
    [token]
  );

  const loadDailyBackups = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/backups', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.backups)) {
        setDailyBackups(data.backups);
      }
    } catch {
      // ignore
    }
  }, [token]);

  async function handleDownloadBackup(date: string, fileName: string) {
    try {
      const res = await fetch(`/api/admin/backups/${encodeURIComponent(date)}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadClients();
    loadPlanOffer();
  }, [loadClients, loadPlanOffer]);

  useEffect(() => {
    if (section === 'relatorio') {
      loadMonthlyReport(reportMonth);
    }
    if (section === 'plano') {
      loadDailyBackups();
    }
  }, [section, reportMonth, loadMonthlyReport, loadDailyBackups]);

  function openNewClientModal() {
    setEditingClient(null);
    setFormLabName('');
    setFormOwnerName('');
    setFormEmail('');
    setFormPhone('');
    setFormPlanName(offerPlanName || 'Plano Mensal FRANCHI');
    setFormPrice(offerPriceInput || '110,00');
    setFormDueDay('10');
    setFormPassword('');
    setFormIsActive(true);
    setFormPaidCurrentMonth(true);
    setFormError('');
    setShowCreateModal(true);
  }

  function openEditClientModal(client: AdminClientRecord) {
    setEditingClient(client);
    setFormLabName(client.labName);
    setFormOwnerName(client.ownerName);
    setFormEmail(client.email);
    setFormPhone(client.phone);
    setFormPlanName(client.planName);
    setFormPrice(formatNumberInputBRL(client.monthlyPrice));
    setFormDueDay(String(client.dueDay));
    setFormPassword('');
    setFormIsActive(client.isActive);
    setFormError('');
    setShowCreateModal(true);
  }

  async function handleSaveClient(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const priceNum = parseBRLInput(formPrice);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setFormError('Informe um valor mensal válido.');
      return;
    }

    setSaving(true);
    try {
      if (editingClient) {
        const body: Record<string, unknown> = {
          labName: formLabName.trim(),
          ownerName: formOwnerName.trim(),
          phone: formPhone.trim(),
          planName: formPlanName.trim() || 'Plano Mensal FRANCHI',
          monthlyPrice: priceNum,
          dueDay: Number(formDueDay) || 10,
          isActive: formIsActive,
        };
        if (formPassword.trim()) {
          body.newPassword = formPassword;
        }
        const res = await fetch(`/api/admin/clients/${editingClient.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || 'Erro ao atualizar cliente.');
          setSaving(false);
          return;
        }
      } else {
        if (formPassword.length < 6) {
          setFormError('Crie uma senha inicial com pelo menos 6 caracteres.');
          setSaving(false);
          return;
        }
        const res = await fetch('/api/admin/clients', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            labName: formLabName.trim(),
            ownerName: formOwnerName.trim(),
            email: formEmail.trim(),
            phone: formPhone.trim(),
            planName: formPlanName.trim() || 'Plano Mensal FRANCHI',
            monthlyPrice: priceNum,
            dueDay: Number(formDueDay) || 10,
            initialPassword: formPassword,
            isActive: formIsActive,
            paidCurrentMonth: formPaidCurrentMonth,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || 'Erro ao cadastrar cliente.');
          setSaving(false);
          return;
        }
      }

      setShowCreateModal(false);
      await loadClients();
      if (section === 'relatorio') {
        await loadMonthlyReport(reportMonth);
      }
    } catch {
      setFormError('Erro de conexão com o servidor.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePlanOffer(e: React.FormEvent) {
    e.preventDefault();
    setOfferFeedback('');
    const priceNum = parseBRLInput(offerPriceInput);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setOfferFeedback('Informe um valor mensal válido.');
      return;
    }

    setSavingOffer(true);
    try {
      const items = offerItemsText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/plan-offer', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planName: offerPlanName.trim(),
          monthlyPrice: priceNum,
          whatsappNumber: offerWhatsapp.trim(),
          includedItems: items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOfferFeedback(data.error || 'Não foi possível salvar.');
      } else {
        setOfferFeedback('Aba Assinar atualizada com sucesso.');
        setTimeout(() => setOfferFeedback(''), 3000);
      }
    } catch {
      setOfferFeedback('Erro de conexão ao salvar.');
    } finally {
      setSavingOffer(false);
    }
  }

  async function handleResetDemo() {
    setDemoResetFeedback('');
    try {
      const res = await fetch('/api/admin/reset-demo', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await loadClients();
        setDemoResetFeedback('Conta Demo limpa e restaurada para testar com "Testar com exemplo".');
        setTimeout(() => setDemoResetFeedback(''), 3500);
      }
    } catch {
      // ignore
    }
  }

  async function handleCopyDemoInvite() {
    const demoClient = clients.find((c) => c.isDemo);
    const demoEmail = demoClient?.email || 'demo@franchi.com';
    const message = `Olá! Segue o seu acesso de demonstração ao sistema FRANCHI:\n\nLink: ${window.location.origin}\nE-mail: ${demoEmail}\nSenha: demo123\n\nQualquer dúvida ou para assinar seu acesso definitivo, só me chamar por aqui.`;
    try {
      await navigator.clipboard.writeText(message);
      setCopiedDemoInvite(true);
      setTimeout(() => setCopiedDemoInvite(false), 2500);
    } catch {
      // ignore
    }
  }

  async function handleToggleActive(client: AdminClientRecord) {
    try {
      const res = await fetch(`/api/admin/clients/${client.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !client.isActive }),
      });
      if (res.ok) {
        await loadClients();
        if (section === 'relatorio') await loadMonthlyReport(reportMonth);
      }
    } catch {
      // ignore
    }
  }

  async function handleToggleMonthPayment(
    clientId: string,
    month: string,
    nextPaid: boolean,
    amount?: number
  ) {
    try {
      const res = await fetch(`/api/admin/clients/${clientId}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          month,
          paid: nextPaid,
          amount,
        }),
      });
      if (res.ok) {
        await loadClients();
        if (section === 'relatorio') await loadMonthlyReport(reportMonth);
      }
    } catch {
      // ignore
    }
  }

  async function handleDeleteClient(clientId: string) {
    try {
      const res = await fetch(`/api/admin/clients/${clientId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await loadClients();
        if (section === 'relatorio') await loadMonthlyReport(reportMonth);
      }
    } catch {
      // ignore
    }
  }

  async function handleCopyClientCredentials(client: AdminClientRecord) {
    const text = `Acesso FRANCHI liberado!\n\nLink: ${window.location.origin}\nE-mail: ${client.email}\nSenha inicial: (informada pela ADM — você pode alterar depois de entrar)\nPlano: ${client.planName} (${formatCurrencyBRL(client.monthlyPrice)}/mês)`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(client.id);
      setTimeout(() => setCopiedId((curr) => (curr === client.id ? null : curr)), 2000);
    } catch {
      // ignore
    }
  }

  function exportMonthlyReportCSV() {
    if (!monthlyReport) return;
    const headers = [
      'Mês',
      'Laboratório',
      'Responsável',
      'E-mail',
      'WhatsApp',
      'Plano',
      'Dia Vencimento',
      'Status do Plano',
      'Valor Mensal (R$)',
      'Pagamento do Mês',
      'Data Pagamento',
    ];
    const escapeCell = (val: string | number | null | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const lines = [
      headers.map(escapeCell).join(';'),
      ...monthlyReport.rows.map((r) =>
        [
          r.month,
          r.labName,
          r.ownerName,
          r.email,
          r.phone,
          r.planName,
          r.dueDay,
          r.isActive ? 'Ativo' : 'Suspenso',
          r.amount.toFixed(2).replace('.', ','),
          r.paid ? 'Pago' : 'Pendente',
          r.paidAt ? formatDateBR(r.paidAt) : '',
        ]
          .map(escapeCell)
          .join(';')
      ),
    ];

    const bom = '\uFEFF';
    const blob = new Blob([bom + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `relatorio-franchi-${monthlyReport.month}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function handleCopyMonthlySummary() {
    if (!monthlyReport) return;
    const s = monthlyReport.summary;
    const lines = [
      `*FRANCHI — Fechamento Fim de Mês (${formatMonthLabel(monthlyReport.month)})*`,
      '',
      `Clientes ativos: ${s.activeClients}`,
      `Pagos no mês: ${s.paidCount}`,
      `Pendentes no mês: ${s.unpaidActiveCount}`,
      `Total recebido: ${formatCurrencyBRL(s.totalReceived)}`,
      `Total pendente: ${formatCurrencyBRL(s.totalPending)}`,
      '',
      ...monthlyReport.rows.map(
        (r) =>
          `• ${r.labName} (${r.email}) — ${formatCurrencyBRL(r.amount)} | ${
            r.paid ? `Pago em ${formatDateBR(r.paidAt || undefined)}` : 'Pendente'
          } | Plano ${r.isActive ? 'Ativo' : 'Suspenso'}`
      ),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // ignore
    }
  }

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter === 'ativos' && (!c.isActive || !c.paidCurrentMonth)) return false;
      if (statusFilter === 'pendentes' && (!c.isActive || c.paidCurrentMonth)) return false;
      if (statusFilter === 'bloqueados' && c.isActive) return false;
      if (!q) return true;
      return (
        c.labName.toLowerCase().includes(q) ||
        c.ownerName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
      );
    });
  }, [clients, search, statusFilter]);

  const stats = useMemo(() => {
    const total = clients.length;
    const active = clients.filter((c) => c.isActive).length;
    const paidThisMonth = clients.filter((c) => c.paidCurrentMonth).length;
    const unpaidActive = clients.filter((c) => c.isActive && !c.paidCurrentMonth).length;
    const expectedRevenue = clients
      .filter((c) => c.isActive)
      .reduce((acc, c) => acc + c.monthlyPrice, 0);
    const receivedRevenue = clients
      .filter((c) => c.paidCurrentMonth)
      .reduce((acc, c) => acc + (c.monthlyPayments[currentMonth]?.amount ?? c.monthlyPrice), 0);

    return {
      total,
      active,
      paidThisMonth,
      unpaidActive,
      expectedRevenue,
      receivedRevenue,
    };
  }, [clients, currentMonth]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-neutral-50 text-neutral-900">
      {/* Sidebar ADM Master */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-neutral-200 min-h-screen">
        <div className="px-6 py-5 border-b border-neutral-200">
          <div className="text-lg font-bold tracking-tight text-neutral-950">
            FRANCHI
          </div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-600 mt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-neutral-950 shrink-0" />
            <span>ADM Master</span>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          <button
            type="button"
            onClick={() => setSection('clientes')}
            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
              section === 'clientes'
                ? 'bg-neutral-950 text-white'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="w-4 h-4 shrink-0" />
              <span>Clientes e Acessos</span>
            </span>
            <span className="text-xs tabular-nums opacity-75">{clients.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('relatorio')}
            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
              section === 'relatorio'
                ? 'bg-neutral-950 text-white'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Relatório Fim de Mês</span>
            </span>
            {stats.unpaidActive > 0 && (
              <span className="text-xs tabular-nums opacity-75">{stats.unpaidActive}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSection('plano')}
            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap ${
              section === 'plano'
                ? 'bg-neutral-950 text-white'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>Plano e Aba Assinar</span>
            </span>
          </button>
        </nav>

        <div className="p-4 border-t border-neutral-200 space-y-2">
          <div className="text-xs text-neutral-500 truncate">{user.email}</div>
          <div className="flex flex-col gap-1.5">
            {!user.envControlled && (
              <button
                type="button"
                onClick={onOpenChangePassword}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-neutral-800 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Alterar senha ADM</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header ADM */}
      <div className="no-print lg:hidden bg-white border-b border-neutral-200 sticky top-0 z-30">
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
          <span className="text-base font-bold text-neutral-950">FRANCHI · ADM Master</span>
          <div className="flex items-center gap-2">
            {!user.envControlled && (
              <button
                type="button"
                onClick={onOpenChangePassword}
                className="p-2 text-neutral-700 hover:bg-neutral-100 rounded-lg cursor-pointer"
                aria-label="Alterar senha"
              >
                <KeyRound className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="p-2 text-neutral-700 hover:bg-neutral-100 rounded-lg cursor-pointer"
              aria-label="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-1 px-2 py-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSection('clientes')}
            className={`flex-1 py-2 px-2 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              section === 'clientes' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
            }`}
          >
            Clientes
          </button>
          <button
            type="button"
            onClick={() => setSection('relatorio')}
            className={`flex-1 py-2 px-2 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              section === 'relatorio' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
            }`}
          >
            Fim de Mês
          </button>
          <button
            type="button"
            onClick={() => setSection('plano')}
            className={`flex-1 py-2 px-2 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              section === 'plano' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
            }`}
          >
            Aba Assinar
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print bg-white border-b border-neutral-200 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-neutral-500">
              FRANCHI · ADM Master /{' '}
              {section === 'clientes'
                ? 'Clientes e Acessos'
                : section === 'relatorio'
                ? 'Relatório Fim de Mês'
                : 'Plano e Aba Assinar'}
            </div>
            <h1 className="text-xl font-bold text-neutral-950 mt-0.5">
              {section === 'clientes'
                ? 'Controle de Assinantes e Demo'
                : section === 'relatorio'
                ? 'Relatório Fim de Mês — Assinaturas'
                : 'Configurar Aba Assinar e Demo'}
            </h1>
          </div>

          <button
            type="button"
            onClick={openNewClientModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Liberar Novo Cliente</span>
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1400px] w-full mx-auto space-y-6">
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {section === 'clientes' && (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <div className="text-xs text-neutral-500">Clientes cadastrados</div>
                  <div className="text-2xl font-bold tabular-nums text-neutral-950 mt-1">
                    {stats.total}
                  </div>
                  <div className="text-xs text-neutral-500 mt-1 tabular-nums">
                    {stats.active} com plano ativo
                  </div>
                </div>

                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <div className="text-xs text-emerald-700">
                    Pagos em {formatMonthLabel(currentMonth)}
                  </div>
                  <div className="text-2xl font-bold tabular-nums text-emerald-700 mt-1">
                    {stats.paidThisMonth}
                  </div>
                  <div className="text-xs text-neutral-500 mt-1">
                    Liberados para usar o sistema
                  </div>
                </div>

                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <div className="text-xs text-amber-700">Pendentes este mês</div>
                  <div className="text-2xl font-bold tabular-nums text-amber-700 mt-1">
                    {stats.unpaidActive}
                  </div>
                  <div className="text-xs text-neutral-500 mt-1">
                    Acesso bloqueado até confirmar pagamento
                  </div>
                </div>

                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <div className="text-xs text-neutral-500">Recebido no mês atual</div>
                  <div className="text-2xl font-bold tabular-nums text-neutral-950 mt-1">
                    {formatCurrencyBRL(stats.receivedRevenue)}
                  </div>
                  <div className="text-xs text-neutral-500 mt-1 tabular-nums">
                    Previsto ativos: {formatCurrencyBRL(stats.expectedRevenue)}
                  </div>
                </div>
              </div>

              {/* Tabela de Clientes */}
              <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <CleanSelect
                      label="Filtrar"
                      value={statusFilter}
                      onChange={(val) =>
                        setStatusFilter(
                          val as 'todos' | 'ativos' | 'pendentes' | 'bloqueados'
                        )
                      }
                      options={[
                        { value: 'todos', label: 'Todos os clientes' },
                        { value: 'ativos', label: 'Ativos e pagos este mês' },
                        { value: 'pendentes', label: 'Pagamento pendente no mês' },
                        { value: 'bloqueados', label: 'Planos suspensos' },
                      ]}
                    />
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar laboratório ou e-mail..."
                      className="pl-9 pr-3 py-1.5 text-sm border border-neutral-300 rounded-lg w-64 focus:outline-none focus:ring-2 focus:ring-neutral-950"
                    />
                  </div>
                </div>

                {loading ? (
                  <div className="p-8 text-center text-sm text-neutral-500">
                    Carregando clientes...
                  </div>
                ) : filteredClients.length === 0 ? (
                  <div className="px-6 py-12 text-center space-y-2">
                    <p className="text-sm font-medium text-neutral-800">
                      Nenhum cliente encontrado.
                    </p>
                    <p className="text-xs text-neutral-500">
                      Clique em "Liberar Novo Cliente" para criar o e-mail e a senha inicial de um assinante.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                          <th className="py-3 px-4">Cliente / Acesso</th>
                          <th className="py-3 px-4">Plano e Valor</th>
                          <th className="py-3 px-4">Status do Plano</th>
                          <th className="py-3 px-4">
                            Mês Atual ({formatMonthLabel(currentMonth)})
                          </th>
                          <th className="py-3 px-4 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 text-sm">
                        {filteredClients.map((client) => {
                          const canUseSystem = client.isActive && client.paidCurrentMonth;
                          return (
                            <tr key={client.id} className="hover:bg-neutral-50/80">
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-neutral-950">
                                  {client.labName}
                                  {client.isDemo && (
                                    <span className="ml-2 text-xs font-normal text-neutral-500">
                                      · Conta Demo
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-neutral-600">{client.email}</div>
                                <div className="text-xs text-neutral-400">
                                  {client.ownerName ? `${client.ownerName} · ` : ''}
                                  {client.phone || 'Sem WhatsApp'}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <div className="font-medium text-neutral-900">
                                  {client.planName} ·{' '}
                                  <span className="tabular-nums font-semibold">
                                    {formatCurrencyBRL(client.monthlyPrice)}
                                  </span>
                                </div>
                                <div className="text-xs text-neutral-500 tabular-nums">
                                  Vence todo dia {client.dueDay}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <div className="space-y-1">
                                  <div
                                    className={`text-xs font-semibold ${
                                      client.isActive ? 'text-neutral-900' : 'text-red-600'
                                    }`}
                                  >
                                    {client.isActive ? 'Plano Ativo' : 'Suspenso'}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleActive(client)}
                                    className="text-xs text-neutral-600 underline underline-offset-2 hover:text-neutral-950 cursor-pointer"
                                  >
                                    {client.isActive ? 'Suspender acesso' : 'Reativar plano'}
                                  </button>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <div className="space-y-1.5">
                                  <div
                                    className={`text-xs font-semibold ${
                                      client.paidCurrentMonth
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                    }`}
                                  >
                                    {client.paidCurrentMonth
                                      ? `Pago (${
                                          canUseSystem ? 'Acesso liberado' : 'Plano suspenso'
                                        })`
                                      : 'Pendente (Acesso bloqueado)'}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleMonthPayment(
                                        client.id,
                                        currentMonth,
                                        !client.paidCurrentMonth,
                                        client.monthlyPrice
                                      )
                                    }
                                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                                      client.paidCurrentMonth
                                        ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                                        : 'bg-neutral-950 text-white hover:bg-neutral-800'
                                    }`}
                                  >
                                    {client.paidCurrentMonth
                                      ? 'Marcar pendente'
                                      : 'Confirmar pagamento'}
                                  </button>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyClientCredentials(client)}
                                    className="p-2 text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 rounded-lg cursor-pointer"
                                    title="Copiar dados de acesso do cliente"
                                    aria-label="Copiar dados de acesso"
                                  >
                                    {copiedId === client.id ? (
                                      <Check className="w-4 h-4 text-emerald-700" />
                                    ) : (
                                      <Copy className="w-4 h-4" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditClientModal(client)}
                                    className="p-2 text-neutral-500 hover:text-neutral-950 hover:bg-neutral-100 rounded-lg cursor-pointer"
                                    title="Editar plano ou redefinir senha"
                                    aria-label="Editar cliente"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteClient(client.id)}
                                    className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                                    title="Excluir cliente"
                                    aria-label="Excluir cliente"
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
            </>
          )}

          {section === 'relatorio' && (
            /* Relatório de Fim de Mês da ADM Master */
            <div className="space-y-6">
              <section className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label htmlFor="adm-report-month" className="block text-xs text-neutral-500 mb-1">
                      Mês do fechamento
                    </label>
                    <input
                      id="adm-report-month"
                      type="month"
                      value={reportMonth}
                      onChange={(e) => setReportMonth(e.target.value)}
                      className="px-3 py-2 text-sm border border-neutral-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-neutral-950"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMonthlySummary}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer whitespace-nowrap"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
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
                    onClick={exportMonthlyReportCSV}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar CSV Fim de Mês</span>
                  </button>
                </div>
              </section>

              {monthlyReport && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="bg-white border border-neutral-200 rounded-xl p-5">
                      <div className="text-xs text-neutral-500">Total previsto no mês</div>
                      <div className="text-2xl font-bold tabular-nums text-neutral-950 mt-1">
                        {formatCurrencyBRL(monthlyReport.summary.totalExpected)}
                      </div>
                      <div className="text-xs text-neutral-500 mt-1 tabular-nums">
                        {monthlyReport.summary.activeClients} planos ativos
                      </div>
                    </div>

                    <div className="bg-white border border-neutral-200 rounded-xl p-5">
                      <div className="text-xs text-emerald-700">Recebido no mês</div>
                      <div className="text-2xl font-bold tabular-nums text-emerald-700 mt-1">
                        {formatCurrencyBRL(monthlyReport.summary.totalReceived)}
                      </div>
                      <div className="text-xs text-neutral-500 mt-1 tabular-nums">
                        {monthlyReport.summary.paidCount} clientes pagaram
                      </div>
                    </div>

                    <div className="bg-white border border-neutral-200 rounded-xl p-5">
                      <div className="text-xs text-amber-700">Falta receber no mês</div>
                      <div className="text-2xl font-bold tabular-nums text-amber-700 mt-1">
                        {formatCurrencyBRL(monthlyReport.summary.totalPending)}
                      </div>
                      <div className="text-xs text-neutral-500 mt-1 tabular-nums">
                        {monthlyReport.summary.unpaidActiveCount} pendentes
                      </div>
                    </div>

                    <div className="bg-white border border-neutral-200 rounded-xl p-5">
                      <div className="text-xs text-neutral-500">Adimplência</div>
                      <div className="text-2xl font-bold tabular-nums text-neutral-950 mt-1">
                        {monthlyReport.summary.activeClients > 0
                          ? `${Math.round(
                              (monthlyReport.summary.paidCount /
                                monthlyReport.summary.activeClients) *
                                100
                            )}%`
                          : '0%'}
                      </div>
                      <div className="text-xs text-neutral-500 mt-1 capitalize">
                        {formatMonthLabel(monthlyReport.month)}
                      </div>
                    </div>
                  </div>

                  <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-neutral-200">
                      <h3 className="text-sm font-bold text-neutral-950 capitalize">
                        Fechamento de {formatMonthLabel(monthlyReport.month)}
                      </h3>
                    </div>

                    {monthlyReport.rows.length === 0 ? (
                      <div className="p-8 text-center text-sm text-neutral-500">
                        Nenhum cliente cadastrado para este relatório.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
                              <th className="py-3 px-4">Cliente</th>
                              <th className="py-3 px-4">Plano / Vencimento</th>
                              <th className="py-3 px-4">Status Plano</th>
                              <th className="py-3 px-4 text-right">Mensalidade</th>
                              <th className="py-3 px-4">Pagamento</th>
                              <th className="py-3 px-4 text-right">Ação</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-200 text-sm">
                            {monthlyReport.rows.map((row) => (
                              <tr key={row.clientId} className="hover:bg-neutral-50/80">
                                <td className="py-3 px-4">
                                  <div className="font-medium text-neutral-950">{row.labName}</div>
                                  <div className="text-xs text-neutral-500">{row.email}</div>
                                </td>
                                <td className="py-3 px-4 text-xs text-neutral-600 tabular-nums">
                                  {row.planName} · Dia {row.dueDay}
                                </td>
                                <td className="py-3 px-4 text-xs font-medium">
                                  <span
                                    className={row.isActive ? 'text-neutral-900' : 'text-red-600'}
                                  >
                                    {row.isActive ? 'Ativo' : 'Suspenso'}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right font-semibold tabular-nums text-neutral-950">
                                  {formatCurrencyBRL(row.amount)}
                                </td>
                                <td className="py-3 px-4 text-xs whitespace-nowrap">
                                  {row.paid ? (
                                    <span className="font-medium text-emerald-700 tabular-nums">
                                      Pago {row.paidAt ? `em ${formatDateBR(row.paidAt)}` : ''}
                                    </span>
                                  ) : (
                                    <span className="font-medium text-amber-700">Pendente</span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleMonthPayment(
                                        row.clientId,
                                        monthlyReport.month,
                                        !row.paid,
                                        row.amount
                                      )
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                                      row.paid
                                        ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                                        : 'bg-neutral-950 text-white hover:bg-neutral-800'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>
                                      {row.paid ? 'Desmarcar' : 'Confirmar recebimento'}
                                    </span>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}

          {section === 'plano' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Editor da Aba Assinar */}
              <section className="lg:col-span-8 bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
                <div>
                  <h2 className="text-base font-bold text-neutral-950">
                    Editar Aba "Assinar" dos Clientes e Demo
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Qualquer alteração feita aqui atualiza imediatamente o valor, os benefícios e o WhatsApp exibidos na aba Assinar.
                  </p>
                </div>

                <form onSubmit={handleSavePlanOffer} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="adm-offer-name" className="block text-xs font-medium text-neutral-700 mb-1">
                        Nome do plano
                      </label>
                      <input
                        id="adm-offer-name"
                        type="text"
                        required
                        value={offerPlanName}
                        onChange={(e) => setOfferPlanName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                      />
                    </div>

                    <div>
                      <label htmlFor="adm-offer-price" className="block text-xs font-medium text-neutral-700 mb-1">
                        Valor mensal (R$)
                      </label>
                      <input
                        id="adm-offer-price"
                        type="text"
                        inputMode="decimal"
                        required
                        value={offerPriceInput}
                        onChange={(e) => setOfferPriceInput(e.target.value)}
                        className="w-full px-3 py-2 text-sm tabular-nums border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="adm-offer-wa" className="block text-xs font-medium text-neutral-700 mb-1">
                      Seu WhatsApp para receber pedidos de assinatura (DDD + número)
                    </label>
                    <input
                      id="adm-offer-wa"
                      type="tel"
                      required
                      value={offerWhatsapp}
                      onChange={(e) => setOfferWhatsapp(e.target.value)}
                      placeholder="43988633561"
                      className="w-full max-w-xs px-3 py-2 text-sm tabular-nums border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm-offer-items" className="block text-xs font-medium text-neutral-700 mb-1">
                      Tudo o que inclui (um item por linha)
                    </label>
                    <textarea
                      id="adm-offer-items"
                      rows={8}
                      value={offerItemsText}
                      onChange={(e) => setOfferItemsText(e.target.value)}
                      className="w-full p-3 text-sm leading-relaxed border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                    />
                  </div>

                  {offerFeedback && (
                    <p className="text-xs font-medium text-neutral-900">{offerFeedback}</p>
                  )}

                  <div className="flex justify-end pt-2 border-t border-neutral-200">
                    <button
                      type="submit"
                      disabled={savingOffer}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
                    >
                      {savingOffer ? 'Salvando...' : 'Salvar alterações da aba Assinar'}
                    </button>
                  </div>
                </form>
              </section>

              {/* Coluna lateral: Conta Demo + Backups Diários */}
              <div className="lg:col-span-4 space-y-6">
                <aside className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-neutral-950">Conta Demo (Somente ADM)</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Este login não aparece na tela inicial. Toda vez que alguém entra ou sai da Demo, ela é limpa e restaurada para iniciar do zero (somente no modo Demo).
                    </p>
                  </div>

                  <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3.5 text-xs space-y-1">
                    <div>
                      E-mail: <strong className="text-neutral-950">demo@franchi.com</strong>
                    </div>
                    <div>
                      Senha padrão: <strong className="text-neutral-950">demo123</strong>
                    </div>
                    <div className="text-neutral-500 pt-1">
                      Você também pode editar ou trocar a senha da conta demo em "Clientes e Acessos".
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleCopyDemoInvite}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
                    >
                      {copiedDemoInvite ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Acesso Demo copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar acesso Demo para cliente</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-neutral-900 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Limpar pedidos de teste da Demo</span>
                    </button>
                  </div>

                  {demoResetFeedback && (
                    <p className="text-xs font-medium text-emerald-700">{demoResetFeedback}</p>
                  )}
                </aside>

                <aside className="bg-white border border-neutral-200 rounded-xl p-6 space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-neutral-950">
                      Backup Diário Automático
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Todos os dados de cada conta ficam salvos em tempo real no servidor e recebem uma cópia diária automática.
                    </p>
                  </div>

                  {dailyBackups.length === 0 ? (
                    <p className="text-xs text-neutral-500">Carregando cópias diárias...</p>
                  ) : (
                    <ul className="divide-y divide-neutral-200 border border-neutral-200 rounded-lg max-h-56 overflow-y-auto">
                      {dailyBackups.slice(0, 14).map((b) => (
                        <li
                          key={b.fileName}
                          className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-neutral-900 tabular-nums">
                              {formatDateBR(b.date)}
                            </div>
                            <div className="text-neutral-500 tabular-nums">
                              {(b.sizeBytes / 1024).toFixed(1)} KB
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDownloadBackup(b.date, b.fileName)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-neutral-800 bg-neutral-100 hover:bg-neutral-200 rounded-md cursor-pointer shrink-0"
                          >
                            <Download className="w-3 h-3" />
                            <span>Baixar</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </aside>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal de Criar / Editar Cliente */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-neutral-200 rounded-xl w-full max-w-xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <h2 className="text-lg font-bold text-neutral-950">
                {editingClient ? `Editar ${editingClient.labName}` : 'Liberar Acesso de Cliente'}
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClient} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Nome do Laboratório / Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={formLabName}
                    onChange={(e) => setFormLabName(e.target.value)}
                    placeholder="Ex: Lab Prótese Silva"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Responsável
                  </label>
                  <input
                    type="text"
                    value={formOwnerName}
                    onChange={(e) => setFormOwnerName(e.target.value)}
                    placeholder="Nome do protético"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="(11) 9999-9999"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    E-mail de login do cliente *
                  </label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingClient)}
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="cliente@email.com"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg disabled:bg-neutral-100 disabled:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Plano
                  </label>
                  <input
                    type="text"
                    value={formPlanName}
                    onChange={(e) => setFormPlanName(e.target.value)}
                    placeholder="Plano Mensal FRANCHI"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Valor/mês (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      className="w-full px-3 py-2 text-sm tabular-nums border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Dia venc.
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={formDueDay}
                      onChange={(e) => setFormDueDay(e.target.value)}
                      className="w-full px-3 py-2 text-sm tabular-nums border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    {editingClient
                      ? 'Redefinir senha do cliente (deixe vazio para manter)'
                      : 'Senha inicial criada por você *'}
                  </label>
                  <input
                    type="text"
                    required={!editingClient}
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={
                      editingClient
                        ? 'Opcional — mínimo 6 caracteres'
                        : 'Mínimo 6 caracteres (o cliente poderá alterar depois)'
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2.5 text-sm text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-4 h-4 accent-neutral-950"
                  />
                  <span>Plano ativo (pode acessar o sistema)</span>
                </label>

                {!editingClient && (
                  <label className="flex items-center gap-2.5 text-sm text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formPaidCurrentMonth}
                      onChange={(e) => setFormPaidCurrentMonth(e.target.checked)}
                      className="w-4 h-4 accent-neutral-950"
                    />
                    <span>Já pagou o mês atual ({formatMonthLabel(currentMonth)})</span>
                  </label>
                )}
              </div>

              {formError && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2.5 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 border border-neutral-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving
                    ? 'Salvando...'
                    : editingClient
                    ? 'Salvar alterações'
                    : 'Cadastrar e Liberar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
