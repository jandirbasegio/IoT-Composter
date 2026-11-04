import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AvisoConexao } from '../components/AvisoConexao';
import { FaseInfo } from '../components/FaseInfo';
import { buscarAnimaisDoCiclo, buscarCiclos, mensagemDeErro, motivoDaFalha } from '../services/api';
import { lerCiclosSalvos, salvarCiclos } from '../services/cache';
import { colors, shadow } from '../theme';
import type { Ciclo, LancamentoAnimal, StatusCiclo } from '../types';
import { formatarData, formatarPeso, previsaoTermino, rotuloAnimais } from '../utils/formato';
import { formatarDataHora } from '../utils/status';

const COR_STATUS: Record<StatusCiclo, string> = {
  ENCHIMENTO: colors.baixo,
  ATIVA: colors.normal,
  MATURACAO: colors.medio,
  CONCLUIDO: colors.textoSuave,
};
const ROTULO_STATUS: Record<StatusCiclo, string> = {
  ENCHIMENTO: 'Enchimento',
  ATIVA: 'Ativa',
  MATURACAO: 'Maturação',
  CONCLUIDO: 'Concluído',
};

function CicloItem({ ciclo }: { ciclo: Ciclo }) {
  const [aberto, setAberto] = useState(false);
  const [animais, setAnimais] = useState<LancamentoAnimal[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const cor = COR_STATUS[ciclo.status];
  const previsao = previsaoTermino(ciclo.dataFechamento, ciclo.diasEstimados);

  const alternar = async () => {
    const abrir = !aberto;
    setAberto(abrir);
    if (!abrir) return;
    try {
      setAnimais(await buscarAnimaisDoCiclo(ciclo.id));
      setErro(null);
    } catch (err) {
      setErro(mensagemDeErro(err));
    }
  };

  return (
    <Pressable style={styles.card} onPress={alternar}>
      <View style={styles.topo}>
        <Text style={styles.titulo}>Ciclo #{ciclo.id}</Text>
        <View style={styles.status}>
          <View style={[styles.chip, { backgroundColor: cor + '1F' }]}>
            <Text style={[styles.chipTexto, { color: cor }]}>{ROTULO_STATUS[ciclo.status]}</Text>
          </View>
          <FaseInfo
            status={ciclo.status}
            cor={cor}
            diasMaturacao={ciclo.diasEstimadosMaturacao}
            encerradoAntesDoPrazo={ciclo.encerradoAntesDoPrazo}
          />
        </View>
      </View>
      <Text style={styles.linha}>Início: {formatarDataHora(ciclo.dataInicio)}</Text>
      {ciclo.dataFechamento ? (
        <Text style={styles.linha}>
          {ciclo.diasEmAndamentoAoFechar
            ? `Compostando desde: ${formatarData(ciclo.dataFechamento)} (já em andamento ao fechar)`
            : `Fechamento: ${formatarDataHora(ciclo.dataFechamento)}`}
          {previsao ? ` · término previsto ${formatarData(previsao)}` : ''}
        </Text>
      ) : null}
      <Text style={styles.resumo}>
        {ciclo.totalAnimais ? `${rotuloAnimais(ciclo.totalAnimais)} · ${formatarPeso(ciclo.pesoTotalKg)}` : 'Sem animais'}
        {ciclo.diasEstimados ? ` · ${ciclo.diasEstimados} dias` : ''}
      </Text>

      {aberto ? (
        <View style={styles.detalhes}>
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          {!erro && animais === null ? <ActivityIndicator color={colors.primaria} /> : null}
          {animais?.length === 0 ? <Text style={styles.linha}>Nenhum lançamento.</Text> : null}
          {animais?.map((a) => (
            <View key={a.id} style={styles.lancamento}>
              <Text style={styles.lancamentoTexto}>
                {rotuloAnimais(a.quantidade)} × {formatarPeso(a.pesoKg)}
              </Text>
              <Text style={styles.lancamentoData}>{formatarDataHora(a.dataAdicao)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

export function CiclosScreen({ ativa }: { ativa: boolean }) {
  const [ciclos, setCiclos] = useState<Ciclo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [doAparelho, setDoAparelho] = useState(false);
  const respondeu = useRef(false);

  // O estado só muda nos callbacks da resposta, nunca na hora da chamada: assim o efeito que
  // dispara a primeira busca não provoca uma renderização extra em cascata.
  const carregar = useCallback(
    () =>
      buscarCiclos().then(
        (lista) => {
          respondeu.current = true;
          setCiclos(lista);
          setFalha(null);
          setDoAparelho(false);
          void salvarCiclos(lista);
        },
        async (err: unknown) => {
          setFalha(motivoDaFalha(err));
          if (respondeu.current) return; // já há dados da API na tela
          // Sem a API desde que o app abriu: mostra a última lista que ficou salva no aparelho.
          const salvo = await lerCiclosSalvos();
          if (salvo && !respondeu.current) {
            setCiclos(salvo.dados);
            setDoAparelho(true);
          }
        },
      ),
    [],
  );

  // Recarrega sempre que a aba é aberta, para refletir o que mudou no painel.
  useEffect(() => {
    if (ativa) void carregar().finally(() => setLoading(false));
  }, [ativa, carregar]);

  const atualizar = async () => {
    setRefreshing(true);
    await carregar();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.tela}>
      <FlatList
        data={ciclos}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={styles.lista}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={atualizar} tintColor={colors.primaria} colors={[colors.primaria]} />
        }
        ListHeaderComponent={
          <View>
            <AvisoConexao
              motivo={falha}
              detalhe={doAparelho ? 'mostrando os ciclos salvos no aparelho' : undefined}
              style={styles.aviso}
            />
            <Text style={styles.cabecalho}>Ciclos</Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.primaria} style={styles.carregando} />
          ) : (
            <Text style={styles.vazio}>
              {falha ? 'Não foi possível carregar os ciclos.' : 'Nenhum ciclo registrado ainda.'}
            </Text>
          )
        }
        renderItem={({ item }) => <CicloItem ciclo={item} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.fundo },
  lista: {
    paddingHorizontal: 16,
    paddingTop: (Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0) + 16,
    paddingBottom: 32,
    gap: 12,
  },
  aviso: { marginBottom: 8 },
  cabecalho: { fontSize: 26, fontWeight: '800', color: colors.texto, marginBottom: 8 },
  card: { backgroundColor: colors.superficie, borderRadius: 20, padding: 16, ...shadow },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titulo: { fontSize: 16, fontWeight: '800', color: colors.texto },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  chipTexto: { fontSize: 12, fontWeight: '700' },
  linha: { fontSize: 13, color: colors.textoSuave, marginTop: 6 },
  resumo: { fontSize: 14, fontWeight: '700', color: colors.texto, marginTop: 10 },
  detalhes: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.borda, gap: 8 },
  lancamento: { flexDirection: 'row', justifyContent: 'space-between' },
  lancamentoTexto: { fontSize: 14, fontWeight: '600', color: colors.texto },
  lancamentoData: { fontSize: 12, color: colors.textoSuave },
  erro: { backgroundColor: '#FDECEA', color: '#B71C1C', padding: 12, borderRadius: 14, marginBottom: 8 },
  vazio: { textAlign: 'center', color: colors.textoSuave, marginTop: 24 },
  carregando: { marginTop: 24 },
});
