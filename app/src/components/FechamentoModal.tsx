import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme';
import { formatarDia, somarDias } from '../utils/datas';

interface Props {
  visivel: boolean;
  /** Duração estimada da fase ativa (fórmula da Embrapa), se já calculada. */
  diasEstimados: number | null;
  onCancelar: () => void;
  /** `diasEmAndamento` ausente = compostagem nova (a contagem começa agora). */
  onConfirmar: (diasEmAndamento?: number) => void;
}

type Tipo = 'nova' | 'andamento';

// Mesmos limites da API.
const DIAS_MIN = 1;
const DIAS_MAX = 365;

/** Pergunta, ao fechar a célula, se a compostagem é nova ou já estava em andamento (e há quantos dias). */
export function FechamentoModal({ visivel, onCancelar, ...resto }: Props) {
  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onCancelar}>
      {/* Montado só quando aberto: cada abertura começa sem nada escolhido. */}
      {visivel ? <Conteudo onCancelar={onCancelar} {...resto} /> : null}
    </Modal>
  );
}

function Conteudo({ diasEstimados, onCancelar, onConfirmar }: Omit<Props, 'visivel'>) {
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [texto, setTexto] = useState('');
  const dias = Number(texto);
  const diasValidos = texto !== '' && Number.isInteger(dias) && dias >= DIAS_MIN && dias <= DIAS_MAX;
  const pronto = tipo === 'nova' || (tipo === 'andamento' && diasValidos);

  const confirmar = () => {
    if (!pronto) return;
    onConfirmar(tipo === 'andamento' ? dias : undefined);
  };

  const opcao = (valor: Tipo, titulo: string, descricao: string) => {
    const marcada = tipo === valor;
    return (
      <Pressable style={[styles.opcao, marcada && styles.opcaoMarcada]} onPress={() => setTipo(valor)}>
        <View style={[styles.radio, marcada && styles.radioMarcado]}>
          {marcada ? <View style={styles.radioPonto} /> : null}
        </View>
        <View style={styles.opcaoTextos}>
          <Text style={styles.opcaoTitulo}>{titulo}</Text>
          <Text style={styles.opcaoDescricao}>{descricao}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    // Sobe a caixa quando o teclado abre e permite rolar em telas pequenas, para o botão não sumir.
    <KeyboardAvoidingView style={styles.fundo} behavior="padding">
      <ScrollView contentContainerStyle={styles.centro} keyboardShouldPersistTaps="handled">
        <View style={styles.caixa}>
          <Text style={styles.titulo}>Fechar célula</Text>
          <Text style={styles.ajuda}>Depois de fechada, não será possível adicionar animais. Essa compostagem é:</Text>

          <View style={styles.opcoes}>
            {opcao('nova', 'Nova', 'A célula está sendo fechada agora. A contagem dos dias começa hoje.')}
            {opcao(
              'andamento',
              'Já em andamento',
              'A leira já estava compostando antes de usar o app. Informe há quantos dias.',
            )}
          </View>

          {tipo === 'andamento' ? (
            <>
              <Text style={styles.rotulo}>Dias de compostagem até hoje</Text>
              <TextInput
                style={styles.input}
                value={texto}
                onChangeText={(t) => setTexto(t.replace(/[^0-9]/g, ''))}
                placeholder="Ex.: 14"
                placeholderTextColor={colors.textoSuave}
                keyboardType="number-pad"
                maxLength={3}
                autoFocus
              />
              <Text style={[styles.dica, texto !== '' && !diasValidos && styles.dicaErro]}>
                {texto === ''
                  ? 'Conte a partir do dia em que a leira foi fechada.'
                  : diasValidos
                    ? `A célula será registrada como fechada em ${formatarDia(somarDias(new Date(), -dias))}. ` +
                      `A previsão de término e o prazo de segurança contam esses ${dias} dias; o selo ` +
                      'sanitário continua exigindo 72 h de leituras acima de 55 °C.' +
                      (diasEstimados ? ` Duração estimada deste ciclo: ${diasEstimados} dias.` : '')
                    : `Informe um número inteiro entre ${DIAS_MIN} e ${DIAS_MAX}.`}
              </Text>
            </>
          ) : null}

          <View style={styles.botoes}>
            <Pressable style={[styles.botao, styles.secundario]} onPress={onCancelar}>
              <Text style={styles.textoSecundario}>Cancelar</Text>
            </Pressable>
            <Pressable
              style={[styles.botao, styles.primario, !pronto && styles.desabilitado]}
              onPress={confirmar}
              disabled={!pronto}
            >
              <Text style={styles.textoPrimario}>Fechar célula</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: '#000A' },
  centro: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  caixa: { backgroundColor: colors.superficie, borderRadius: 24, padding: 24 },
  titulo: { fontSize: 20, fontWeight: '800', color: colors.texto },
  ajuda: { fontSize: 14, color: colors.textoSuave, marginTop: 6, marginBottom: 14, lineHeight: 20 },
  opcoes: { gap: 10 },
  opcao: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.borda,
    backgroundColor: colors.superficie,
  },
  opcaoMarcada: { borderColor: colors.primaria, backgroundColor: colors.primaria + '0F' },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textoSuave,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  radioMarcado: { borderColor: colors.primaria },
  radioPonto: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primaria },
  opcaoTextos: { flex: 1 },
  opcaoTitulo: { fontSize: 15, fontWeight: '700', color: colors.texto },
  opcaoDescricao: { fontSize: 12, color: colors.textoSuave, marginTop: 2, lineHeight: 17 },
  rotulo: { fontSize: 12, fontWeight: '600', color: colors.textoSuave, marginTop: 18, marginBottom: 6 },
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
