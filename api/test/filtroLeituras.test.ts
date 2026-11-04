import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { consultaLeituras, lerFiltroLeituras, lerInstante } from '../src/utils/filtroLeituras.js';

const segundos = (iso: string) => Math.floor(Date.parse(iso) / 1000);

function filtro(query: Record<string, unknown>) {
  const r = lerFiltroLeituras(query);
  assert.equal(r.valido, true, r.valido ? '' : r.erro);
  return r.valido ? r.filtro : null;
}

describe('instantes da query', () => {
  test('aceita epoch em segundos e ISO com fuso', () => {
    assert.equal(lerInstante('1762225200'), 1762225200);
    assert.equal(lerInstante('2026-11-04T00:00:00-03:00'), segundos('2026-11-04T03:00:00Z'));
    assert.equal(lerInstante('2026-11-04T03:00:00Z'), segundos('2026-11-04T03:00:00Z'));
  });
  test('recusa ISO sem fuso e texto qualquer', () => {
    assert.equal(lerInstante('2026-11-04T00:00:00'), null);
    assert.equal(lerInstante('2026-11-04'), null);
    assert.equal(lerInstante('ontem'), null);
    assert.equal(lerInstante(['1', '2']), null);
  });
});

describe('filtro de GET /leituras', () => {
  test('sem parâmetros: as 20 mais recentes', () => {
    assert.deepEqual(filtro({}), { limite: 20 });
  });
  test('limite acima do máximo vira 200; inválido volta ao padrão', () => {
    assert.equal(filtro({ limite: '5000' })?.limite, 200);
    assert.equal(filtro({ limite: 'abc' })?.limite, 20);
    assert.equal(filtro({ limite: '0' })?.limite, 20);
  });
  test('período com de e ate', () => {
    assert.deepEqual(filtro({ de: '100', ate: '200', limite: '50' }), { limite: 50, de: 100, ate: 200 });
  });
  test('de precisa ser anterior a ate', () => {
    assert.equal(lerFiltroLeituras({ de: '200', ate: '200' }).valido, false);
    assert.equal(lerFiltroLeituras({ de: '300', ate: '200' }).valido, false);
  });
  test('data inválida responde erro', () => {
    assert.equal(lerFiltroLeituras({ de: '04/11/2026' }).valido, false);
  });
  test('cursor exige antes e antes_id juntos', () => {
    assert.deepEqual(filtro({ antes: '150', antes_id: '42' })?.antes, { epoch: 150, id: 42 });
    assert.equal(lerFiltroLeituras({ antes: '150' }).valido, false);
    assert.equal(lerFiltroLeituras({ antes_id: '42' }).valido, false);
    assert.equal(lerFiltroLeituras({ antes: '150', antes_id: '0' }).valido, false);
  });
  test('composteira_id inválido responde erro', () => {
    assert.equal(lerFiltroLeituras({ composteira_id: 'x' }).valido, false);
  });
});

describe('consulta SQL', () => {
  test('sem filtro não tem WHERE', () => {
    const { sql, params } = consultaLeituras({ limite: 20 });
    assert.equal(sql, 'SELECT * FROM leituras_sensores ORDER BY data_hora DESC, id DESC LIMIT 20');
    assert.deepEqual(params, []);
  });
  test('combina período, composteira e cursor na ordem dos parâmetros', () => {
    const { sql, params } = consultaLeituras({
      limite: 100,
      composteiraId: 2,
      de: 100,
      ate: 200,
      antes: { epoch: 150, id: 42 },
    });
    assert.match(sql, /WHERE composteira_id = \? AND data_hora >= FROM_UNIXTIME\(\?\) AND data_hora < FROM_UNIXTIME\(\?\) AND \(data_hora < FROM_UNIXTIME\(\?\) OR \(data_hora = FROM_UNIXTIME\(\?\) AND id < \?\)\) ORDER BY/);
    assert.match(sql, /LIMIT 100$/);
    assert.deepEqual(params, [2, 100, 200, 150, 150, 42]);
  });
});
