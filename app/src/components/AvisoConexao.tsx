import { type StyleProp, StyleSheet, Text, type TextStyle } from 'react-native';

interface Props {
  /** Motivo curto da falha (ex.: "Sem conexão com a API"); sem motivo, nada é exibido. */
  motivo: string | null;
  /** Complemento opcional, ex.: de quando são os dados exibidos. */
  detalhe?: string;
  style?: StyleProp<TextStyle>;
}

/** Aviso discreto no topo da tela: os dados continuam visíveis, só ficam marcados como antigos. */
export function AvisoConexao({ motivo, detalhe, style }: Props) {
  if (!motivo) return null;
  return (
    <Text style={[styles.aviso, style]} numberOfLines={2}>
      ⚠ {motivo}
      {detalhe ? ` · ${detalhe}` : ''}
    </Text>
  );
}

const styles = StyleSheet.create({
  aviso: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF3E0',
    color: '#9A4D00',
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
