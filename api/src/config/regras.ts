/** Constantes das regras agronômicas e sanitárias. Concentradas aqui para ajuste em um só lugar. */

export const COMPOSTEIRA_PADRAO_ID = 1;

// --- Alertas -----------------------------------------------------------------
/** Intervalo mínimo entre dois alertas do mesmo tipo (temperatura ou amônia) por ciclo. */
export const ANTI_SPAM_HORAS = 4;
/** "Temperatura baixa" só vale depois deste tempo desde o fechamento: a leira precisa esquentar. */
export const JANELA_AQUECIMENTO_DIAS = 5;
/** Acima disto há risco de combustão espontânea (alerta crítico, ignora o anti-spam). */
export const TEMP_COMBUSTAO_C = 80;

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
