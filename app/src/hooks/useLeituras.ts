import { useCallback, useEffect, useRef, useState } from 'react';
import { buscarLeituras, motivoDaFalha } from '../services/api';
import { lerLeiturasSalvas, salvarLeituras } from '../services/cache';
import type { Leitura } from '../types';

const INTERVALO_MS = 15000;

export function useLeituras() {
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  /** Motivo curto da última falha; null quando a API respondeu. */
  const [falha, setFalha] = useState<string | null>(null);
  /** Última vez que os dados exibidos vieram da API. */
  const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null);
  // Depois da primeira resposta da API, o cache (mais antigo) não pode sobrescrevê-la.
  const respondeu = useRef(false);

  // O estado só muda nos callbacks da resposta, nunca na hora da chamada: assim o efeito que
  // dispara a primeira busca não provoca uma renderização extra em cascata.
  const carregar = useCallback(
    () =>
      buscarLeituras().then(
        (novas) => {
          respondeu.current = true;
          setLeituras(novas);
          setAtualizadoEm(new Date());
          setFalha(null);
          void salvarLeituras(novas);
        },
        (err: unknown) => {
          // Mantém na tela as últimas leituras conhecidas; só avisa que estão desatualizadas.
          setFalha(motivoDaFalha(err));
        },
      ),
    [],
  );

  useEffect(() => {
    let ativo = true;
    // Mostra na hora o que ficou salvo no aparelho, sem esperar a API (que pode estar fora).
    void lerLeiturasSalvas().then((salvo) => {
      if (!ativo || !salvo?.dados.length || respondeu.current) return;
      setLeituras(salvo.dados);
      setAtualizadoEm(salvo.salvoEm);
      setLoading(false);
    });
    void carregar().finally(() => {
      if (ativo) setLoading(false);
    });
    return () => {
      ativo = false;
    };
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

  return { leituras, loading, refreshing, falha, atualizadoEm, atualizar };
}
