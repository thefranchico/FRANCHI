import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClinicContact,
  CourierContact,
  LabSettings,
  PaymentStatus,
  ProstheticOrder,
} from '../types/prosthetics';
import {
  getOrderPaidAmount,
  getTodayISODate,
} from '../utils/formatters';
import { DEFAULT_TEMPLATE_INTRO } from '../utils/messageParser';

interface UseLabStoreOptions {
  token: string;
  defaultLabName: string;
  isDemo?: boolean;
  onAccessBlocked: (reason: string) => void;
}

export function useLabStore({
  token,
  defaultLabName,
  isDemo = false,
  onAccessBlocked,
}: UseLabStoreOptions) {
  const [orders, setOrders] = useState<ProstheticOrder[]>([]);
  const [clinics, setClinics] = useState<ClinicContact[]>([]);
  const [couriers, setCouriers] = useState<CourierContact[]>([]);
  const [settings, setSettings] = useState<LabSettings>({
    labName: defaultLabName || 'Laboratório Protético',
    clientTemplateIntro: DEFAULT_TEMPLATE_INTRO,
  });
  const [sequence, setSequence] = useState<number>(100);
  const [workspaceLoaded, setWorkspaceLoaded] = useState<boolean>(false);

  const skipNextSaveRef = useRef<boolean>(true);
  const defaultLabNameRef = useRef<string>(defaultLabName);
  defaultLabNameRef.current = defaultLabName;

  const hasPendingSaveRef = useRef<boolean>(false);
  const latestPayloadRef = useRef<{
    orders: ProstheticOrder[];
    clinics: ClinicContact[];
    couriers: CourierContact[];
    settings: LabSettings;
    sequence: number;
  }>({
    orders,
    clinics,
    couriers,
    settings,
    sequence,
  });
  latestPayloadRef.current = { orders, clinics, couriers, settings, sequence };

  const flushWorkspace = useCallback(async () => {
    if (!hasPendingSaveRef.current) return;
    hasPendingSaveRef.current = false;
    try {
      const res = await fetch('/api/lab/workspace', {
        method: 'PUT',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(latestPayloadRef.current),
      });
      if (res.status === 401 || res.status === 403) {
        const data = await res.json().catch(() => ({}));
        onAccessBlocked(data.error || 'Acesso bloqueado pela administração.');
      }
    } catch {
      // ignore transient network errors
    }
  }, [token, onAccessBlocked]);

  // Carregar workspace isolado do cliente no servidor
  useEffect(() => {
    let cancelled = false;
    setWorkspaceLoaded(false);
    skipNextSaveRef.current = true;
    hasPendingSaveRef.current = false;

    async function fetchWorkspace() {
      try {
        const res = await fetch('/api/lab/workspace', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (cancelled) return;

        if (res.status === 401 || res.status === 403) {
          onAccessBlocked(data.error || 'Acesso não autorizado.');
          return;
        }

        if (res.ok && data.workspace) {
          const ws = data.workspace;
          setOrders(Array.isArray(ws.orders) ? ws.orders : []);
          setClinics(Array.isArray(ws.clinics) ? ws.clinics : []);
          setCouriers(Array.isArray(ws.couriers) ? ws.couriers : []);
          setSettings(
            ws.settings || {
              labName: defaultLabNameRef.current || 'Laboratório Protético',
              clientTemplateIntro: DEFAULT_TEMPLATE_INTRO,
            }
          );
          setSequence(typeof ws.sequence === 'number' ? ws.sequence : 100);
        }
      } catch {
        // ignore transient network errors
      } finally {
        if (!cancelled) {
          setWorkspaceLoaded(true);
        }
      }
    }

    fetchWorkspace();
    return () => {
      cancelled = true;
    };
  }, [token, onAccessBlocked]);

  const cancelPendingSave = useCallback(() => {
    hasPendingSaveRef.current = false;
  }, []);

  // Garante gravação no servidor ao fechar aba, trocar de tela ou desmontar (somente contas normais)
  useEffect(() => {
    if (isDemo) return;
    const handlePageHide = () => {
      void flushWorkspace();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushWorkspace();
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void flushWorkspace();
    };
  }, [flushWorkspace, isDemo]);

  // Persistir alterações do workspace no servidor
  useEffect(() => {
    if (!workspaceLoaded) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    hasPendingSaveRef.current = true;
    const timer = setTimeout(() => {
      void flushWorkspace();
    }, 60);

    return () => clearTimeout(timer);
  }, [orders, clinics, couriers, settings, sequence, workspaceLoaded, flushWorkspace]);

  const upsertClinicFromOrder = useCallback(
    (clinicName: string, address: string, phone?: string) => {
      const normalized = clinicName.trim().toLowerCase();
      if (!normalized) return;

      setClinics((prev) => {
        const existingIndex = prev.findIndex(
          (c) => c.name.trim().toLowerCase() === normalized
        );
        if (existingIndex >= 0) {
          const current = prev[existingIndex];
          const updated = [...prev];
          updated[existingIndex] = {
            ...current,
            defaultAddress: address.trim() || current.defaultAddress,
            phone: phone?.trim() || current.phone,
          };
          return updated;
        }
        return [
          ...prev,
          {
            id: crypto.randomUUID(),
            name: clinicName.trim(),
            phone: phone?.trim() || '',
            defaultAddress: address.trim(),
          },
        ];
      });
    },
    []
  );

  const createOrder = useCallback(
    (data: {
      clinicName: string;
      clinicPhone?: string;
      patientName: string;
      workType: string;
      shade: string;
      deliveryDate: string;
      deliveryTime: string;
      deliveryAddress: string;
      notes?: string;
      rawMessage?: string;
    }): ProstheticOrder => {
      const nextNum = sequence + 1;
      setSequence(nextNum);

      const newOrder: ProstheticOrder = {
        id: crypto.randomUUID(),
        code: `OS-${String(nextNum).padStart(4, '0')}`,
        clinicName: data.clinicName.trim(),
        clinicPhone: data.clinicPhone?.trim() || undefined,
        patientName: data.patientName.trim(),
        workType: data.workType.trim(),
        shade: data.shade.trim().toUpperCase(),
        deliveryDate: data.deliveryDate,
        deliveryTime: data.deliveryTime || '17:00',
        deliveryAddress: data.deliveryAddress.trim(),
        notes: data.notes?.trim() || undefined,
        rawMessage: data.rawMessage?.trim() || undefined,
        status: 'em_producao',
        createdAt: new Date().toISOString(),
      };

      setOrders((prev) => [newOrder, ...prev]);
      upsertClinicFromOrder(data.clinicName, data.deliveryAddress, data.clinicPhone);
      return newOrder;
    },
    [sequence, upsertClinicFromOrder]
  );

  const updateOrder = useCallback((id: string, patch: Partial<ProstheticOrder>) => {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }, []);

  const finalizeAndArchiveOrder = useCallback(
    (
      id: string,
      payload: {
        price: number;
        paidAmount: number;
        paidAt?: string;
        dueDate?: string;
      }
    ) => {
      const nowIso = new Date().toISOString();
      const today = getTodayISODate();
      const clampedPaid = Math.min(payload.price, Math.max(0, Number(payload.paidAmount.toFixed(2))));
      const remaining = Math.max(0, Number((payload.price - clampedPaid).toFixed(2)));
      const paymentStatus: PaymentStatus =
        remaining <= 0.009 ? 'pago' : clampedPaid > 0.009 ? 'parcial' : 'a_receber';

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== id) return o;
          return {
            ...o,
            status: 'arquivado',
            price: payload.price,
            paidAmount: clampedPaid,
            paymentStatus,
            paidAt: clampedPaid > 0 ? payload.paidAt || today : undefined,
            dueDate: remaining > 0.009 ? payload.dueDate : undefined,
            finalizedAt: nowIso,
          };
        })
      );
    },
    []
  );

  const registerOrderPayment = useCallback(
    (id: string, amountPaidNow: number, paidDate = getTodayISODate(), nextDueDate?: string) => {
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== id) return o;
          const price = typeof o.price === 'number' ? o.price : 0;
          const prevPaid = getOrderPaidAmount(o);
          const newPaid = Math.min(price, Math.max(0, Number((prevPaid + amountPaidNow).toFixed(2))));
          const remaining = Math.max(0, Number((price - newPaid).toFixed(2)));
          const paymentStatus: PaymentStatus =
            remaining <= 0.009 ? 'pago' : newPaid > 0.009 ? 'parcial' : 'a_receber';

          return {
            ...o,
            paidAmount: newPaid,
            paymentStatus,
            paidAt: amountPaidNow > 0 ? paidDate : o.paidAt,
            dueDate: remaining > 0.009 ? nextDueDate || o.dueDate : undefined,
          };
        })
      );
    },
    []
  );

  const registerClinicPayment = useCallback(
    (
      targetOrderIds: string[],
      amountPaidNow: number,
      paidDate = getTodayISODate(),
      nextDueDate?: string
    ) => {
      setOrders((prev) => {
        const targetSet = new Set(targetOrderIds);
        const candidates = prev
          .filter((o) => {
            if (!targetSet.has(o.id) || o.status !== 'arquivado') return false;
            const price = typeof o.price === 'number' ? o.price : 0;
            return price - getOrderPaidAmount(o) > 0.009;
          })
          .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));

        let remainingToAllocate = Math.max(0, Number(amountPaidNow.toFixed(2)));
        const updates = new Map<string, Partial<ProstheticOrder>>();

        for (const order of candidates) {
          const price = typeof order.price === 'number' ? order.price : 0;
          const prevPaid = getOrderPaidAmount(order);
          const orderRemaining = Math.max(0, Number((price - prevPaid).toFixed(2)));
          const applied = Math.min(orderRemaining, remainingToAllocate);
          remainingToAllocate = Number((remainingToAllocate - applied).toFixed(2));

          const newPaid = Math.min(price, Number((prevPaid + applied).toFixed(2)));
          const newRemaining = Math.max(0, Number((price - newPaid).toFixed(2)));
          const paymentStatus: PaymentStatus =
            newRemaining <= 0.009 ? 'pago' : newPaid > 0.009 ? 'parcial' : 'a_receber';

          updates.set(order.id, {
            paidAmount: newPaid,
            paymentStatus,
            paidAt: applied > 0 ? paidDate : order.paidAt,
            dueDate: newRemaining > 0.009 ? nextDueDate || order.dueDate : undefined,
          });
        }

        return prev.map((o) => {
          const patch = updates.get(o.id);
          return patch ? { ...o, ...patch } : o;
        });
      });
    },
    []
  );

  const reopenOrderToProduction = useCallback((id: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'em_producao',
            }
          : o
      )
    );
  }, []);

  const deleteOrder = useCallback((id: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== id));
  }, []);

  const markDispatchNotified = useCallback(
    (id: string, target: 'clinic' | 'courier') => {
      const nowIso = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id
            ? {
                ...o,
                clinicNotifiedAt: target === 'clinic' ? nowIso : o.clinicNotifiedAt,
                courierNotifiedAt: target === 'courier' ? nowIso : o.courierNotifiedAt,
              }
            : o
        )
      );
    },
    []
  );

  const saveClinic = useCallback((clinic: Omit<ClinicContact, 'id'> & { id?: string }) => {
    setClinics((prev) => {
      if (clinic.id) {
        return prev.map((c) => (c.id === clinic.id ? { ...c, ...clinic, id: c.id } : c));
      }
      return [...prev, { ...clinic, id: crypto.randomUUID() }];
    });
  }, []);

  const deleteClinic = useCallback((id: string) => {
    setClinics((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const saveCourier = useCallback((courier: Omit<CourierContact, 'id'> & { id?: string }) => {
    setCouriers((prev) => {
      let next = prev;
      if (courier.isDefault) {
        next = prev.map((c) => ({ ...c, isDefault: false }));
      }
      if (courier.id) {
        return next.map((c) => (c.id === courier.id ? { ...c, ...courier, id: c.id } : c));
      }
      return [
        ...next,
        {
          ...courier,
          id: crypto.randomUUID(),
          isDefault: courier.isDefault || next.length === 0,
        },
      ];
    });
  }, []);

  const deleteCourier = useCallback((id: string) => {
    setCouriers((prev) => {
      const filtered = prev.filter((c) => c.id !== id);
      if (filtered.length > 0 && !filtered.some((c) => c.isDefault)) {
        filtered[0] = { ...filtered[0], isDefault: true };
      }
      return filtered;
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<LabSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const findClinicPhone = useCallback(
    (clinicName: string): string | undefined => {
      const norm = clinicName.trim().toLowerCase();
      return clinics.find((c) => c.name.trim().toLowerCase() === norm)?.phone || undefined;
    },
    [clinics]
  );

  const defaultCourier = couriers.find((c) => c.isDefault) || couriers[0];

  return {
    workspaceLoaded,
    orders,
    clinics,
    couriers,
    defaultCourier,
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
  };
}
