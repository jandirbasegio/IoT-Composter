import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { leituraEhRecente } from '../src/services/processamentoLeitura.js';
import { validarLeitura, validarLidoEm, validarLote } from '../src/utils/validacaoLeitura.js';

const AGORA = Date.parse('2026-10-10T15:00:00Z');
const segundos = (iso: string) => Math.floor(Date.parse(iso) / 1000);

function corpo(extra: Record<string, unknown> = {}) {
  return {
    temperatura_ambiente: 26,
    umidade_ambiente: 60,
    temperatura_composteira: 58,
    gas_amonia_raw: 500,
    ...extra,
  };
}

describe('horário da leitura (lido_em)', () => {
  test('aceita epoch em segundos e ISO com fuso', () => {
    const epoch = segundos('2026-10-10T14:00:00Z');
    assert.deepEqual(validarLidoEm(epoch, AGORA), { valido: true, epoch });
    assert.deepEqual(validarLidoEm('2026-10-10T14:00:00Z', AGORA), { valido: true, epoch });
    assert.deepEqual(validarLidoEm('2026-10-10T11:00:00-03:00', AGORA), { valido: true, epoch });
  });
  test('ISO sem fuso é rejeitado (dependeria do fuso do servidor)', () => {
    assert.equal(validarLidoEm('2026-10-10T14:00:00', AGORA).valido, false);
  });
  test('rejeita o relógio zerado do ESP32 sem NTP (1970)', () => {
    assert.equal(validarLidoEm(0, AGORA).valido, false);
    assert.equal(validarLidoEm(12, AGORA).valido, false); // 1970: antigo demais
  });
  test('rejeita horário no futuro além da tolerância, aceita pequeno desvio de relógio', () => {
    assert.equal(validarLidoEm(segundos('2026-10-10T15:03:00Z'), AGORA).valido, true);
    assert.equal(validarLidoEm(segundos('2026-10-10T15:10:00Z'), AGORA).valido, false);
  });
  test('rejeita leitura com mais de 7 dias, aceita com 6', () => {
    assert.equal(validarLidoEm(segundos('2026-10-03T14:00:00Z'), AGORA).valido, false);
    assert.equal(validarLidoEm(segundos('2026-10-04T16:00:00Z'), AGORA).valido, true);
  });
  test('rejeita tipos inesperados', () => {
    assert.equal(validarLidoEm('ontem', AGORA).valido, false);
    assert.equal(validarLidoEm(true, AGORA).valido, false);
    assert.equal(validarLidoEm(Number.NaN, AGORA).valido, false);
    assert.equal(validarLidoEm(1_700_000_000_000, AGORA).valido, false); // milissegundos
  });
});

describe('leitura com lido_em', () => {
  test('é validada junto com os sensores e carrega o epoch', () => {
    const epoch = segundos('2026-10-10T14:00:00Z');
    const r = validarLeitura(corpo({ lido_em: epoch }), 1, AGORA);
    assert.equal(r.valida && r.leitura.lido_em, epoch);
  });
  test('lido_em inválido derruba a leitura', () => {
    assert.equal(validarLeitura(corpo({ lido_em: 'ontem' }), 1, AGORA).valida, false);
  });
  test('sem lido_em a leitura continua válida (firmware antigo)', () => {
    const r = validarLeitura(corpo(), 1, AGORA);
    assert.equal(r.valida, true);
    assert.equal(r.valida && r.leitura.lido_em, undefined);
  });
});

describe('lote de leituras', () => {
  test('aceita várias e herda a composteira do corpo', () => {
    const r = validarLote(
      {
        composteira_id: 3,
        leituras: [
          corpo({ lido_em: segundos('2026-10-10T14:00:00Z') }),
          corpo({ lido_em: segundos('2026-10-10T14:01:00Z') }),
        ],
      },
      AGORA,
    );
    assert.equal(r.valido, true);
    if (r.valido) {
      assert.equal(r.leituras.length, 2);
      assert.deepEqual(r.leituras.map((x) => x.leitura.composteira_id), [3, 3]);
      assert.deepEqual(r.rejeitadas, []);
    }
  });
  test('item inválido não derruba o lote: vira rejeitada com o índice original', () => {
    const r = validarLote(
      {
        leituras: [
          corpo({ lido_em: segundos('2026-10-10T14:00:00Z') }),
          corpo({ temperatura_composteira: 200, lido_em: segundos('2026-10-10T14:01:00Z') }),
          corpo({ lido_em: segundos('2026-10-10T14:02:00Z') }),
        ],
      },
      AGORA,
    );
    assert.equal(r.valido, true);
    if (r.valido) {
      assert.deepEqual(r.leituras.map((x) => x.indice), [0, 2]);
      assert.equal(r.rejeitadas.length, 1);
      assert.equal(r.rejeitadas[0]?.indice, 1);
    }
  });
  test('corpo malformado ou vazio invalida o lote inteiro', () => {
    assert.equal(validarLote({}, AGORA).valido, false);
    assert.equal(validarLote({ leituras: [] }, AGORA).valido, false);
    assert.equal(validarLote({ leituras: 'x' }, AGORA).valido, false);
    assert.equal(validarLote({ composteira_id: 0, leituras: [corpo()] }, AGORA).valido, false);
  });
  test('limita o tamanho do lote', () => {
    const muitas = Array.from({ length: 201 }, () => corpo());
    assert.equal(validarLote({ leituras: muitas }, AGORA).valido, false);
  });
});

describe('alerta só para leitura recente', () => {
  const base = { composteira_id: 1, temperatura_ambiente: 26, umidade_ambiente: 60, temperatura_composteira: 58, gas_amonia_raw: 500 };

  test('sem horário (chegou agora) alerta', () => {
    assert.equal(leituraEhRecente(base, AGORA), true);
  });
  test('leitura de 10 minutos atrás ainda alerta', () => {
    assert.equal(leituraEhRecente({ ...base, lido_em: segundos('2026-10-10T14:50:00Z') }, AGORA), true);
  });
  test('leitura de 20 minutos atrás não alerta', () => {
    assert.equal(leituraEhRecente({ ...base, lido_em: segundos('2026-10-10T14:40:00Z') }, AGORA), false);
  });
  test('leitura de horas atrás (fila reenviada) não alerta', () => {
    assert.equal(leituraEhRecente({ ...base, lido_em: segundos('2026-10-10T09:00:00Z') }, AGORA), false);
  });
});
