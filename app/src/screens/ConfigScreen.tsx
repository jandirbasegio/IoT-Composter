import { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  type ConfigApi,
  normalizarEndereco,
  restaurarConfig,
  salvarConfig,
} from '../services/settings';
import { colors, shadow } from '../theme';

interface Props {
  config: ConfigApi;
  onAlterado: (config: ConfigApi) => void;
}

export function ConfigScreen({ config, onAlterado }: Props) {
  const [endereco, setEndereco] = useState(config.endereco);
  const [chave, setChave] = useState(config.chave);
  const normalizado = normalizarEndereco(endereco);

  const salvar = async () => {
    if (!normalizado) return;
    const nova: ConfigApi = { endereco: normalizado, chave: chave.trim() };
    try {
      await salvarConfig(nova);
      setEndereco(nova.endereco);
      onAlterado(nova);
      Alert.alert('Salvo', `O app agora usa a API em ${nova.endereco}.`);
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar a configuração.');
    }
  };

  const restaurar = async () => {
    const padrao = await restaurarConfig();
    setEndereco(padrao.endereco);
    setChave('');
    onAlterado(padrao);
  };

  return (
    <SafeAreaView style={styles.tela}>
      <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
        <Text style={styles.cabecalho}>Ajustes</Text>
        <View style={styles.card}>
          <Text style={styles.titulo}>Endereço da API</Text>
          <Text style={styles.ajuda}>
            Na rede local, o IP do computador que roda a API (ex.: 192.168.0.15). Pela internet, o endereço do
            servidor (ex.: composteira.duckdns.org); nesse caso o app usa HTTPS.
          </Text>
          <TextInput
            style={styles.input}
            value={endereco}
            onChangeText={setEndereco}
            placeholder="composteira.duckdns.org"
            placeholderTextColor={colors.textoSuave}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          {endereco && !normalizado ? <Text style={styles.invalido}>Endereço inválido.</Text> : null}
          {normalizado ? <Text style={styles.previa}>Será usado: {normalizado}</Text> : null}

          <Text style={[styles.titulo, styles.espaco]}>Chave de acesso</Text>
          <Text style={styles.ajuda}>
            A mesma chave (API_KEY) configurada no servidor. Deixe em branco se a API não usa chave.
          </Text>
          <TextInput
            style={styles.input}
            value={chave}
            onChangeText={setChave}
            placeholder="Chave de acesso"
            placeholderTextColor={colors.textoSuave}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
          />

          <View style={styles.botoes}>
            <Pressable style={[styles.botao, styles.secundario]} onPress={restaurar}>
              <Text style={styles.textoSecundario}>Restaurar padrão</Text>
            </Pressable>
            <Pressable
              style={[styles.botao, styles.primario, !normalizado && styles.off]}
              onPress={salvar}
              disabled={!normalizado}
            >
              <Text style={styles.textoPrimario}>Salvar</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.fundo },
  conteudo: {
    padding: 16,
    paddingTop: (Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0) + 16,
    gap: 12,
  },
  cabecalho: { fontSize: 26, fontWeight: '800', color: colors.texto },
  card: { backgroundColor: colors.superficie, borderRadius: 20, padding: 18, ...shadow },
  titulo: { fontSize: 16, fontWeight: '800', color: colors.texto },
  espaco: { marginTop: 20 },
  ajuda: { fontSize: 13, color: colors.textoSuave, marginTop: 6, marginBottom: 14, lineHeight: 18 },
  input: {
    backgroundColor: colors.fundo,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    fontWeight: '600',
    color: colors.texto,
  },
  invalido: { color: colors.critico, fontSize: 12, marginTop: 6 },
  previa: { color: colors.textoSuave, fontSize: 12, marginTop: 6 },
  botoes: { flexDirection: 'row', gap: 12, marginTop: 22 },
  botao: { flex: 1, paddingVertical: 13, borderRadius: 14, alignItems: 'center' },
  primario: { backgroundColor: colors.primaria },
  secundario: { backgroundColor: colors.fundo },
  off: { opacity: 0.4 },
  textoPrimario: { color: '#fff', fontWeight: '700' },
  textoSecundario: { color: colors.texto, fontWeight: '700' },
});
