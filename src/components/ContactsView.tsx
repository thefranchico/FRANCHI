import { useState } from 'react';
import { Bike, Building2, Plus, Star, Trash2 } from 'lucide-react';
import {
  ClinicContact,
  CourierContact,
  LabSettings,
} from '../types/prosthetics';

interface ContactsViewProps {
  clinics: ClinicContact[];
  couriers: CourierContact[];
  settings: LabSettings;
  onSaveClinic: (clinic: Omit<ClinicContact, 'id'> & { id?: string }) => void;
  onDeleteClinic: (id: string) => void;
  onSaveCourier: (courier: Omit<CourierContact, 'id'> & { id?: string }) => void;
  onDeleteCourier: (id: string) => void;
  onUpdateSettings: (patch: Partial<LabSettings>) => void;
}

export function ContactsView({
  clinics,
  couriers,
  settings,
  onSaveClinic,
  onDeleteClinic,
  onSaveCourier,
  onDeleteCourier,
  onUpdateSettings,
}: ContactsViewProps) {
  const [clinicName, setClinicName] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');

  const [courierName, setCourierName] = useState('');
  const [courierPhone, setCourierPhone] = useState('');

  const [labName, setLabName] = useState(settings.labName);
  const [templateIntro, setTemplateIntro] = useState(settings.clientTemplateIntro);
  const [savedSettingsMsg, setSavedSettingsMsg] = useState(false);

  function handleAddClinic(e: React.FormEvent) {
    e.preventDefault();
    if (!clinicName.trim()) return;
    onSaveClinic({
      name: clinicName.trim(),
      phone: clinicPhone.trim(),
      defaultAddress: clinicAddress.trim(),
    });
    setClinicName('');
    setClinicPhone('');
    setClinicAddress('');
  }

  function handleAddCourier(e: React.FormEvent) {
    e.preventDefault();
    if (!courierName.trim() || !courierPhone.trim()) return;
    onSaveCourier({
      name: courierName.trim(),
      phone: courierPhone.trim(),
      isDefault: couriers.length === 0,
    });
    setCourierName('');
    setCourierPhone('');
  }

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    onUpdateSettings({
      labName: labName.trim() || 'Laboratório Protético',
      clientTemplateIntro: templateIntro.trim(),
    });
    setSavedSettingsMsg(true);
    setTimeout(() => setSavedSettingsMsg(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Cadastro de Clínicas */}
        <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-neutral-900" />
            <div>
              <h2 className="text-base font-bold text-neutral-950">Clínicas Parceiras</h2>
              <p className="text-xs text-neutral-500">
                Salva WhatsApp e endereço padrão para autopreencher pedidos e avisos.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddClinic} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              placeholder="Nome da clínica"
              className="px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
            <input
              type="tel"
              value={clinicPhone}
              onChange={(e) => setClinicPhone(e.target.value)}
              placeholder="WhatsApp (ex: 11999999999)"
              className="px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
            <input
              type="text"
              value={clinicAddress}
              onChange={(e) => setClinicAddress(e.target.value)}
              placeholder="Endereço padrão da clínica"
              className="sm:col-span-2 px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar Clínica</span>
            </button>
          </form>

          {clinics.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">
              Nenhuma clínica cadastrada ainda. Ao abrir pedidos, elas também são salvas automaticamente.
            </p>
          ) : (
            <div className="divide-y divide-neutral-200 border-t border-neutral-200">
              {clinics.map((c) => (
                <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-neutral-950 truncate">{c.name}</div>
                    <div className="text-xs text-neutral-600 tabular-nums">
                      {c.phone || 'WhatsApp não informado'}
                    </div>
                    {c.defaultAddress && (
                      <div className="text-xs text-neutral-500 truncate">{c.defaultAddress}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteClinic(c.id)}
                    className="p-1.5 text-neutral-400 hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                    aria-label={`Remover ${c.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Cadastro de Motoboys */}
        <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bike className="w-4 h-4 text-neutral-900" />
            <div>
              <h2 className="text-base font-bold text-neutral-950">Motoboys / Entregadores</h2>
              <p className="text-xs text-neutral-500">
                Defina o motoboy padrão para acionar no WhatsApp assim que finalizar o trabalho.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddCourier} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={courierName}
              onChange={(e) => setCourierName(e.target.value)}
              placeholder="Nome do motoboy"
              className="px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
            <input
              type="tel"
              required
              value={courierPhone}
              onChange={(e) => setCourierPhone(e.target.value)}
              placeholder="WhatsApp (ex: 11999999999)"
              className="px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar Motoboy</span>
            </button>
          </form>

          {couriers.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">
              Nenhum motoboy cadastrado. Cadastre aqui para agilizar o envio do endereço na finalização.
            </p>
          ) : (
            <div className="divide-y divide-neutral-200 border-t border-neutral-200">
              {couriers.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-neutral-950">
                      {m.name}
                      {m.isDefault && (
                        <span className="ml-2 text-xs font-normal text-neutral-500">· Padrão</span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-600 tabular-nums">{m.phone}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    {!m.isDefault && (
                      <button
                        type="button"
                        onClick={() => onSaveCourier({ ...m, isDefault: true })}
                        className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg cursor-pointer"
                        title="Definir como padrão"
                        aria-label="Definir como padrão"
                      >
                        <Star className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteCourier(m.id)}
                      className="p-1.5 text-neutral-400 hover:text-red-600 rounded-lg cursor-pointer"
                      aria-label={`Remover ${m.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Personalização do Laboratório e Mensagem Modelo */}
      <section className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-neutral-950">
            Personalização do Laboratório e Mensagem Modelo
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            O nome do laboratório aparece nos avisos enviados para as clínicas.
          </p>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-3.5 max-w-2xl">
          <div>
            <label htmlFor="lab-name" className="block text-xs font-medium text-neutral-700 mb-1">
              Nome do seu laboratório
            </label>
            <input
              id="lab-name"
              type="text"
              value={labName}
              onChange={(e) => setLabName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
          </div>
          <div>
            <label htmlFor="template-intro" className="block text-xs font-medium text-neutral-700 mb-1">
              Frase inicial da mensagem copia e cola para o cliente
            </label>
            <textarea
              id="template-intro"
              rows={2}
              value={templateIntro}
              onChange={(e) => setTemplateIntro(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-950"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
            >
              Salvar configurações
            </button>
            {savedSettingsMsg && (
              <span className="text-xs font-medium text-neutral-800">
                Configurações salvas.
              </span>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
