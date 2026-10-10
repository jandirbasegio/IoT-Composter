import { StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../theme';

interface Props {
  titulo: string;
  /** Valores em ordem cronológica (mais antigo primeiro). */
  valores: number[];
  unidade?: string;
  /** Cor de cada barra, conforme o nível de alerta do valor. */
  corDe: (valor: number) => string;
  formatar?: (valor: number) => string;
}

const ALTURA = 90;

export function TendenciaChart({ titulo, valores, unidade = '', corDe, formatar = String }: Props) {
  if (valores.length < 2) return null;
  const max = Math.max(...valores) * 1.1 || 1;
  const menor = Math.min(...valores);
  const maior = Math.max(...valores);

  return (
    <View style={styles.card}>
      <Text style={styles.titulo}>{titulo}</Text>
      <View style={styles.barras}>
        {valores.map((v, i) => (
          <View
            key={i}
            style={[styles.barra, { height: Math.max(4, (Math.max(v, 0) / max) * ALTURA), backgroundColor: corDe(v) }]}
          />
        ))}
      </View>
      <View style={styles.rodape}>
        <Text style={styles.legenda}>
          Mín. {formatar(menor)}
          {unidade}
        </Text>
        <Text style={styles.legenda}>Últimas {valores.length} leituras</Text>
        <Text style={styles.legenda}>
          Máx. {formatar(maior)}
          {unidade}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.superficie, borderRadius: 20, padding: 16, ...shadow },
  titulo: { fontSize: 14, fontWeight: '800', color: colors.texto, marginBottom: 12 },
  barras: { flexDirection: 'row', alignItems: 'flex-end', height: ALTURA, gap: 2 },
  barra: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  rodape: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  legenda: { fontSize: 11, color: colors.textoSuave },
});
