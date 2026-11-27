import type { ResultSetHeader } from 'mysql2';
import { pool } from '../config/db.js';
import {
  ANTI_SPAM_HORAS,
  JANELA_AQUECIMENTO_DIAS,
  MATURACAO_DELTA_REATIVACAO_C,
  TEMP_COMBUSTAO_C,
} from '../config/regras.js';
import { enviarPush } from '../utils/expoPush.js';
import { nivelGas } from '../utils/gas.js';
import type { Leitura } from './leituraService.js';
import { listarTokens } from './tokenService.js';

export type NivelAlerta = 'BAIXO' | 'MEDIO' | 'CRITICO';
/** Cada tipo tem seu próprio relógio de anti-spam no ciclo. */
export type TipoAlerta = 'TEMPERATURA' | 'AMONIA';

export interface Alerta {
  codigo: string;
  tipo: TipoAlerta;
  nivel: NivelAlerta;
  title: string;
  body: string;
  /** Emergências furam o anti-spam e não consomem o intervalo dos demais alertas. */
  ignoraAntiSpam?: boolean;
}

export interface ContextoAvaliacao {
  /** Fase do ciclo: as regras de temperatura são diferentes em cada uma. */
  status: 'ATIVA' | 'MATURACAO';
  /** Tempo desde o fechamento da célula (início da fase ATIVA). */
  segundosDesdeFechamento: number;
}

const SEGUNDOS_DIA = 24 * 60 * 60;

// Nomes fixos (nunca vêm do usuário), por isso podem ser interpolados no SQL.
const COLUNA_ANTI_SPAM: Record<TipoAlerta, string> = {
  TEMPERATURA: 'ultimo_alerta_temperatura',
  AMONIA: 'ultimo_alerta_amonia',
};

/** Regras técnicas (DS18B20 e MQ-135). Função pura: não acessa banco nem rede. */
export function avaliarLeitura(l: Leitura, ctx: ContextoAvaliacao): Alerta[] {
  const alertas: Alerta[] = [];
  const temp = l.temperatura_composteira;
  const gas = l.gas_amonia_raw;
  const aquecida = ctx.segundosDesdeFechamento > JANELA_AQUECIMENTO_DIAS * SEGUNDOS_DIA;

  if (temp === null) {
    // Sensor da leira sem leitura: nenhuma regra de temperatura até ele voltar a medir.
  } else if (temp > TEMP_COMBUSTAO_C) {
    // GLOBAL: vale em qualquer fase e sobrescreve as regras de temperatura de cada uma (na
    // ATIVA substitui o superaquecimento; na MATURACAO, a reativação). Ignora o anti-spam.
    alertas.push({
      codigo: 'TEMP_COMBUSTAO',
      tipo: 'TEMPERATURA',
      nivel: 'CRITICO',
      ignoraAntiSpam: true,
      title: 'Alerta Crítico: Combustão Espontânea!',
      body: 'Risco de Combustão Espontânea! Desmonte a leira imediatamente e adicione água!',
    });
  } else if (ctx.status === 'MATURACAO') {
    // Na maturação as demais regras de temperatura da fase ATIVA não valem: a leira deve estar
    // esfriando. O único sinal é ela voltar a aquecer em relação ao ambiente.
    // Sem a temperatura do ar (DHT22 sem leitura) não há com o que comparar.
    const ar = l.temperatura_ambiente;
    if (ar !== null && temp - ar >= MATURACAO_DELTA_REATIVACAO_C) {
      alertas.push({
        codigo: 'MATURACAO_REATIVADA',
        tipo: 'TEMPERATURA',
        nivel: 'MEDIO',
        title: 'Atenção: Composto Reativado',
        body: 'A leira em maturação voltou a aquecer. O processo de decomposição ainda não terminou.',
      });
    }
  } else if (temp > 70) {
    alertas.push({
      codigo: 'TEMP_CRITICA',
      tipo: 'TEMPERATURA',
      nivel: 'CRITICO',
      title: 'Alerta Crítico: Superaquecimento!',
      body: 'Temperatura acima de 70°C! Revire a leira imediatamente para dissipar o calor, aerar e evitar a morte dos microrganismos.',
    });
  } else if (temp > 65) {
    // > 65 e <= 70: sem lacuna entre o limite de 65 °C do texto do app e o alerta.
    alertas.push({
      codigo: 'TEMP_ELEVADA',
      tipo: 'TEMPERATURA',
      nivel: 'MEDIO',
      title: 'Atenção: Temperatura Elevada',
      body: 'A atividade bacteriana está muito alta. Monitore para evitar superaquecimento.',
    });
  } else if (temp < 40 && aquecida) {
    // Só depois da janela de aquecimento: logo após fechar, a leira ainda está subindo.
    alertas.push({
      codigo: 'TEMP_BAIXA',
      tipo: 'TEMPERATURA',
      nivel: 'BAIXO',
      title: 'Temperatura Baixa',
      body: 'A composteira esfriou (< 40°C). Verifique a umidade, adicione água se necessário ou revolva a leira para reativar as bactérias.',
    });
  }

  // Faixas em GAS_NIVEIS (regras.ts). Sem leitura (null), nenhuma regra de gás.
  const nivel = gas === null ? null : nivelGas(gas);
  if (nivel === 'CRITICO') {
    alertas.push({
      codigo: 'GAS_CRITICO',
      tipo: 'AMONIA',
      nivel: 'CRITICO',
      title: 'Alerta Crítico: Decomposição Anaeróbica!',
      body: 'Alto nível de gases! A leira compactou. Revire completamente para oxigenar e incorpore mais serragem à mistura.',
    });
  } else if (nivel === 'MEDIO') {
    alertas.push({
      codigo: 'GAS_MEDIO',
      tipo: 'AMONIA',
      nivel: 'MEDIO',
      title: 'Atenção: Fuga de Amônia',
      body: 'Início de odores detectado. Adicione 10 a 15cm de serragem seca sobre a leira para reforçar o biofiltro.',
    });
  }

  return alertas;
}

