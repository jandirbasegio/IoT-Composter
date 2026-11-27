import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { avaliarLeitura } from '../src/services/alertaService.js';
import { estimarDiasCompostagem } from '../src/services/cicloService.js';
import type { Leitura } from '../src/services/leituraService.js';
import { janelaCumpreSelo, type ResumoJanela } from '../src/services/patogenoService.js';
import {
  MENSAGEM_MATURACAO_NAO_ATINGIDA,
  MENSAGEM_PRAZO_NAO_ATINGIDO,
  decidirMaturacao,
  decidirPrazo,
  diasDecorridos,
  lerDiasEmAndamento,
} from '../src/utils/regrasCiclo.js';
import { chaveValida } from '../src/middleware/autenticacao.js';
import { comNivelGas, nivelGas } from '../src/utils/gas.js';
import { validarLeitura } from '../src/utils/validacaoLeitura.js';

const DIA = 24 * 60 * 60;

function leitura(parcial: Partial<Leitura> = {}): Leitura {
  return {
    composteira_id: 1,
    temperatura_ambiente: 26,
    umidade_ambiente: 60,
    temperatura_composteira: 55,
    gas_amonia_raw: 20, // desprezível: não interfere nos testes de temperatura
    ...parcial,
  };
}

describe('fórmula da Embrapa (inalterada)', () => {
  test('usa o maior animal: 150 kg -> 91 dias', () => assert.equal(estimarDiasCompostagem(150), 91));
  test('50 kg -> 53 dias', () => assert.equal(estimarDiasCompostagem(50), 53));
});

describe('sanity check do DS18B20', () => {
  const corpo = (t: number) => ({
    temperatura_ambiente: 26,
    umidade_ambiente: 60,
    temperatura_composteira: t,
    gas_amonia_raw: 500,
  });

  // Códigos de falha: a temperatura da leira fica sem leitura e os outros sensores são salvos.
  const semTemperatura = (t: number) => {
    const r = validarLeitura(corpo(t));
    assert.equal(r.valida, true);
    if (r.valida) {
      assert.equal(r.leitura.temperatura_composteira, null);
      assert.equal(r.leitura.temperatura_ambiente, 26);
      assert.equal(r.leitura.gas_amonia_raw, 500);
    }
  };
  test('exatamente 85.00 (reset por queda de energia) vira sem leitura', () => semTemperatura(85));
  test('84.996, que o banco gravaria como 85.00, vira sem leitura', () => semTemperatura(84.996));
  test('-127.00 (sensor desconectado) vira sem leitura', () => semTemperatura(-127));
  test('aceita 84.99 e 85.01 (limites do range válido)', () => {
    assert.equal(validarLeitura(corpo(84.99)).valida, true);
    assert.equal(validarLeitura(corpo(85.01)).valida, true);
  });
  test('aceita -10 e 125, rejeita fora do range', () => {
    assert.equal(validarLeitura(corpo(-10)).valida, true);
    assert.equal(validarLeitura(corpo(125)).valida, true);
    assert.equal(validarLeitura(corpo(125.01)).valida, false);
    assert.equal(validarLeitura(corpo(-10.01)).valida, false);
  });
  test('sem composteira_id assume a composteira padrão (firmware antigo)', () => {
    const r = validarLeitura(corpo(50));
    assert.equal(r.valida && r.leitura.composteira_id, 1);
  });
  test('rejeita composteira_id inválido', () => {
    assert.equal(validarLeitura({ ...corpo(50), composteira_id: 'a' }).valida, false);
    assert.equal(validarLeitura({ ...corpo(50), composteira_id: 0 }).valida, false);
  });
});

