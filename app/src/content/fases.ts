import type { StatusCiclo } from '../types';

export interface SecaoFase {
  rotulo: string;
  texto: string;
  /** "alerta" destaca a seção (vermelho + ⚠️): usado quando o ciclo foi encerrado antes do prazo. */
  tom?: 'alerta';
}

export interface InfoFase {
  titulo: string;
  secoes: SecaoFase[];
}

interface Opcoes {
  /** Prazo da cura definido pelo produtor (padrão 30). Só usado na maturação. */
  diasMaturacao?: number;
  /** Só na fase concluída: true = encerrado antes do prazo, false = no prazo, null = sem registro. */
  encerradoAntesDoPrazo?: boolean | null;
}

const AVISO_ENCERRADO_ANTES_DO_PRAZO =
  '⚠️ ATENÇÃO: Este ciclo foi encerrado manualmente antes da conclusão do prazo de maturação. ' +
  'O composto pode estar instável (risco de fitotoxicidade) e pode não ter atingido os critérios ' +
  'de segurança sanitária.';

/** Textos didáticos de cada fase, para o treinamento de quem opera a composteira. */
export function infoDaFase(
  status: StatusCiclo,
  { diasMaturacao = 30, encerradoAntesDoPrazo = null }: Opcoes = {},
): InfoFase {
  switch (status) {
    case 'ENCHIMENTO':
      return {
        titulo: 'Fase de Enchimento (célula aberta)',
        secoes: [
          {
            rotulo: 'O que é',
            texto: 'Fase inicial onde a composteira recebe carcaças e maravalha.',
          },
          {
            rotulo: 'Regras',
            texto:
              'Você pode adicionar novos animais a qualquer momento. Certifique-se de cobrir cada carcaça com uma boa camada de maravalha para evitar moscas e odores.',
          },
          {
            rotulo: 'Próximo passo',
            texto:
              'Quando a célula atingir sua capacidade física máxima, feche-a no aplicativo para iniciar o processo de tratamento térmico.',
          },
        ],
      };
    case 'ATIVA':
      return {
        titulo: 'Fase Ativa (termofílica)',
        secoes: [
          {
            rotulo: 'O que é',
            texto:
              'O coração da compostagem. As bactérias estão "cozinhando" a matéria orgânica em altas temperaturas (idealmente entre 55°C e 65°C) para decompor as carcaças e eliminar patógenos.',
          },
          {
            rotulo: 'Regras',
            texto:
              'NÃO adicione novos animais. Isso contaminaria a leira. O aplicativo monitorará os gases e a temperatura, avisando se a leira esfriar, ou se ultrapassar os 65°C, o que já indica risco de superaquecimento e exige atenção.',
          },
          {
            rotulo: 'Próximo passo',
            texto:
              'Aguardar a contagem de dias calculada pelo peso dos animais para garantir a segurança sanitária.',
          },
        ],
      };
    case 'MATURACAO':
      return {
        titulo: 'Fase de Maturação (cura)',
        secoes: [
          {
            rotulo: 'O que é',
            texto:
              'Fase de estabilização. A temperatura cai e se iguala ao ambiente. O cheiro de amônia desaparece e os fungos terminam de decompor a serragem.',
          },
          {
            rotulo: 'Regras',
            texto:
              `O composto deve descansar por cerca de ${diasMaturacao} dias. Se usado antes do tempo ` +
              '(composto "verde"), ele roubará nitrogênio do solo e poderá matar as plantas ' +
              '(fitotoxicidade). O sistema alertará se a leira voltar a esquentar de forma anormal.',
          },
          {
            rotulo: 'Próximo passo',
            texto:
              'Após o período de cura, o composto vira adubo seguro. O ciclo pode ser concluído e a célula esvaziada.',
          },
        ],
      };
    case 'CONCLUIDO': {
      // Transparência: um ciclo forçado não pode dizer que cumpriu os critérios de segurança.
      if (encerradoAntesDoPrazo === true) {
        return {
          titulo: 'Ciclo Concluído',
          secoes: [
            { rotulo: 'O que é', texto: AVISO_ENCERRADO_ANTES_DO_PRAZO, tom: 'alerta' },
            {
              rotulo: 'Ação',
              texto:
                'Avalie a estabilidade do composto antes de usá-lo na lavoura. A célula física está livre para ser esvaziada, limpa e iniciar um novo ciclo de enchimento.',
            },
          ],
        };
      }
      return {
        titulo: 'Ciclo Concluído',
        secoes: [
          {
            rotulo: 'O que é',
            texto:
              encerradoAntesDoPrazo === null
                ? 'Ciclo concluído antes do registro do prazo de maturação: não há dados para confirmar se os critérios de segurança agronômica e sanitária foram atingidos.'
                : 'O composto estabilizou e atingiu os critérios de segurança agronômica e sanitária.',
          },
          {
            rotulo: 'Ação',
            texto:
              encerradoAntesDoPrazo === null
                ? 'Avalie o composto antes de usá-lo na lavoura. A célula física está livre para ser esvaziada, limpa e iniciar um novo ciclo de enchimento.'
                : 'O adubo está liberado para uso agrícola. A célula física está livre para ser esvaziada, limpa e iniciar um novo ciclo de enchimento.',
          },
        ],
      };
    }
  }
}
