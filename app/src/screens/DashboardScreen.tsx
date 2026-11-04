import { useState } from 'react';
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
import { CicloPanel } from '../components/CicloPanel';
import { DashboardCard } from '../components/DashboardCard';
import { TendenciaChart } from '../components/TendenciaChart';
import { HistoryList } from '../components/HistoryList';
import { MaturacaoModal } from '../components/MaturacaoModal';
import { useCiclo } from '../hooks/useCiclo';
import { useLeituras } from '../hooks/useLeituras';
import { colors } from '../theme';
import { formatarDataHora, statusGas, statusTemperatura, statusWifi } from '../utils/status';

export function DashboardScreen() {
  const { leituras, loading, refreshing, erro, atualizar } = useLeituras();
  const ciclo = useCiclo();
  const [modalAnimal, setModalAnimal] = useState(false);
  const [modalMaturacao, setModalMaturacao] = useState(false);
  const [ultima, ...anteriores] = leituras;
  const cronologicas = [...leituras].reverse();

  const atualizarTudo = async () => {
    await Promise.all([atualizar(), ciclo.recarregar()]);
  };

  const confirmarFechamento = () =>
    Alert.alert(
      'Fechar célula?',
      'Depois de fechada, não será possível adicionar animais e a contagem dos dias começa.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Fechar célula', onPress: () => void ciclo.fechar() },
      ],
    );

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
  const statusAmonia = ultima ? statusGas(ultima.gasAmoniaRaw) : null;
  const wifi = ultima?.wifiRssi != null && ultima.wifiQualidade ? statusWifi(ultima.wifiQualidade) : null;

  const header = (
    <View>
      <View style={styles.hero}>
        <Text style={styles.heroTitulo}>Composter</Text>
        <Text style={styles.heroSub}>
          {ultima ? `Atualizado em ${formatarDataHora(ultima.dataHora)}` : 'Aguardando leituras do sensor'}
        </Text>
      </View>

      <View style={styles.conteudo}>
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}

        <CicloPanel
          ciclo={ciclo.ciclo}
          ocupado={ciclo.ocupado}
          onIniciar={() => void ciclo.iniciar()}
          onAdicionarAnimal={() => setModalAnimal(true)}
          onFechar={confirmarFechamento}
          onMaturar={() => setModalMaturacao(true)}
          onEsvaziar={confirmarEsvaziamento}
        />

        {ultima && statusTemp && statusAmonia ? (
          <View style={styles.grade}>
            <DashboardCard
              titulo="Temp. composteira"
              valor={ultima.temperaturaComposteira.toFixed(1)}
              unidade="°C"
              icone="🔥"
              cor={statusTemp.cor}
              selo={statusTemp.nivel === 'NORMAL' ? undefined : statusTemp.rotulo}
            />
            <DashboardCard
              titulo="Amônia (raw)"
              valor={String(ultima.gasAmoniaRaw)}
              icone="☁️"
              cor={statusAmonia.cor}
              selo={statusAmonia.nivel === 'NORMAL' ? undefined : statusAmonia.rotulo}
            />
            <DashboardCard
              titulo="Temp. ambiente"
              valor={ultima.temperaturaAmbiente.toFixed(1)}
              unidade="°C"
              icone="🌡️"
              cor="#EF8A00"
            />
            <DashboardCard
              titulo="Umidade"
              valor={ultima.umidadeAmbiente.toFixed(1)}
              unidade="%"
              icone="💧"
              cor="#1976D2"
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
          corDe={(v) => statusGas(v).cor}
        />
      </View>
    </View>
  );

  return (
    <View style={styles.tela}>
      <SafeAreaView style={styles.tela}>
        <HistoryList leituras={anteriores} refreshing={refreshing} onRefresh={atualizarTudo} header={header} />
      </SafeAreaView>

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
  heroTitulo: { fontSize: 28, fontWeight: '800', color: '#fff' },
  heroSub: { fontSize: 13, color: '#C8E6C9', marginTop: 4 },
  conteudo: { paddingHorizontal: 16, marginTop: -36, gap: 14 },
  erro: { backgroundColor: '#FDECEA', color: '#B71C1C', padding: 12, borderRadius: 14 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
