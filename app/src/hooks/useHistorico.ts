import { useCallback, useEffect, useRef, useState } from 'react';
import { buscarLeiturasDoPeriodo, motivoDaFalha } from '../services/api';
import { lerLeiturasSalvas } from '../services/cache';
import type { Leitura } from '../types';

const POR_PAGINA = 100;
const NENHUMA: Leitura[] = []; // referência fixa, para não recriar o callback a cada render

export interface Periodo {
  /** Meia-noite do primeiro dia. */
  de: Date;
  /** Meia-noite do dia seguinte ao último (exclusivo). */
  ate: Date;
}

interface Resultado {
  leituras: Leitura[];
  /** Período a que as leituras pertencem. */
  chave: string | null;
  /** 'aparelho': a API está fora e são só as leituras que ficaram salvas no celular. */
  origem: 'api' | 'aparelho';
  temMais: boolean;
}

type Carregando = 'inicio' | 'atualizar' | 'mais' | null;

const chaveDe = (p: Periodo) => `${p.de.getTime()}-${p.ate.getTime()}`;

/** Leituras de um período, em páginas, da mais recente para a mais antiga. */
export function useHistorico(periodo: Periodo, ativa: boolean) {
  const [resultado, setResultado] = useState<Resultado>({
    leituras: [],
    chave: null,
    origem: 'api',
    temMais: false,
  });
  const [carregando, setCarregando] = useState<Carregando>(null);
  const [falha, setFalha] = useState<string | null>(null);
  // Cada busca ganha um número; a resposta de uma busca já substituída (o filtro mudou) é ignorada.
  const ultimaBusca = useRef(0);
  // Período que já foi carregado da API, para não recarregar a cada troca de aba.
  const carregado = useRef<string | null>(null);
  const chave = chaveDe(periodo);

  const buscar = useCallback(
    async (modo: Exclude<Carregando, null>, depoisDe?: Leitura) => {
      const id = ++ultimaBusca.current;
      setCarregando(modo);
      try {
        const pagina = await buscarLeiturasDoPeriodo(periodo.de, periodo.ate, POR_PAGINA, depoisDe);
        if (id !== ultimaBusca.current) return;
        if (modo !== 'mais') carregado.current = chave;
        setResultado((atual) => {
          const base = modo === 'mais' ? atual.leituras : [];
          const vistas = new Set(base.map((l) => l.id));
          const novas = pagina.filter((l) => !vistas.has(l.id));
          return {
            leituras: [...base, ...novas],
            chave,
            origem: 'api',
            // Página cheia indica que há mais; "nada novo" evita repetir a mesma página para sempre.
            temMais: pagina.length === POR_PAGINA && novas.length > 0,
          };
        });
        setFalha(null);
      } catch (err) {
        if (id !== ultimaBusca.current) return;
        setFalha(motivoDaFalha(err));
        if (modo === 'mais') return; // mantém o que já foi carregado
        const salvo = await lerLeiturasSalvas();
        if (id !== ultimaBusca.current) return;
        setResultado((atual) => {
          // O mesmo período já veio da API: é mais completo que o cache, então fica.
          if (atual.chave === chave && atual.origem === 'api') return atual;
          const noPeriodo = (salvo?.dados ?? []).filter((l) => l.dataHora >= periodo.de && l.dataHora < periodo.ate);
          return { leituras: noPeriodo, chave, origem: 'aparelho', temMais: false };
        });
      } finally {
        if (id === ultimaBusca.current) setCarregando(null);
      }
    },
    [periodo, chave],
  );

  // Busca quando a aba é aberta pela primeira vez e quando o período muda.
  useEffect(() => {
    if (ativa && carregado.current !== chave) void buscar('inicio');
  }, [ativa, chave, buscar]);

  const atualizar = useCallback(() => void buscar('atualizar'), [buscar]);

  // Enquanto o novo período carrega, não mostra (nem pagina a partir de) leituras do período anterior.
  const doPeriodo = resultado.chave === chave;
  const leituras = doPeriodo ? resultado.leituras : NENHUMA;
  const temMais = doPeriodo && resultado.temMais;

  const carregarMais = useCallback(() => {
    const ultima = leituras[leituras.length - 1];
    if (!temMais || carregando || !ultima) return;
    void buscar('mais', ultima);
  }, [buscar, carregando, leituras, temMais]);

  return {
    /** false até a primeira resposta (ou o cache) do período atual chegar. */
    pronto: doPeriodo,
    leituras,
    temMais,
    doAparelho: doPeriodo && resultado.origem === 'aparelho',
    carregando,
    falha,
    atualizar,
    carregarMais,
  };
}
