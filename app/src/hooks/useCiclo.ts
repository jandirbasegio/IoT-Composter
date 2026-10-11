import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import {
  adicionarAnimal,
  buscarCicloAtual,
  esvaziarCelula,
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
   * Executa uma ação protegida por prazo. A API recusa (403) antes do prazo; o usuário pode então
   * assumir o risco e repetir com force.
   */
  const comTravaDePrazo = useCallback(
    async (titulo: string, acao: (force: boolean) => Promise<unknown>) => {
      const tentar = async (force: boolean): Promise<void> => {
        setOcupado(true);
        try {
          await acao(force);
          await recarregar();
        } catch (err) {
          const prazo = lerPrazoNaoAtingido(err);
          if (prazo) {
            const progresso = prazo.diasEstimados
              ? '\n\nDecorridos: ' + prazo.diasDecorridos + ' de ' + prazo.diasEstimados + ' dias.'
              : '';
            Alert.alert(titulo, prazo.mensagem + progresso, [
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
    },
    [recarregar],
  );

  const maturar = useCallback(
    (diasEstimadosMaturacao: number) =>
      comTravaDePrazo('Prazo de segurança não atingido', (force) =>
        iniciarMaturacao(force, diasEstimadosMaturacao),
      ),
    [comTravaDePrazo],
  );
  const esvaziar = useCallback(
    () => comTravaDePrazo('Maturação incompleta', esvaziarCelula),
    [comTravaDePrazo],
  );

  return {
    ciclo,
    ocupado,
    recarregar,
    iniciar: () => executar(iniciarCiclo),
    adicionar: (pesoKg: number, quantidade: number) =>
      executar(() => adicionarAnimal(pesoKg, quantidade)),
    fechar: () => executar(fecharCelula),
    maturar,
    esvaziar,
  };
}
