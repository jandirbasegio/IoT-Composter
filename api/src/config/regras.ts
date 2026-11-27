/** Constantes das regras agronômicas e sanitárias. Concentradas aqui para ajuste em um só lugar. */

export const COMPOSTEIRA_PADRAO_ID = 1;

// --- Alertas -----------------------------------------------------------------
/** Intervalo mínimo entre dois alertas do mesmo tipo (temperatura ou amônia) por ciclo. */
export const ANTI_SPAM_HORAS = 4;
/** "Temperatura baixa" só vale depois deste tempo desde o fechamento: a leira precisa esquentar. */
export const JANELA_AQUECIMENTO_DIAS = 5;
/** Acima disto há risco de combustão espontânea (alerta crítico, ignora o anti-spam). */
export const TEMP_COMBUSTAO_C = 80;

// --- Gás (MQ-135, valor bruto do ADC de 0 a 4095) -----------------------------------
/**
 * Faixas calibradas na leira: com bastante gás o sensor marca em média 140. Da mais alta para a
 * mais baixa, vale a primeira cujo mínimo o valor alcança; abaixo da última, DESPREZIVEL (sem
 * gás: o valor é salvo, mas não gera alerta). CRITICO e MEDIO disparam alerta. O app recebe o
 * nível pronto (campo gas_nivel), então mudar aqui não exige gerar o app de novo.
 */
export const GAS_NIVEIS = [
  { minRaw: 130, nivel: 'CRITICO' }, // extremamente alto: "Decomposição anaeróbica"
  { minRaw: 80, nivel: 'MEDIO' }, // médio: "Fuga de amônia"
  { minRaw: 40, nivel: 'BAIXO' }, // baixo: sem alerta
] as const;

// --- Leituras reenviadas (ESP32 guarda e reenvia depois de uma queda de internet) ---
/** Leituras mais antigas que isto não geram push (descrevem o passado). */
export const LEITURA_ALERTA_IDADE_MAX_MIN = 15;
/** Idade máxima aceita para uma leitura reenviada. */
export const LEITURA_IDADE_MAX_DIAS = 7;
/** Tolerância para o relógio do ESP32 estar à frente do servidor. */
export const LEITURA_FUTURO_TOLERANCIA_MIN = 5;
/** Máximo de leituras por envio em lote. */
export const LOTE_MAX_LEITURAS = 200;

// --- Sinal Wi-Fi (RSSI informado pelo ESP32) ----------------------------------
/** Faixa aceita para o RSSI em dBm. Fora dela (ex.: 0 sem conexão) o valor é descartado. */
export const WIFI_RSSI_MIN_DBM = -120;
export const WIFI_RSSI_MAX_DBM = -1;
/** Faixas de qualidade, da melhor para a pior: vale a primeira cujo mínimo o RSSI alcança. */
export const WIFI_RSSI_NIVEIS = [
  { minDbm: -50, qualidade: 'EXCELENTE' },
  { minDbm: -60, qualidade: 'BOA' },
  { minDbm: -70, qualidade: 'REGULAR' },
  { minDbm: -80, qualidade: 'FRACA' },
] as const;

// --- Compostagem em andamento ---------------------------------------------------
/** Limites para os dias que a leira já compostava quando a célula foi fechada no app. */
export const EM_ANDAMENTO_DIAS_MIN = 1;
export const EM_ANDAMENTO_DIAS_MAX = 365;

// --- Maturação -----------------------------------------------------------------
/** Prazo padrão da maturação (a coluna dias_estimados_maturacao nasce com este valor). */
export const MATURACAO_DIAS_PADRAO = 30;
/** Limites aceitos para o prazo de maturação informado pelo produtor. */
export const MATURACAO_DIAS_MIN = 1;
export const MATURACAO_DIAS_MAX = 365;
/** Em maturação, composteira este tanto de °C acima do ambiente indica que a leira reativou. */
export const MATURACAO_DELTA_REATIVACAO_C = 15;

// --- Selo sanitário (eliminação de patógenos) --------------------------------
export const PATOGENOS_TEMP_MIN_C = 55;
export const PATOGENOS_JANELA_HORAS = 72;
/**
 * Maior intervalo sem leitura aceito dentro da janela. Um buraco maior (ESP32 offline) não
 * comprova que a temperatura se manteve, então a janela não conta como "consecutiva".
 */
export const PATOGENOS_LACUNA_MAX_MIN = 60;
/** Não reavalia o selo a cada leitura (a consulta varre 72 h): no máximo uma vez por intervalo, por ciclo. */
export const PATOGENOS_VERIFICACAO_MIN = 10;
