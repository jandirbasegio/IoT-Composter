import { API_PORT } from '../config';

/**
 * Aceita "192.168.0.15", "192.168.0.15:3000", "meu.dominio.org" ou "https://meu.dominio.org".
 * IP/localhost (ou host com porta) usa http e porta 3000 por padrão; domínio sem porta usa https.
 * Retorna a origem normalizada (sem /api) ou null se for inválido.
 */
export function normalizarEndereco(texto: string): string | null {
  const limpo = texto.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
  const esquema = /^(https?):\/\//i.exec(limpo);
  const resto = esquema ? limpo.slice(esquema[0].length) : limpo;

  const m = /^([A-Za-z0-9.-]+)(?::(\d{1,5}))?$/.exec(resto);
  if (!m) return null;
  const host = m[1] as string;
  const porta = m[2] ? Number(m[2]) : null;
  if (porta !== null && (porta < 1 || porta > 65535)) return null;

  const local = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.toLowerCase() === 'localhost';
  const protocolo = esquema ? (esquema[1] as string).toLowerCase() : local || porta !== null ? 'http' : 'https';
  const portaFinal = porta ?? (local ? API_PORT : null);
  return `${protocolo}://${host}${portaFinal !== null ? `:${portaFinal}` : ''}`;
}
