import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AddAnimalModal } from '../components/AddAnimalModal';
import { AvisoConexao } from '../components/AvisoConexao';
import { CicloPanel } from '../components/CicloPanel';
import { DashboardCard } from '../components/DashboardCard';
import { FechamentoModal } from '../components/FechamentoModal';
import { TendenciaChart } from '../components/TendenciaChart';
import { HistoryList } from '../components/HistoryList';
import { MaturacaoModal } from '../components/MaturacaoModal';
import { useCiclo } from '../hooks/useCiclo';
import { useLeituras } from '../hooks/useLeituras';
import { colors } from '../theme';
import {
  SEM_LEITURA,
  formatarDataHora,
  formatarSensor,
  statusGas,
  statusTemperatura,
  statusWifi,
} from '../utils/status';

export function DashboardScreen() {
  const { leituras, loading, refreshing, falha, atualizadoEm, atualizar } = useLeituras();
  const ciclo = useCiclo();
  const recarregarCiclo = ciclo.recarregar;
  const [modalAnimal, setModalAnimal] = useState(false);
  const [modalMaturacao, setModalMaturacao] = useState(false);
  const [modalFechamento, setModalFechamento] = useState(false);
  const [ultima, ...anteriores] = leituras;
  const cronologicas = [...leituras].reverse();

  // Quando a API volta, atualiza também o ciclo (que não é consultado a cada 15 s como as leituras).
  const estavaSemConexao = useRef(false);
  useEffect(() => {
    if (falha) estavaSemConexao.current = true;
    else if (estavaSemConexao.current) {
      estavaSemConexao.current = false;
      void recarregarCiclo();
    }
  }, [falha, recarregarCiclo]);

  const atualizarTudo = async () => {
    await Promise.all([atualizar(), ciclo.recarregar()]);
  };

  const confirmarEsvaziamento = () =>
    Alert.alert(
      'Esvaziar célula?',
      'O ciclo será concluído e a composteira ficará livre para um novo ciclo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Esvaziar', onPress: () => void ciclo.esvaziar() },
      ],
    );

  if (loading) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color={colors.primaria} />
      </View>
    );
  }

  const statusTemp = ultima ? statusTemperatura(ultima.temperaturaComposteira) : null;
  const statusAmonia = ultima ? statusGas(ultima) : null;
  // O nível do gás vem da API por leitura, então a cor de cada barra sai da leitura, não do valor.
  const coresGas = cronologicas.map((l) => statusGas(l).cor);
  const wifi = ultima?.wifiRssi != null && ultima.wifiQualidade ? statusWifi(ultima.wifiQualidade) : null;

  const header = (
    <View>
      <View style={styles.hero}>
        <AvisoConexao
          motivo={falha}
          detalhe={atualizadoEm ? `dados salvos em ${formatarDataHora(atualizadoEm)}` : undefined}
          style={styles.aviso}
        />
        <Text style={styles.heroTitulo}>Composter</Text>
        <Text style={styles.heroSub}>
          {ultima ? `Atualizado em ${formatarDataHora(ultima.dataHora)}` : 'Aguardando leituras do sensor'}
        </Text>
      </View>

      <View style={styles.conteudo}>
        <CicloPanel
          ciclo={ciclo.ciclo}
          ocupado={ciclo.ocupado}
          onIniciar={() => void ciclo.iniciar()}
          onAdicionarAnimal={() => setModalAnimal(true)}
          onFechar={() => setModalFechamento(true)}
          onMaturar={() => setModalMaturacao(true)}
          onEsvaziar={confirmarEsvaziamento}
        />

        {ultima && statusTemp && statusAmonia ? (
          <View style={styles.grade}>
            <DashboardCard
              titulo="Temp. composteira"
              valor={formatarSensor(ultima.temperaturaComposteira, 1)}
              unidade={ultima.temperaturaComposteira === null ? undefined : '°C'}
              icone="🔥"
              cor={statusTemp.cor}
              selo={statusTemp.nivel === 'NORMAL' ? undefined : statusTemp.rotulo}
            />
            <DashboardCard
              titulo="Amônia (raw)"
              valor={formatarSensor(ultima.gasAmoniaRaw, 0)}
              icone="☁️"
              cor={statusAmonia.cor}
              selo={statusAmonia.rotulo}
            />
            <DashboardCard
              titulo="Temp. ambiente"
              valor={formatarSensor(ultima.temperaturaAmbiente, 1)}
              unidade={ultima.temperaturaAmbiente === null ? undefined : '°C'}
              icone="🌡️"
              cor={ultima.temperaturaAmbiente === null ? SEM_LEITURA.cor : '#EF8A00'}
              selo={ultima.temperaturaAmbiente === null ? SEM_LEITURA.rotulo : undefined}
            />
            <DashboardCard
              titulo="Umidade"
              valor={formatarSensor(ultima.umidadeAmbiente, 1)}
              unidade={ultima.umidadeAmbiente === null ? undefined : '%'}
              icone="💧"
              cor={ultima.umidadeAmbiente === null ? SEM_LEITURA.cor : '#1976D2'}
              selo={ultima.umidadeAmbiente === null ? SEM_LEITURA.rotulo : undefined}
            />
            {wifi && ultima.wifiRssi != null ? (
              <DashboardCard
                titulo="Sinal Wi-Fi"
                valor={String(ultima.wifiRssi)}
                unidade="dBm"
                icone="📶"
                cor={wifi.cor}
                selo={wifi.rotulo}
              />
            ) : null}
          </View>
        ) : null}

        <TendenciaChart
          titulo="Temperatura da composteira"
          valores={cronologicas.map((l) => l.temperaturaComposteira)}
          unidade="°C"
          formatar={(v) => v.toFixed(1)}
          corDe={(v) => statusTemperatura(v).cor}
        />
        <TendenciaChart
          titulo="Amônia (raw)"
          valores={cronologicas.map((l) => l.gasAmoniaRaw)}
          corDe={(_, i) => coresGas[i] ?? colors.normal}
        />
      </View>
    </View>
  );

  return (
    <View style={styles.tela}>
      <SafeAreaView style={styles.tela}>
        <HistoryList leituras={anteriores} refreshing={refreshing} onRefresh={atualizarTudo} header={header} />
      </SafeAreaView>

      <FechamentoModal
        visivel={modalFechamento}
        diasEstimados={ciclo.ciclo?.diasEstimados ?? null}
        onCancelar={() => setModalFechamento(false)}
        onConfirmar={(diasEmAndamento) => {
          setModalFechamento(false);
          void ciclo.fechar(diasEmAndamento);
        }}
      />

      <MaturacaoModal
        visivel={modalMaturacao}
        onCancelar={() => setModalMaturacao(false)}
        onConfirmar={(dias) => {
          setModalMaturacao(false);
          void ciclo.maturar(dias);
        }}
      />

      <AddAnimalModal
        visivel={modalAnimal}
        onCancelar={() => setModalAnimal(false)}
        onConfirmar={(peso, quantidade) => {
          setModalAnimal(false);
          void ciclo.adicionar(peso, quantidade);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.fundo },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fundo },
  hero: {
    backgroundColor: colors.primariaEscura,
    paddingHorizontal: 20,
    paddingTop: (Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0) + 24,
    paddingBottom: 56,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  aviso: { marginBottom: 10 },
  heroTitulo: { fontSize: 28, fontWeight: '800', color: '#fff' },
  heroSub: { fontSize: 13, color: '#C8E6C9', marginTop: 4 },
  conteudo: { paddingHorizontal: 16, marginTop: -36, gap: 14 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
