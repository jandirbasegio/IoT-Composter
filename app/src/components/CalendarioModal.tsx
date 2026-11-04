import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { MESES, inicioDoDia, mesmoDia } from '../utils/datas';

interface Props {
  visivel: boolean;
  titulo: string;
  valor: Date;
  /** Primeiro e último dia que podem ser escolhidos. */
  min?: Date;
  max?: Date;
  onCancelar: () => void;
  onEscolher: (dia: Date) => void;
}

const INICIAIS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/** Seletor de dia em JavaScript puro: funciona no Expo Go e no build atual, sem módulo nativo. */
export function CalendarioModal({ visivel, onCancelar, ...resto }: Props) {
  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onCancelar}>
      <Pressable style={styles.fundo} onPress={onCancelar}>
        {/* A key reinicia o mês exibido sempre que o calendário abre com outro valor. */}
        {visivel ? <Calendario key={resto.valor.getTime()} onCancelar={onCancelar} {...resto} /> : null}
      </Pressable>
    </Modal>
  );
}

function Calendario({ titulo, valor, min, max, onCancelar, onEscolher }: Omit<Props, 'visivel'>) {
  const [mes, setMes] = useState(() => new Date(valor.getFullYear(), valor.getMonth(), 1));
  const hoje = new Date();
  const primeiro = inicioDoDia(min ?? new Date(1970, 0, 1));
  const ultimo = inicioDoDia(max ?? new Date(9999, 0, 1));

  const anterior = new Date(mes.getFullYear(), mes.getMonth() - 1, 1);
  const seguinte = new Date(mes.getFullYear(), mes.getMonth() + 1, 1);
  // O mês anterior tem algum dia permitido se o último dia dele não for antes do mínimo.
  const podeVoltar = new Date(mes.getFullYear(), mes.getMonth(), 0) >= primeiro;
  const podeAvancar = seguinte <= ultimo;

  const totalDias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celulas: (Date | null)[] = [
    ...Array.from({ length: mes.getDay() }, () => null),
    ...Array.from({ length: totalDias }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1)),
  ];

  return (
    // onPress vazio impede que o toque dentro da caixa feche o calendário.
    <Pressable style={styles.caixa} onPress={() => {}}>
      <Text style={styles.titulo}>{titulo}</Text>

      <View style={styles.navegacao}>
        <Pressable
          style={[styles.seta, !podeVoltar && styles.off]}
          disabled={!podeVoltar}
          onPress={() => setMes(anterior)}
          hitSlop={8}
        >
          <Text style={styles.setaTexto}>‹</Text>
        </Pressable>
        <Text style={styles.mes}>
          {MESES[mes.getMonth()]} de {mes.getFullYear()}
        </Text>
        <Pressable
          style={[styles.seta, !podeAvancar && styles.off]}
          disabled={!podeAvancar}
          onPress={() => setMes(seguinte)}
          hitSlop={8}
        >
          <Text style={styles.setaTexto}>›</Text>
        </Pressable>
      </View>

      <View style={styles.grade}>
        {INICIAIS.map((d, i) => (
          <Text key={`s${i}`} style={styles.semana}>
            {d}
          </Text>
        ))}
        {celulas.map((dia, i) => {
          if (!dia) return <View key={`v${i}`} style={styles.celula} />;
          const permitido = dia >= primeiro && dia <= ultimo;
          const escolhido = mesmoDia(dia, valor);
          return (
            <Pressable
              key={dia.getDate()}
              style={styles.celula}
              disabled={!permitido}
              onPress={() => onEscolher(dia)}
            >
              <View
                style={[
                  styles.dia,
                  mesmoDia(dia, hoje) && styles.hoje,
                  escolhido && styles.escolhido,
                  !permitido && styles.off,
                ]}
              >
                <Text style={[styles.diaTexto, escolhido && styles.escolhidoTexto]}>{dia.getDate()}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Pressable style={styles.cancelar} onPress={onCancelar}>
        <Text style={styles.cancelarTexto}>Cancelar</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: '#000A', justifyContent: 'center', padding: 24 },
  caixa: { backgroundColor: colors.superficie, borderRadius: 24, padding: 20 },
  titulo: { fontSize: 18, fontWeight: '800', color: colors.texto },
  navegacao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 14 },
  seta: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.fundo, alignItems: 'center', justifyContent: 'center' },
  setaTexto: { fontSize: 22, fontWeight: '700', color: colors.texto, marginTop: -2 },
  mes: { fontSize: 15, fontWeight: '700', color: colors.texto, textTransform: 'capitalize' },
  grade: { flexDirection: 'row', flexWrap: 'wrap' },
  celula: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  semana: { width: `${100 / 7}%`, fontSize: 12, fontWeight: '700', color: colors.textoSuave, textAlign: 'center', paddingBottom: 6 },
  dia: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  diaTexto: { fontSize: 14, fontWeight: '600', color: colors.texto },
  hoje: { borderWidth: 1.5, borderColor: colors.primaria },
  escolhido: { backgroundColor: colors.primaria, borderColor: colors.primaria },
  escolhidoTexto: { color: '#fff', fontWeight: '800' },
  off: { opacity: 0.3 },
  cancelar: { marginTop: 12, paddingVertical: 12, borderRadius: 14, alignItems: 'center', backgroundColor: colors.fundo },
  cancelarTexto: { color: colors.texto, fontWeight: '700' },
});
