import React, { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { getUPPs } from '../services/api';

export interface UppInfo {
  id: string;
  claveUPP: string;
  nombre: string;
  municipio: string;
  estatusSanitario?: string;
  [key: string]: any;
}

interface UppContextType {
  misUpps: UppInfo[];
  selectedUppId: string | null;
  selectedUpp: UppInfo | null;
  setSelectedUppId: (id: string) => void;
  loading: boolean;
  refetch: () => void;
}

const UppContext = createContext<UppContextType>(null!);

export const useUpp = () => useContext(UppContext);

export const UppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [misUpps, setMisUpps] = useState<UppInfo[]>([]);
  const [selectedUppId, setSelectedUppIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const storageKey = user ? `siggan_upp_seleccionada_${user.id}` : null;

  const fetchUpps = useCallback(async () => {
    if (!user || user.rol !== 'PRODUCTOR') {
      setMisUpps([]);
      setSelectedUppIdState(null);
      return;
    }
    setLoading(true);
    try {
      const res = await getUPPs();
      const lista: UppInfo[] = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setMisUpps(lista);

      const key = `siggan_upp_seleccionada_${user.id}`;
      const saved = localStorage.getItem(key);
      const valido = saved && lista.some(u => u.id === saved);

      if (valido) {
        setSelectedUppIdState(saved);
      } else if (lista.length > 0) {
        setSelectedUppIdState(lista[0].id);
        localStorage.setItem(key, lista[0].id);
      } else {
        setSelectedUppIdState(null);
      }
    } catch {
      /* */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchUpps(); }, [fetchUpps]);

  const setSelectedUppId = (id: string) => {
    setSelectedUppIdState(id);
    if (storageKey) localStorage.setItem(storageKey, id);
  };

  const selectedUpp = misUpps.find(u => u.id === selectedUppId) || null;

  return (
    <UppContext.Provider value={{ misUpps, selectedUppId, selectedUpp, setSelectedUppId, loading, refetch: fetchUpps }}>
      {children}
    </UppContext.Provider>
  );
};
