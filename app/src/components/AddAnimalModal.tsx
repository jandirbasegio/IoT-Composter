import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme';
import { formatarPeso, rotuloAnimais } from '../utils/formato';

interface Props {
  visivel: boolean;
  onCancelar: () => void;
  onConfirmar: (pesoKg: number, quantidade: number) => void;
}

export function AddAnimalModal({ visivel, onCancelar, onConfirmar }: Props) {
  const [texto, setTexto] = useState('');
  const [qtdTexto, setQtdTexto] = useState('1');
  const peso = Number(texto.replace(',', '.'));
  const quantidade = Number(qtdTexto);
  const pesoValido = Number.isFinite(peso) && peso > 0 && peso <= 1000;
  const qtdValida = Number.isInteger(quantidade) && quantidade >= 1 && quantidade <= 1000;
  const valido = pesoValido && qtdValida;

  const limpar = () => {
    setTexto('');
    setQtdTexto('1');
  };

  const confirmar = () => {
    if (!valido) return;
    onConfirmar(peso, quantidade);
    limpar();
  };

  const cancelar = () => {
    limpar();
    onCancelar();
  };

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={cancelar}>
      <View style={styles.fundo}>
        <View style={styles.caixa}>
          <Text style={styles.titulo}>Adicionar animais</Text>
          <Text style={styles.ajuda}>
            Informe quantos animais e o peso aproximado de cada um. Não precisa lançar um por um. O tempo de
            compostagem é calculado pelo maior animal da leira.
          </Text>

          <Text style={styles.rotulo}>Quantidade de animais</Text>
          <TextInput
            style={styles.input}
            value={qtdTexto}
            onChangeText={(t) => setQtdTexto(t.replace(/[^0-9]/g, ''))}
            placeholder="Ex.: 20"
            placeholderTextColor={colors.textoSuave}
            keyboardType="number-pad"
            maxLength={4}
            autoFocus
          />

          <Text style={[styles.rotulo, styles.espaco]}>Peso aproximado de cada um (kg)</Text>
          <TextInput
            style={styles.input}
            value={texto}
            onChangeText={setTexto}
            placeholder="Ex.: 150"
            placeholderTextColor={colors.textoSuave}
            keyboardType="decimal-pad"
          />

          {valido ? (
            <Text style={styles.resumo}>
              {rotuloAnimais(quantidade)} × {formatarPeso(peso)} = {formatarPeso(quantidade * peso)} no total
            </Text>
          ) : null}

          <View style={styles.botoes}>
            <Pressable style={[styles.botao, styles.secundario]} onPress={cancelar}>
              <Text style={styles.textoSecundario}>Cancelar</Text>
            </Pressable>
            <Pressable
              style={[styles.botao, styles.primario, !valido && styles.desabilitado]}
              onPress={confirmar}
              disabled={!valido}
            >
              <Text style={styles.textoPrimario}>Adicionar</Text>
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
  ajuda: { fontSize: 13, color: colors.textoSuave, marginTop: 6, marginBottom: 18, lineHeight: 18 },
  rotulo: { fontSize: 12, fontWeight: '600', color: colors.textoSuave, marginBottom: 6 },
  espaco: { marginTop: 14 },
  input: {
    backgroundColor: colors.fundo,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 24,
    fontWeight: '700',
    color: colors.texto,
  },
  resumo: { fontSize: 13, fontWeight: '600', color: colors.primariaEscura, marginTop: 12 },
  botoes: { flexDirection: 'row', gap: 12, marginTop: 22 },
  botao: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  primario: { backgroundColor: colors.primaria },
  secundario: { backgroundColor: colors.fundo },
  desabilitado: { opacity: 0.4 },
  textoPrimario: { color: '#fff', fontWeight: '700' },
  textoSecundario: { color: colors.texto, fontWeight: '700' },
});
