import { useState } from 'react';
import { KeyRound, X } from 'lucide-react';

interface ChangePasswordModalProps {
  token: string;
  userEmail: string;
  onClose: () => void;
  onPasswordChanged: () => void;
}

export function ChangePasswordModal({
  token,
  userEmail,
  onClose,
  onPasswordChanged,
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('A confirmação da nova senha não confere.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Não foi possível alterar a senha.');
        setLoading(false);
        return;
      }

      setSuccess(true);
      onPasswordChanged();
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch {
      setError('Erro ao conectar ao servidor.');
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pw-title"
    >
      <div className="bg-white border border-neutral-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="flex items-start justify-between px-6 py-4 border-b border-neutral-200">
          <div>
            <p className="text-xs text-neutral-500">{userEmail}</p>
            <h2 id="change-pw-title" className="text-lg font-bold text-neutral-950 mt-0.5">
              Alterar Senha
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="pw-current" className="block text-xs font-medium text-neutral-700 mb-1">
              Senha atual
            </label>
            <input
              id="pw-current"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
          </div>

          <div>
            <label htmlFor="pw-new" className="block text-xs font-medium text-neutral-700 mb-1">
              Nova senha (mínimo 6 caracteres)
            </label>
            <input
              id="pw-new"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
          </div>

          <div>
            <label htmlFor="pw-confirm" className="block text-xs font-medium text-neutral-700 mb-1">
              Confirmar nova senha
            </label>
            <input
              id="pw-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {error}
            </p>
          )}

          {success && (
            <p className="text-xs font-medium text-emerald-700">
              Senha alterada com sucesso.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || success}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>{loading ? 'Salvando...' : 'Salvar nova senha'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
