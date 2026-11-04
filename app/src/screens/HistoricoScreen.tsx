import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AvisoConexao } from '../components/AvisoConexao';
import { CalendarioModal } from '../components/CalendarioModal';
import { LeituraItem } from '../components/LeituraItem';
import { type Periodo, useHistorico } from '../hooks/useHistorico';
import { colors, shadow } from '../theme';
import type { Leitura } from '../types';
import { formatarDia, inicioDoDia, mesmoDia, rotuloDoDia, somarDias } from '../utils/datas';

/** Dias inclusivos, contados a partir de hoje (0 = hoje, -1 = ontem). */
const ATALHOS = [
  { rotulo: 'Hoje', primeiro: 0, ultimo: 0 },
  { rotulo: 'Ontem', primeiro: -1, ultimo: -1 },
  { rotulo: '7 dias', primeiro: -6, ultimo: 0 },
  { rotulo: '30 dias', primeiro: -29, ultimo: 0 },
];

interface Dias {
  primeiro: Date;
  ultimo: Date;
}

function diasDoAtalho(a: (typeof ATALHOS)[number]): Dias {
  const hoje = inicioDoDia(new Date());
  return { primeiro: somarDias(hoje, a.primeiro), ultimo: somarDias(hoje, a.ultimo) };
}

interface Secao {
  key: string;
  titulo: string;
  data: Leitura[];
}

/** Agrupa por dia; as leituras já chegam da mais recente para a mais antiga. */
function agruparPorDia(leituras: Leitura[]): Secao[] {
  const secoes: Secao[] = [];
  for (const l of leituras) {
    const dia = inicioDoDia(l.dataHora);
    const key = String(dia.getTime());
    const atual = secoes[secoes.length - 1];
    if (atual?.key === key) atual.data.push(l);
    else secoes.push({ key, titulo: rotuloDoDia(dia), data: [l] });
  }
  return secoes;
}

