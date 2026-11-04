import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePushNotifications } from './src/hooks/usePushNotifications';
import { CiclosScreen } from './src/screens/CiclosScreen';
import { ConfigScreen } from './src/screens/ConfigScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { HistoricoScreen } from './src/screens/HistoricoScreen';
import { type ConfigApi, carregarConfig } from './src/services/settings';
import { colors } from './src/theme';

type Aba = 'painel' | 'historico' | 'ciclos' | 'ajustes';

const ABAS: { id: Aba; icone: string; rotulo: string }[] = [
  { id: 'painel', icone: '📊', rotulo: 'Painel' },
  { id: 'historico', icone: '📅', rotulo: 'Histórico' },
  { id: 'ciclos', icone: '🐖', rotulo: 'Ciclos' },
  { id: 'ajustes', icone: '⚙️', rotulo: 'Ajustes' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <Raiz />
    </SafeAreaProvider>
  );
}

function Raiz() {
  const insets = useSafeAreaInsets();
  const [config, setConfig] = useState<ConfigApi | null>(null);
  const [aba, setAba] = useState<Aba>('painel');
  // Mudar o host remonta as telas para que busquem os dados na nova API.
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    carregarConfig().then(setConfig);
  }, []);

  // Só registra o token depois que o endereço salvo da API foi aplicado.
  usePushNotifications(config !== null, versao);

  if (config === null) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator size="large" color={colors.primaria} />
      </View>
    );
  }

  const esconder = (a: Aba) => (aba === a ? styles.visivel : styles.oculto);

  return (
    <View style={styles.raiz}>
      <View style={styles.telas} key={versao}>
        <View style={esconder('painel')}>
          <DashboardScreen />
        </View>
        <View style={esconder('historico')}>
          <HistoricoScreen ativa={aba === 'historico'} />
        </View>
        <View style={esconder('ciclos')}>
          <CiclosScreen ativa={aba === 'ciclos'} />
        </View>
        <View style={esconder('ajustes')}>
          <ConfigScreen
            config={config}
            onAlterado={(c) => {
              setConfig(c);
              setVersao((v) => v + 1);
            }}
          />
        </View>
      </View>

      {/* Padding inferior evita que as abas fiquem sob a barra de navegação do Android. */}
      <View style={[styles.barra, { paddingBottom: insets.bottom }]}>
        <View style={styles.abas}>
          {ABAS.map((a) => (
            <Pressable key={a.id} style={styles.aba} onPress={() => setAba(a.id)}>
              <Text style={[styles.icone, aba !== a.id && styles.inativo]}>{a.icone}</Text>
              <Text style={[styles.rotulo, aba === a.id && styles.rotuloAtivo]}>{a.rotulo}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <StatusBar style={aba === 'painel' ? 'light' : 'dark'} />
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: colors.fundo },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fundo },
  telas: { flex: 1 },
  visivel: { flex: 1 },
  oculto: { display: 'none' },
  barra: { backgroundColor: colors.superficie, borderTopWidth: 1, borderTopColor: colors.borda },
  abas: { flexDirection: 'row' },
  aba: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  icone: { fontSize: 20 },
  inativo: { opacity: 0.45 },
  rotulo: { fontSize: 11, color: colors.textoSuave, marginTop: 2 },
  rotuloAtivo: { color: colors.primariaEscura, fontWeight: '800' },
});
