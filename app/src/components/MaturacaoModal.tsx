import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme';

interface Props {
  visivel: boolean;
  onCancelar: () => void;
  onConfirmar: (diasEstimados: number) => void;
}

const DIAS_PADRAO = 30;
const DIAS_MIN = 1;
const DIAS_MAX = 365;

/** Pergunta o prazo da cura ao iniciar a maturação (Alert.prompt só existe no iOS). */
export function MaturacaoModal({ visivel, onCancelar, onConfirmar }: Props) {
  const [texto, setTexto] = useState(String(DIAS_PADRAO));
  const dias = Number(texto);
  const valido = Number.isInteger(dias) && dias >= DIAS_MIN && dias <= DIAS_MAX;

  const confirmar = () => {
    if (!valido) return;
    onConfirmar(dias);
    setTexto(String(DIAS_PADRAO));
  };

  const cancelar = () => {
    setTexto(String(DIAS_PADRAO));
    onCancelar();
  };

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={cancelar}>
      <View style={styles.fundo}>
        <View style={styles.caixa}>
          <Text style={styles.titulo}>Iniciar maturação</Text>
          <Text style={styles.ajuda}>Defina o período estimado para a cura do composto.</Text>

          <Text style={styles.rotulo}>Dias de maturação</Text>
          <TextInput
            style={styles.input}
            value={texto}
            onChangeText={(t) => setTexto(t.replace(/[^0-9]/g, ''))}
            placeholder={String(DIAS_PADRAO)}
            placeholderTextColor={colors.textoSuave}
            keyboardType="number-pad"
            maxLength={3}
            autoFocus
            selectTextOnFocus
          />
          <Text style={[styles.dica, !valido && styles.dicaErro]}>
            {valido
              ? 'Os alertas de temperatura da fase ativa serão desativados. A composteira continua ocupada até você esvaziá-la.'
              : `Informe um número inteiro entre ${DIAS_MIN} e ${DIAS_MAX}.`}
          </Text>

          <View style={styles.botoes}>
            <Pressable style={[styles.botao, styles.secundario]} onPress={cancelar}>
              <Text style={styles.textoSecundario}>Cancelar</Text>
            </Pressable>
            <Pressable
              style={[styles.botao, styles.primario, !valido && styles.desabilitado]}
              onPress={confirmar}
              disabled={!valido}
            >
              <Text style={styles.textoPrimario}>Iniciar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: '#000A', justifyContent: 'center', padding: 24 },
  caixa: { backgroundColor: colors.superficie, borderRadius: 24, padding: 24 },
  titulo: { fontSize: 20, fontWeight: '800', color: colors.texto },
  ajuda: { fontSize: 14, color: colors.textoSuave, marginTop: 6, marginBottom: 18, lineHeight: 20 },
  rotulo: { fontSize: 12, fontWeight: '600', color: colors.textoSuave, marginBottom: 6 },
  input: {
    backgroundColor: colors.fundo,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 24,
    fontWeight: '700',
    color: colors.texto,
  },
  dica: { fontSize: 12, color: colors.textoSuave, marginTop: 10, lineHeight: 17 },
  dicaErro: { color: colors.critico },
  botoes: { flexDirection: 'row', gap: 12, marginTop: 22 },
  botao: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  primario: { backgroundColor: colors.primaria },
  secundario: { backgroundColor: colors.fundo },
  desabilitado: { opacity: 0.4 },
  textoPrimario: { color: '#fff', fontWeight: '700' },
  textoSecundario: { color: colors.texto, fontWeight: '700' },
});
