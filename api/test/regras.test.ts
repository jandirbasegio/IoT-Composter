import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimarDiasCompostagem } from '../src/services/cicloService.js';
import { validarLeitura } from '../src/utils/validacaoLeitura.js';

test('estimativa da Embrapa usa o maior animal (150 kg -> 91 dias)', () => {
  assert.equal(estimarDiasCompostagem(150), 91);
});

test('leitura válida é aceita', () => {
  const r = validarLeitura({
    temperatura_ambiente: 26.5,
    umidade_ambiente: 60,
    temperatura_composteira: 35,
    gas_amonia_raw: 1200,
  });
  assert.equal(r.valida, true);
});

test('leitura com sensor desconectado (-127) é rejeitada', () => {
  const r = validarLeitura({
    temperatura_ambiente: 26.5,
    umidade_ambiente: 60,
    temperatura_composteira: -127,
    gas_amonia_raw: 1200,
  });
  assert.equal(r.valida, false);
});