describe('sensor sem leitura (campo vazio)', () => {
  const completo = {
    temperatura_ambiente: 26,
    umidade_ambiente: 60,
    temperatura_composteira: 58,
    gas_amonia_raw: 500,
  };

  test('null, "" ou campo ausente viram null só naquele sensor', () => {
    for (const vazio of [null, '', '  ']) {
      const r = validarLeitura({ ...completo, umidade_ambiente: vazio });
      assert.equal(r.valida, true);
      if (r.valida) {
        assert.equal(r.leitura.umidade_ambiente, null);
        assert.equal(r.leitura.temperatura_composteira, 58);
      }
    }
    const { gas_amonia_raw: _gas, ...semGas } = completo;
    const r = validarLeitura(semGas);
    assert.equal(r.valida && r.leitura.gas_amonia_raw, null);
  });
  test('0 continua sendo um valor medido, não sensor vazio', () => {
    const r = validarLeitura({ ...completo, temperatura_ambiente: 0, gas_amonia_raw: 0 });
    assert.equal(r.valida && r.leitura.temperatura_ambiente, 0);
    assert.equal(r.valida && r.leitura.gas_amonia_raw, 0);
  });
  test('texto que não é número continua recusado', () => {
    assert.equal(validarLeitura({ ...completo, temperatura_composteira: 'erro' }).valida, false);
  });
  test('recusa leitura sem nenhum sensor (corpo vazio ou todos sem leitura)', () => {
    assert.equal(validarLeitura({}).valida, false);
    assert.equal(
      validarLeitura({
        temperatura_ambiente: null,
        umidade_ambiente: '',
        temperatura_composteira: -127,
        gas_amonia_raw: null,
      }).valida,
      false,
    );
  });
  test('sem a temperatura da leira, nenhum alerta de temperatura; o gás continua valendo', () => {
    const ativa = { status: 'ATIVA' as const, segundosDesdeFechamento: 30 * DIA };
    const a = avaliarLeitura(leitura({ temperatura_composteira: null, gas_amonia_raw: 1900 }), ativa);
    assert.deepEqual(a.map((x) => x.codigo), ['GAS_CRITICO']);
  });
  test('sem o gás, os alertas de temperatura continuam valendo', () => {
    const ativa = { status: 'ATIVA' as const, segundosDesdeFechamento: 30 * DIA };
    const a = avaliarLeitura(leitura({ temperatura_composteira: 75, gas_amonia_raw: null }), ativa);
    assert.deepEqual(a.map((x) => x.codigo), ['TEMP_CRITICA']);
  });
  test('na maturação, sem a temperatura do ar não há alerta de reativação', () => {
    const maturacao = { status: 'MATURACAO' as const, segundosDesdeFechamento: 100 * DIA };
    const sem = avaliarLeitura(leitura({ temperatura_composteira: 50, temperatura_ambiente: null }), maturacao);
    assert.deepEqual(sem, []);
    // Mas a combustão não depende do ar.
    const fogo = avaliarLeitura(leitura({ temperatura_composteira: 82, temperatura_ambiente: null }), maturacao);
    assert.deepEqual(fogo.map((x) => x.codigo), ['TEMP_COMBUSTAO']);
  });
});

