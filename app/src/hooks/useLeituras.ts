import { useCallback, useEffect, useState } from 'react';
import { buscarLeituras } from '../services/api';
import type { Leitura } from '../types';

const INTERVALO_MS = 15000;

export function useLeituras() {
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      setLeituras(await buscarLeituras());
      setErro(null);
    } catch {
      setErro('NÃ£o foi possÃ­vel carregar as leituras. Verifique o IP da API e a rede.');
    }
  }, []);

  useEffect(() => {
    carregar().finally(() => setLoading(false));
  }, [carregar]);

  // Atualização automática para acompanhar a composteira sem puxar a tela.
  useEffect(() => {
    const timer = setInterval(carregar, INTERVALO_MS);
    return () => clearInterval(timer);
  }, [carregar]);

  const atualizar = useCallback(async () => {
    setRefreshing(true);
    await carregar();
    setRefreshing(false);
  }, [carregar]);

  return { leituras, loading, refreshing, erro, atualizar };
}
