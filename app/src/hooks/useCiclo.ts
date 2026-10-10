import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import {
  adicionarAnimal,
  buscarCicloAtual,
  fecharCelula,
  iniciarCiclo,
  iniciarMaturacao,
  lerPrazoNaoAtingido,
  mensagemDeErro,
} from '../services/api';
import type { Ciclo } from '../types';

export function useCiclo() {
  const [ciclo, setCiclo] = useState<Ciclo | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const recarregar = useCallback(async () => {
    try {
      setCiclo(await buscarCicloAtual());
    } catch {
      // Falha de rede já é sinalizada pelo carregamento das leituras.
    }
  }, []);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  /** Executa uma ação do ciclo, mostrando a mensagem da API em caso de erro. */
  const executar = useCallback(
    async (acao: () => Promise<unknown>) => {
      setOcupado(true);
      try {
        await acao();
        await recarregar();
        return true;
      } catch (err) {
        Alert.alert('Não foi possível concluir', mensagemDeErro(err));
        return false;
      } finally {
        setOcupado(false);
      }
    },
    [recarregar],
  );

  /**
   * Encerra a fase ativa. Antes do prazo de eliminação de patógenos a API recusa (403); o usuário
   * pode então assumir o risco e encerrar mesmo assim (force).
   */
  const maturar = useCallback(async () => {
    const tentar = async (force: boolean): Promise<void> => {
      setOcupado(true);
      try {
        await iniciarMaturacao(force);
        await recarregar();
      } catch (err) {
        const prazo = lerPrazoNaoAtingido(err);
        if (prazo) {
          const progresso = prazo.diasEstimados
            ? `

Decorridos: ${prazo.diasDecorridos} de ${prazo.diasEstimados} dias.`
            : '';
          Alert.alert('Prazo de segurança não atingido', `${prazo.mensagem}${progresso}`, [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Encerrar mesmo assim', style: 'destructive', onPress: () => void tentar(true) },
          ]);
        } else {
          Alert.alert('Não foi possível concluir', mensagemDeErro(err));
        }
      } finally {
        setOcupado(false);
      }
    };
    await tentar(false);
  }, [recarregar]);

  return {
    ciclo,
    ocupado,
    recarregar,
    iniciar: () => executar(iniciarCiclo),
    adicionar: (pesoKg: number, quantidade: number) =>
      executar(() => adicionarAnimal(pesoKg, quantidade)),
    fechar: () => executar(fecharCelula),
    maturar,
  };
}
