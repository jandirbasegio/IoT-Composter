import type { ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import type { Leitura } from '../types';
import { LeituraItem } from './LeituraItem';

interface Props {
  leituras: Leitura[];
  refreshing: boolean;
  onRefresh: () => void;
  header?: ReactElement;
}

export function HistoryList({ leituras, refreshing, onRefresh, header }: Props) {
  return (
    <FlatList
      data={leituras}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primaria} colors={[colors.primaria]} />
      }
      ListHeaderComponent={
        <View>
          {header}
          <Text style={styles.secao}>Últimas leituras</Text>
        </View>
      }
      ListEmptyComponent={<Text style={styles.vazio}>Nenhuma leitura anterior.</Text>}
      ListFooterComponent={
        leituras.length ? <Text style={styles.dica}>Leituras mais antigas ficam na aba Histórico.</Text> : null
      }
      renderItem={({ item }) => <LeituraItem leitura={item} />}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  secao: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.texto,
    marginTop: 28,
    marginBottom: 12,
    marginHorizontal: 16,
  },
  vazio: { textAlign: 'center', color: colors.textoSuave, marginTop: 8 },
  dica: { textAlign: 'center', color: colors.textoSuave, fontSize: 12, marginTop: 8 },
});