export function HistoricoScreen({ ativa }: { ativa: boolean }) {
  const insets = useSafeAreaInsets();
  const [dias, setDias] = useState<Dias>(() => diasDoAtalho(ATALHOS[2]));
  const [escolhendo, setEscolhendo] = useState<'primeiro' | 'ultimo' | null>(null);
  const periodo = useMemo<Periodo>(() => ({ de: dias.primeiro, ate: somarDias(dias.ultimo, 1) }), [dias]);
  const { leituras, temMais, doAparelho, pronto, carregando, falha, atualizar, carregarMais } = useHistorico(
    periodo,
    ativa,
  );
  const secoes = useMemo(() => agruparPorDia(leituras), [leituras]);
  const hoje = inicioDoDia(new Date());

  const escolher = (dia: Date) => {
    // Escolher um início depois do fim (ou o contrário) arrasta a outra ponta junto.
    setDias((d) =>
      escolhendo === 'primeiro'
        ? { primeiro: dia, ultimo: dia > d.ultimo ? dia : d.ultimo }
        : { primeiro: dia < d.primeiro ? dia : d.primeiro, ultimo: dia },
    );
    setEscolhendo(null);
  };

  const resumo = leituras.length
    ? `${leituras.length} ${leituras.length === 1 ? 'leitura' : 'leituras'}${temMais ? ' · role para ver as mais antigas' : ''}`
    : null;

  const cabecalho = (
    <View style={styles.topo}>
      <AvisoConexao motivo={falha} detalhe={doAparelho ? 'mostrando só as leituras salvas no aparelho' : undefined} />
      <Text style={styles.titulo}>Histórico</Text>

      <View style={styles.card}>
        <View style={styles.atalhos}>
          {ATALHOS.map((a) => {
            const d = diasDoAtalho(a);
            const ativo = mesmoDia(d.primeiro, dias.primeiro) && mesmoDia(d.ultimo, dias.ultimo);
            return (
              <Pressable key={a.rotulo} style={[styles.chip, ativo && styles.chipAtivo]} onPress={() => setDias(d)}>
                <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{a.rotulo}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.campos}>
          <Pressable style={styles.campo} onPress={() => setEscolhendo('primeiro')}>
            <Text style={styles.campoRotulo}>De</Text>
            <Text style={styles.campoValor}>📅 {formatarDia(dias.primeiro)}</Text>
          </Pressable>
          <Pressable style={styles.campo} onPress={() => setEscolhendo('ultimo')}>
            <Text style={styles.campoRotulo}>Até</Text>
            <Text style={styles.campoValor}>📅 {formatarDia(dias.ultimo)}</Text>
          </Pressable>
        </View>
      </View>

      {resumo ? <Text style={styles.resumo}>{resumo}</Text> : null}
    </View>
  );

  const rodape =
    carregando === 'mais' ? (
      <ActivityIndicator color={colors.primaria} style={styles.espaco} />
    ) : temMais ? (
      <Pressable style={styles.mais} onPress={carregarMais}>
        <Text style={styles.maisTexto}>{falha ? 'Tentar de novo' : 'Carregar mais antigas'}</Text>
      </Pressable>
    ) : leituras.length && !doAparelho ? (
      <Text style={styles.fim}>Essas são todas as leituras do período.</Text>
    ) : null;

  return (
    <View style={styles.tela}>
      <SectionList
        sections={secoes}
        keyExtractor={(l) => String(l.id)}
        contentContainerStyle={[styles.lista, { paddingTop: insets.top + 16 }]}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={carregando === 'atualizar'}
            onRefresh={atualizar}
            tintColor={colors.primaria}
            colors={[colors.primaria]}
          />
        }
        ListHeaderComponent={cabecalho}
        renderSectionHeader={({ section }) => <Text style={styles.dia}>{section.titulo}</Text>}
        renderItem={({ item }) => <LeituraItem leitura={item} somenteHora />}
        ListEmptyComponent={
          carregando === 'inicio' || !pronto ? (
            <ActivityIndicator color={colors.primaria} style={styles.espaco} />
          ) : (
            <Text style={styles.vazio}>
              {doAparelho
                ? 'Nenhuma leitura deste período ficou salva no aparelho. Tente de novo quando a API voltar.'
                : 'Nenhuma leitura neste período.'}
            </Text>
          )
        }
        ListFooterComponent={rodape}
        // Sem conexão, a próxima página só é pedida pelo botão, para não insistir a cada rolagem.
        onEndReached={falha ? undefined : carregarMais}
        onEndReachedThreshold={0.5}
      />

      <CalendarioModal
        visivel={escolhendo !== null}
        titulo={escolhendo === 'primeiro' ? 'Primeiro dia' : 'Último dia'}
        valor={escolhendo === 'primeiro' ? dias.primeiro : dias.ultimo}
        max={hoje}
        onCancelar={() => setEscolhendo(null)}
        onEscolher={escolher}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.fundo },
  lista: { paddingBottom: 32 },
  topo: { paddingHorizontal: 16, gap: 12, marginBottom: 4 },
  titulo: { fontSize: 26, fontWeight: '800', color: colors.texto },
  card: { backgroundColor: colors.superficie, borderRadius: 20, padding: 16, gap: 14, ...shadow },
  atalhos: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, paddingVertical: 8, borderRadius: 12, alignItems: 'center', backgroundColor: colors.fundo },
  chipAtivo: { backgroundColor: colors.primaria },
  chipTexto: { fontSize: 13, fontWeight: '700', color: colors.texto },
  chipTextoAtivo: { color: '#fff' },
  campos: { flexDirection: 'row', gap: 10 },
  campo: { flex: 1, backgroundColor: colors.fundo, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  campoRotulo: { fontSize: 11, color: colors.textoSuave },
  campoValor: { fontSize: 15, fontWeight: '700', color: colors.texto, marginTop: 2 },
  resumo: { fontSize: 12, color: colors.textoSuave },
  dia: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.texto,
    marginTop: 18,
    marginBottom: 8,
    marginHorizontal: 16,
  },
  vazio: { textAlign: 'center', color: colors.textoSuave, marginTop: 24, marginHorizontal: 32, lineHeight: 19 },
  espaco: { marginTop: 24 },
  mais: {
    alignSelf: 'center',
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: colors.superficie,
  },
  maisTexto: { color: colors.primariaEscura, fontWeight: '700' },
  fim: { textAlign: 'center', color: colors.textoSuave, fontSize: 12, marginTop: 8 },
});