describe('motor de alertas', () => {
  test('temperatura baixa NÃO alerta dentro da janela de 5 dias', () => {
    const a = avaliarLeitura(leitura({ temperatura_composteira: 30 }), { status: 'ATIVA' as const, segundosDesdeFechamento: 4 * DIA });
    assert.deepEqual(a, []);
  });
  test('temperatura baixa NÃO alerta exatamente em 5 dias (precisa ser "mais de" 5)', () => {
    const a = avaliarLeitura(leitura({ temperatura_composteira: 30 }), { status: 'ATIVA' as const, segundosDesdeFechamento: 5 * DIA });
    assert.deepEqual(a, []);
  });
  test('temperatura baixa alerta depois de 5 dias', () => {
    const a = avaliarLeitura(leitura({ temperatura_composteira: 30 }), {
      status: 'ATIVA' as const,
      segundosDesdeFechamento: 5 * DIA + 1,
    });
    assert.deepEqual(a.map((x) => x.codigo), ['TEMP_BAIXA']);
  });
  test('faixas de temperatura elevada e crítica seguem como antes', () => {
    const ctx = { status: 'ATIVA' as const, segundosDesdeFechamento: 10 * DIA };
    assert.deepEqual(avaliarLeitura(leitura({ temperatura_composteira: 65.01 }), ctx).map((x) => x.codigo), ['TEMP_ELEVADA']);
    assert.deepEqual(avaliarLeitura(leitura({ temperatura_composteira: 65.99 }), ctx).map((x) => x.codigo), ['TEMP_ELEVADA']);
    assert.deepEqual(avaliarLeitura(leitura({ temperatura_composteira: 66 }), ctx).map((x) => x.codigo), ['TEMP_ELEVADA']);
    // 65 em ponto exato ainda é a faixa ideal (a regra é "> 65")
    assert.deepEqual(avaliarLeitura(leitura({ temperatura_composteira: 65 }), ctx), []);
    assert.deepEqual(avaliarLeitura(leitura({ temperatura_composteira: 70 }), ctx).map((x) => x.codigo), ['TEMP_ELEVADA']);
    assert.deepEqual(avaliarLeitura(leitura({ temperatura_composteira: 75 }), ctx).map((x) => x.codigo), ['TEMP_CRITICA']);
    assert.deepEqual(avaliarLeitura(leitura({ temperatura_composteira: 50 }), ctx), []);
  });
  test('acima de 80 °C dispara combustão, ignora anti-spam e não duplica o crítico', () => {
    const a = avaliarLeitura(leitura({ temperatura_composteira: 80.01 }), { status: 'ATIVA' as const, segundosDesdeFechamento: DIA });
    assert.equal(a.length, 1);
    assert.equal(a[0]?.codigo, 'TEMP_COMBUSTAO');
    assert.equal(a[0]?.nivel, 'CRITICO');
    assert.equal(a[0]?.ignoraAntiSpam, true);
    assert.match(a[0]?.body ?? '', /Risco de Combustão Espontânea! Desmonte a leira imediatamente e adicione água!/);
  });
  test('exatamente 80 °C ainda é só superaquecimento (regra é "> 80")', () => {
    const a = avaliarLeitura(leitura({ temperatura_composteira: 80 }), { status: 'ATIVA' as const, segundosDesdeFechamento: DIA });
    assert.deepEqual(a.map((x) => x.codigo), ['TEMP_CRITICA']);
    assert.equal(a[0]?.ignoraAntiSpam, undefined);
  });
  test('amônia segue as faixas calibradas na leira e tem tipo próprio', () => {
    const ctx = { status: 'ATIVA' as const, segundosDesdeFechamento: DIA };
    const medio = avaliarLeitura(leitura({ gas_amonia_raw: 80 }), ctx);
    const critico = avaliarLeitura(leitura({ gas_amonia_raw: 130 }), ctx);
    assert.deepEqual(medio.map((x) => [x.codigo, x.tipo]), [['GAS_MEDIO', 'AMONIA']]);
    assert.deepEqual(critico.map((x) => x.codigo), ['GAS_CRITICO']);
    // A média medida com bastante gás (140) é extremamente alta.
    assert.deepEqual(avaliarLeitura(leitura({ gas_amonia_raw: 140 }), ctx).map((x) => x.codigo), ['GAS_CRITICO']);
    // Baixo e desprezível não alertam.
    assert.deepEqual(avaliarLeitura(leitura({ gas_amonia_raw: 79 }), ctx), []);
    assert.deepEqual(avaliarLeitura(leitura({ gas_amonia_raw: 10 }), ctx), []);
  });
});

describe('níveis do gás (MQ-135)', () => {
  test('classifica nas faixas: desprezível < 40, baixo 40 a 79, médio 80 a 129, crítico >= 130', () => {
    assert.equal(nivelGas(0), 'DESPREZIVEL');
    assert.equal(nivelGas(39), 'DESPREZIVEL');
    assert.equal(nivelGas(40), 'BAIXO');
    assert.equal(nivelGas(79), 'BAIXO');
    assert.equal(nivelGas(80), 'MEDIO');
    assert.equal(nivelGas(129), 'MEDIO');
    assert.equal(nivelGas(130), 'CRITICO');
    assert.equal(nivelGas(4095), 'CRITICO');
  });
  test('a linha do banco ganha gas_nivel (null com o sensor sem leitura)', () => {
    assert.equal(comNivelGas({ gas_amonia_raw: 140 }).gas_nivel, 'CRITICO');
    assert.equal(comNivelGas({ gas_amonia_raw: 20 }).gas_nivel, 'DESPREZIVEL');
    assert.equal(comNivelGas({ gas_amonia_raw: null }).gas_nivel, null);
  });
});

