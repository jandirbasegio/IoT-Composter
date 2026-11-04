import { StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../theme';
import type { Leitura } from '../types';
import { formatarHora } from '../utils/datas';
import { formatarDataHora, statusGas, statusTemperatura } from '../utils/status';

interface Props {
  leitura: Leitura;
  /** Em listas agrupadas por dia, a data já está no título do grupo. */
  somenteHora?: boolean;
}

export function LeituraItem({ leitura, somenteHora = false }: Props) {
  const temp = statusTemperatura(leitura.temperaturaComposteira);
  const gas = statusGas(leitura.gasAmoniaRaw);
  return (
    <View style={styles.linha}>
      <View style={[styles.ponto, { backgroundColor: temp.cor }]} />
      <View style={styles.corpo}>
        <Text style={styles.data}>
          {somenteHora ? formatarHora(leitura.dataHora) : formatarDataHora(leitura.dataHora)}
        </Text>
        <Text style={styles.detalhe}>
          Ambiente {leitura.temperaturaAmbiente.toFixed(1)}° · {leitura.umidadeAmbiente.toFixed(0)}% umid.
        </Text>
      </View>
      <View style={styles.valores}>
        <Text style={[styles.principal, { color: temp.cor }]}>{leitura.temperaturaComposteira.toFixed(1)}°C</Text>
        <Text style={[styles.gas, { color: gas.cor }]}>NH₃ {leitura.gasAmoniaRaw}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.superficie,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 8,
    ...shadow,
    elevation: 1,
  },
  ponto: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  corpo: { flex: 1 },
  data: { fontSize: 14, fontWeight: '700', color: colors.texto },
  detalhe: { fontSize: 12, color: colors.textoSuave, marginTop: 2 },
  valores: { alignItems: 'flex-end' },
  principal: { fontSize: 16, fontWeight: '800' },
  gas: { fontSize: 12, fontWeight: '600', marginTop: 2 },
});
