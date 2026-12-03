import {
  Archive,
  BarChart3,
  CalendarDays,
  ClipboardList,
  CreditCard,
  KeyRound,
  LogOut,
  Users,
} from 'lucide-react';
import { ActiveTab } from '../types/prosthetics';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  activeCount: number;
  archivedCount: number;
  pendingPaymentCount: number;
  labName: string;
  userEmail: string;
  mustChangePassword?: boolean;
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  activeCount,
  archivedCount,
  pendingPaymentCount,
  labName,
  userEmail,
  mustChangePassword,
  onOpenChangePassword,
  onLogout,
}: SidebarProps) {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof ClipboardList;
    count?: number;
  }> = [
    { id: 'producao', label: 'Entrada e Produção', icon: ClipboardList, count: activeCount },
    { id: 'calendario', label: 'Calendário', icon: CalendarDays },
    { id: 'arquivados', label: 'Arquivados', icon: Archive, count: archivedCount },
    { id: 'relatorios', label: 'Relatórios', icon: BarChart3, count: pendingPaymentCount || undefined },
    { id: 'contatos', label: 'Clínicas e Motoboy', icon: Users },
    { id: 'assinar', label: 'Assinar', icon: CreditCard },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-neutral-200 min-h-screen">
        <div className="px-6 py-5 border-b border-neutral-200">
          <div className="text-lg font-bold tracking-tight text-neutral-950 whitespace-nowrap">
            FRANCHI
          </div>
          <p className="text-xs text-neutral-500 mt-0.5 truncate">{labName}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Navegação principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-neutral-950 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`text-xs tabular-nums shrink-0 ${
                      isActive ? 'text-neutral-300' : 'text-neutral-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-neutral-200 space-y-2.5">
          <div className="text-xs text-neutral-500 truncate">{userEmail}</div>
          {mustChangePassword && (
            <div className="text-[11px] text-amber-700 font-medium">
              Você está usando a senha inicial. Recomendamos alterá-la.
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onOpenChangePassword}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-neutral-800 bg-neutral-100 rounded-lg hover:bg-neutral-200 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Alterar minha senha</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header + Nav */}
      <div className="no-print lg:hidden bg-white border-b border-neutral-200 sticky top-0 z-30">
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
          <div className="min-w-0">
            <span className="text-base font-bold tracking-tight text-neutral-950 whitespace-nowrap">
              FRANCHI
            </span>
            <span className="ml-2 text-xs text-neutral-500 truncate">{labName}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenChangePassword}
              className="p-2 text-neutral-700 hover:bg-neutral-100 rounded-lg cursor-pointer"
              aria-label="Alterar senha"
            >
              <KeyRound className="w-4 h-4" />
            </button>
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
        <nav className="flex items-center gap-1 px-2 py-1.5 overflow-x-auto" aria-label="Navegação móvel">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-neutral-950 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className={`tabular-nums ${isActive ? 'text-neutral-300' : 'text-neutral-400'}`}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
