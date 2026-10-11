import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { infoDaFase } from '../content/fases';
import { colors, shadow } from '../theme';
import type { StatusCiclo } from '../types';

interface Props {
  status: StatusCiclo;
  /** Cor da fase (a mesma do chip de status). */
  cor: string;
  /** Prazo da cura definido pelo produtor; entra no texto da maturação. */
  diasMaturacao?: number;
  /** Na fase concluída, indica se o ciclo foi encerrado antes do prazo (muda o texto). */
  encerradoAntesDoPrazo?: boolean | null;
}

const NOMES: Record<StatusCiclo, string> = {
  ENCHIMENTO: 'Enchimento',
  ATIVA: 'Ativa',
  MATURACAO: 'Maturação',
  CONCLUIDO: 'Concluído',
};

/** Botão "?" que abre uma explicação didática da fase em um modal. */
export function FaseInfo({ status, cor, diasMaturacao, encerradoAntesDoPrazo }: Props) {
  const [aberto, setAberto] = useState(false);
  const info = infoDaFase(status, { diasMaturacao, encerradoAntesDoPrazo });
  const fechar = () => setAberto(false);

  return (
    <>
      <Pressable
        onPress={() => setAberto(true)}
        hitSlop={10}
        style={[styles.botaoInfo, { borderColor: cor }]}
        accessibilityRole="button"
        accessibilityLabel={`Saiba mais sobre a fase ${NOMES[status]}`}
      >
        <Text style={[styles.interrogacao, { color: cor }]}>?</Text>
      </Pressable>

      <Modal visible={aberto} transparent animationType="fade" onRequestClose={fechar}>
        <View style={styles.fundo}>
          {/* Toque fora da caixa também fecha. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={fechar}
            accessibilityRole="button"
            accessibilityLabel="Fechar explicação"
          />
          <View style={styles.caixa} accessibilityViewIsModal>
            <View style={[styles.faixa, { backgroundColor: cor }]} />
            <Text style={styles.titulo} accessibilityRole="header">
              {info.titulo}
            </Text>

            <ScrollView
              style={styles.rolagem}
              contentContainerStyle={styles.conteudo}
              showsVerticalScrollIndicator
            >
              {info.secoes.map((secao) => (
                <View key={secao.rotulo} style={[styles.secao, secao.tom === 'alerta' && styles.secaoAlerta]}>
                  <Text style={[styles.rotulo, secao.tom === 'alerta' && styles.rotuloAlerta]}>
                    {secao.rotulo}
                  </Text>
                  <Text
                    style={[styles.texto, secao.tom === 'alerta' && styles.textoAlerta]}
                    accessibilityRole={secao.tom === 'alerta' ? 'alert' : undefined}
                  >
                    {secao.texto}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <Pressable
              onPress={fechar}
              style={styles.fechar}
              accessibilityRole="button"
              accessibilityLabel="Fechar"
            >
              <Text style={styles.fecharTexto}>Entendi</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  botaoInfo: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  interrogacao: { fontSize: 15, fontWeight: '800', lineHeight: 18 },
  fundo: { flex: 1, backgroundColor: '#000B', justifyContent: 'center', padding: 20 },
  caixa: {
    backgroundColor: colors.superficie,
    borderRadius: 24,
    padding: 22,
    paddingTop: 26,
    maxHeight: '85%',
    overflow: 'hidden',
    ...shadow,
  },
  faixa: { position: 'absolute', top: 0, left: 0, right: 0, height: 6 },
  titulo: { fontSize: 20, fontWeight: '800', color: colors.texto },
  rolagem: { marginTop: 14, flexGrow: 0 },
  conteudo: { gap: 16, paddingBottom: 4 },
  secao: { gap: 4 },
  rotulo: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primariaEscura,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  texto: { fontSize: 16, lineHeight: 23, color: colors.texto },
  // Alerta: texto vermelho escuro sobre fundo claro (contraste acima de 7:1) com borda de destaque.
  secaoAlerta: {
    backgroundColor: '#FDECEA',
    borderLeftWidth: 4,
    borderLeftColor: colors.critico,
    borderRadius: 12,
    padding: 12,
  },
  rotuloAlerta: { color: '#7F1D1D' },
  textoAlerta: { color: '#7F1D1D', fontWeight: '600' },
  fechar: {
    marginTop: 18,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: colors.primaria,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fecharTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