describe('trava de segurança da maturação', () => {
  test('prazo atingido libera sem force', () => {
    assert.deepEqual(decidirMaturacao(91, 91, false), { permitido: true, forcado: false });
    assert.deepEqual(decidirMaturacao(120, 91, false), { permitido: true, forcado: false });
  });
  test('antes do prazo bloqueia', () => {
    assert.deepEqual(decidirMaturacao(90, 91, false), { permitido: false });
  });
  test('antes do prazo libera com force e marca como forçado', () => {
    assert.deepEqual(decidirMaturacao(10, 91, true), { permitido: true, forcado: true });
  });
  test('dias decorridos arredonda para baixo', () => {
    assert.equal(diasDecorridos(2 * DIA - 1), 1);
    assert.equal(diasDecorridos(2 * DIA), 2);
    assert.equal(diasDecorridos(-5), 0);
  });
  test('mensagem de bloqueio é a combinada', () => {
    assert.equal(
      MENSAGEM_PRAZO_NAO_ATINGIDO,
      'O tempo de eliminação de patógenos não foi atingido. Risco de contaminação.',
    );
  });
});

describe('selo sanitário (55 °C por 72 h)', () => {
  const ok: ResumoJanela = {
    total: 4000,
    abaixoDoLimite: 0,
    segundosAteAPrimeira: 30,
    segundosDesdeAUltima: 20,
    maiorLacunaSegundos: 60,
  };
  test('janela completa, sem quedas e sem buracos concede o selo', () => {
    assert.equal(janelaCumpreSelo(ok), true);
  });
  test('uma única leitura abaixo de 55 °C quebra a sequência', () => {
    assert.equal(janelaCumpreSelo({ ...ok, abaixoDoLimite: 1 }), false);
  });
  test('buraco de telemetria maior que a tolerância não comprova a sequência', () => {
    assert.equal(janelaCumpreSelo({ ...ok, maiorLacunaSegundos: 3 * 3600 }), false);
  });
  test('leituras só nas últimas horas (início da janela descoberto) não bastam', () => {
    assert.equal(janelaCumpreSelo({ ...ok, segundosAteAPrimeira: 20 * 3600 }), false);
  });
  test('telemetria parada no fim da janela não basta', () => {
    assert.equal(janelaCumpreSelo({ ...ok, segundosDesdeAUltima: 5 * 3600 }), false);
  });
  test('sem leituras não concede', () => {
    assert.equal(
      janelaCumpreSelo({ total: 0, abaixoDoLimite: 0, segundosAteAPrimeira: null, segundosDesdeAUltima: null, maiorLacunaSegundos: 0 }),
      false,
    );
  });
});