/**
 * Reserva, de forma atômica no banco, o direito de enviar um alerta deste tipo para o ciclo.
 * Duas leituras simultâneas não disparam o mesmo alerta duas vezes: só uma consegue o UPDATE.
 */
async function reservarEnvio(cicloId: number, tipo: TipoAlerta): Promise<boolean> {
  const coluna = COLUNA_ANTI_SPAM[tipo];
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE ciclos_compostagem
        SET ${coluna} = NOW()
      WHERE id = ? AND status IN ('ATIVA', 'MATURACAO')
        AND (${coluna} IS NULL OR ${coluna} <= NOW() - INTERVAL ${ANTI_SPAM_HORAS} HOUR)`,
    [cicloId],
  );
  return result.affectedRows === 1;
}

/** Avalia a leitura de um ciclo ATIVA ou MATURACAO e dispara os pushes devidos. Chamar sem await (fire-and-forget). */
export async function processarAlertas(
  leitura: Leitura,
  cicloId: number,
  ctx: ContextoAvaliacao,
): Promise<void> {
  const alertas = avaliarLeitura(leitura, ctx);
  if (alertas.length === 0) return;

  const tokens = await listarTokens();
  for (const alerta of alertas) {
    try {
      if (!alerta.ignoraAntiSpam && !(await reservarEnvio(cicloId, alerta.tipo))) continue;
      await enviarPush(tokens, {
        title: alerta.title,
        body: alerta.body,
        data: {
          codigo: alerta.codigo,
          nivel: alerta.nivel,
          composteira_id: leitura.composteira_id,
          ciclo_id: cicloId,
          temperatura_composteira: leitura.temperatura_composteira,
          gas_amonia_raw: leitura.gas_amonia_raw,
        },
      });
    } catch (err) {
      // Um alerta com falha não pode impedir os demais.
      console.error(`Falha ao processar alerta ${alerta.codigo}:`, err);
    }
  }
}
