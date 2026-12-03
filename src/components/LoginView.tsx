import { useState } from 'react';
import { Lock } from 'lucide-react';
import { BootstrapStatus, SessionUser } from '../types/auth';

interface LoginViewProps {
  bootstrapStatus: BootstrapStatus;
  onAuthenticated: (token: string, user: SessionUser) => void;
}

export function LoginView({ bootstrapStatus, onAuthenticated }: LoginViewProps) {
  const [setupMode, setSetupMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [blockedCode, setBlockedCode] = useState<string | null>(null);

  const isFirstRunAdminClaim = !bootstrapStatus.adminConfigured && setupMode;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setBlockedCode(null);

    if (!email.trim() || !password) {
      setErrorMsg('Preencha e-mail e senha.');
      return;
    }

    if (isFirstRunAdminClaim) {
      if (password.length < 6) {
        setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('As senhas digitadas não coincidem.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = isFirstRunAdminClaim
        ? '/api/auth/claim-admin'
        : '/api/auth/login';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBlockedCode(data.code || null);
        setErrorMsg(data.error || 'Não foi possível entrar.');
        setLoading(false);
        return;
      }

      onAuthenticated(data.token, data.user);
    } catch {
      setErrorMsg('Erro de conexão com o servidor. Tente novamente.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <div className="text-2xl font-bold tracking-tight text-neutral-950">
            FRANCHI
          </div>
          <p className="text-xs text-neutral-500">
            Sistema para laboratórios protéticos · Entre com seu e-mail e senha
          </p>
        </div>

        {isFirstRunAdminClaim && (
          <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-3.5 text-xs text-neutral-800 space-y-1">
            <p className="font-semibold text-neutral-950">
              Primeiro acesso — Definir senha ADM Master
            </p>
            <p>
              Cadastre seu e-mail e crie sua senha master abaixo. Após esta etapa, você entrará normalmente pelo mesmo formulário de login.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-neutral-700 mb-1"
            >
              E-mail
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-neutral-700 mb-1"
            >
              {isFirstRunAdminClaim ? 'Criar senha ADM Master' : 'Senha'}
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete={isFirstRunAdminClaim ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
          </div>

          {isFirstRunAdminClaim && (
            <div>
              <label
                htmlFor="login-confirm"
                className="block text-xs font-medium text-neutral-700 mb-1"
              >
                Confirmar senha ADM Master
              </label>
              <input
                id="login-confirm"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••"
                className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
              />
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className={`rounded-lg p-3 text-xs font-medium border ${
                blockedCode
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {loading
                ? 'Entrando...'
                : isFirstRunAdminClaim
                ? 'Salvar Senha e Entrar'
                : 'Entrar'}
            </span>
          </button>
        </form>

        <div className="pt-3 border-t border-neutral-200 text-xs text-neutral-500 space-y-2">
          {!bootstrapStatus.adminConfigured && !setupMode && (
            <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-3 text-xs text-neutral-700 space-y-1.5">
              <p className="font-medium text-neutral-900">
                Nenhuma conta ADM Master configurada neste servidor ainda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSetupMode(true);
                  setErrorMsg('');
                  setBlockedCode(null);
                  setPassword('');
                  setConfirmPassword('');
                }}
                className="text-xs font-semibold text-neutral-950 underline underline-offset-2 hover:text-neutral-700 cursor-pointer"
              >
                Configurar e-mail e senha da ADM Master agora
              </button>
            </div>
          )}

          {bootstrapStatus.adminConfigured && (
            <p>
              Acesso liberado exclusivamente pela administração. Após entrar com a senha inicial, você pode alterá-la no menu lateral.
            </p>
          )}

          {!bootstrapStatus.adminConfigured && setupMode && (
            <button
              type="button"
              onClick={() => {
                setSetupMode(false);
                setErrorMsg('');
                setBlockedCode(null);
                setPassword('');
                setConfirmPassword('');
              }}
              className="text-xs font-medium text-neutral-700 underline underline-offset-2 hover:text-neutral-950 cursor-pointer"
            >
              Voltar para o login normal
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