describe('alertas na fase MATURACAO', () => {
  const ctx = { status: 'MATURACAO' as const, segundosDesdeFechamento: 100 * DIA };

  test('ignora totalmente as regras de temperatura da fase ATIVA', () => {
    // 75 °C seria "crítico" na fase ativa; aqui só importa a diferença para o ambiente (13 °C)
    assert.deepEqual(
      avaliarLeitura(leitura({ temperatura_composteira: 75, temperatura_ambiente: 62 }), ctx),
      [],
    );
    // 30 °C (< 40) não gera "temperatura baixa" na maturação
    assert.deepEqual(avaliarLeitura(leitura({ temperatura_composteira: 30, temperatura_ambiente: 28 }), ctx), []);
  });
  test('combustão (> 80 °C) é global: dispara na maturação e sobrescreve a reativação', () => {
    const a = avaliarLeitura(leitura({ temperatura_composteira: 82, temperatura_ambiente: 26 }), ctx);
    assert.deepEqual(a.map((x) => x.codigo), ['TEMP_COMBUSTAO']);
    assert.equal(a[0]?.nivel, 'CRITICO');
    assert.equal(a[0]?.ignoraAntiSpam, true);
  });
  test('combustão na maturação convive com a amônia', () => {
    const a = avaliarLeitura(
      leitura({ temperatura_composteira: 85.5, temperatura_ambiente: 26, gas_amonia_raw: 1900 }),
      ctx,
    );
    assert.deepEqual(a.map((x) => x.codigo), ['TEMP_COMBUSTAO', 'GAS_CRITICO']);
  });
  test('exatamente 80 °C na maturação não é combustão (regra é "> 80")', () => {
    const a = avaliarLeitura(leitura({ temperatura_composteira: 80, temperatura_ambiente: 26 }), ctx);
    assert.deepEqual(a.map((x) => x.codigo), ['MATURACAO_REATIVADA']);
  });
  test('diferença de 15 °C ou mais para o ambiente dispara "Composto Reativado"', () => {
    const a = avaliarLeitura(leitura({ temperatura_composteira: 41, temperatura_ambiente: 26 }), ctx);
    assert.equal(a.length, 1);
    assert.equal(a[0]?.codigo, 'MATURACAO_REATIVADA');
    assert.equal(a[0]?.title, 'Atenção: Composto Reativado');
    assert.equal(
      a[0]?.body,
      'A leira em maturação voltou a aquecer. O processo de decomposição ainda não terminou.',
    );
    assert.equal(a[0]?.tipo, 'TEMPERATURA');
    assert.equal(a[0]?.ignoraAntiSpam, undefined); // sujeito ao anti-spam de 4 h
  });
  test('14,9 °C acima do ambiente ainda não dispara', () => {
    assert.deepEqual(
      avaliarLeitura(leitura({ temperatura_composteira: 40.9, temperatura_ambiente: 26 }), ctx),
      [],
    );
  });
  test('a regra de amônia segue valendo na maturação', () => {
    const a = avaliarLeitura(
      leitura({ temperatura_composteira: 26, temperatura_ambiente: 26, gas_amonia_raw: 1900 }),
      ctx,
    );
    assert.deepEqual(a.map((x) => x.codigo), ['GAS_CRITICO']);
  });
});

describe('trava de conclusão (esvaziar a célula)', () => {
  test('30 dias de maturação libera sem force', () => {
    assert.deepEqual(decidirPrazo(30, 30, false), { permitido: true, forcado: false });
    assert.deepEqual(decidirPrazo(45, 30, false), { permitido: true, forcado: false });
  });
  test('29 dias bloqueia', () => {
    assert.deepEqual(decidirPrazo(29, 30, false), { permitido: false });
  });
  test('29 dias com force libera e marca como forçado', () => {
    assert.deepEqual(decidirPrazo(29, 30, true), { permitido: true, forcado: true });
  });
  test('mensagem de bloqueio da maturação é diferente da dos patógenos', () => {
    assert.notEqual(MENSAGEM_MATURACAO_NAO_ATINGIDA, MENSAGEM_PRAZO_NAO_ATINGIDO);
    assert.match(MENSAGEM_MATURACAO_NAO_ATINGIDA, /maturação/);
  });
});

describe('chave de acesso da API', () => {
  test('aceita só a chave exata', () => {
    assert.equal(chaveValida('segredo-bem-longo-123', 'segredo-bem-longo-123'), true);
    assert.equal(chaveValida('segredo-bem-longo-124', 'segredo-bem-longo-123'), false);
    assert.equal(chaveValida('curta', 'segredo-bem-longo-123'), false);
  });
  test('rejeita chave ausente ou de tipo errado', () => {
    assert.equal(chaveValida(undefined, 'segredo-bem-longo-123'), false);
    assert.equal(chaveValida(['segredo-bem-longo-123'], 'segredo-bem-longo-123'), false);
  });
});

describe('fechamento de compostagem em andamento', () => {
  test('sem dias (ou null) é compostagem nova', () => {
    assert.deepEqual(lerDiasEmAndamento(undefined), { valido: true });
    assert.deepEqual(lerDiasEmAndamento(null), { valido: true });
  });
  test('aceita inteiros de 1 a 365', () => {
    assert.deepEqual(lerDiasEmAndamento(1), { valido: true, dias: 1 });
    assert.deepEqual(lerDiasEmAndamento(14), { valido: true, dias: 14 });
    assert.deepEqual(lerDiasEmAndamento(365), { valido: true, dias: 365 });
  });
  test('recusa zero, negativos, frações, acima do máximo e texto', () => {
    for (const v of [0, -3, 2.5, 366, '14', true, Number.NaN]) {
      assert.equal(lerDiasEmAndamento(v).valido, false, String(v));
    }
  });
});
