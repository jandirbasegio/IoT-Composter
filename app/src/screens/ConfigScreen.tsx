import { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { hostPadrao, normalizarHost, restaurarHost, salvarHost } from '../services/settings';
import { colors, shadow } from '../theme';

interface Props {
  host: string;
  onAlterado: (host: string) => void;
}

export function ConfigScreen({ host, onAlterado }: Props) {
  const [texto, setTexto] = useState(host);
  const normalizado = normalizarHost(texto);

  const salvar = async () => {
    if (!normalizado) return;
    try {
      await salvarHost(normalizado);
      onAlterado(normalizado);
      Alert.alert('Salvo', `O app agora usa a API em ${normalizado}.`);
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar o endereço.');
    }
  };

  const restaurar = async () => {
    await restaurarHost();
    setTexto(hostPadrao());
    onAlterado(hostPadrao());
  };

  return (
    <SafeAreaView style={styles.tela}>
      <View style={styles.conteudo}>
        <Text style={styles.cabecalho}>Ajustes</Text>
        <View style={styles.card}>
          <Text style={styles.titulo}>Endereço da API</Text>
          <Text style={styles.ajuda}>
            IP do computador que roda a API (ex.: 192.168.0.15). Celular e computador devem estar na mesma rede Wi-Fi.
          </Text>
          <TextInput
            style={styles.input}
            value={texto}
            onChangeText={setTexto}
            placeholder="192.168.0.15:3000"
            placeholderTextColor={colors.textoSuave}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          {texto && !normalizado ? <Text style={styles.invalido}>Endereço inválido.</Text> : null}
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
      </View>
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
  botoes: { flexDirection: 'row', gap: 12, marginTop: 18 },
  botao: { flex: 1, paddingVertical: 13, borderRadius: 14, alignItems: 'center' },
  primario: { backgroundColor: colors.primaria },
  secundario: { backgroundColor: colors.fundo },
  off: { opacity: 0.4 },
  textoPrimario: { color: '#fff', fontWeight: '700' },
  textoSecundario: { color: colors.texto, fontWeight: '700' },
});
