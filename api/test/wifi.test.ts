import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { validarLeitura } from '../src/utils/validacaoLeitura.js';
import { comQualidadeWifi, lerWifiRssi, percentualWifi, qualidadeWifi } from '../src/utils/wifi.js';

const sensores = {
  temperatura_ambiente: 26,
  umidade_ambiente: 60,
  temperatura_composteira: 58,
  gas_amonia_raw: 500,
};

describe('sinal Wi-Fi (RSSI)', () => {
  test('classifica as faixas de qualidade', () => {
    assert.equal(qualidadeWifi(-40), 'EXCELENTE');
    assert.equal(qualidadeWifi(-50), 'EXCELENTE');
    assert.equal(qualidadeWifi(-55), 'BOA');
    assert.equal(qualidadeWifi(-65), 'REGULAR');
    assert.equal(qualidadeWifi(-75), 'FRACA');
    assert.equal(qualidadeWifi(-90), 'MUITO_FRACA');
  });
  test('converte para percentual limitado a 0-100', () => {
    assert.equal(percentualWifi(-30), 100);
    assert.equal(percentualWifi(-50), 100);
    assert.equal(percentualWifi(-75), 50);
    assert.equal(percentualWifi(-100), 0);
    assert.equal(percentualWifi(-110), 0);
  });
  test('descarta valores ausentes ou implausíveis em vez de derrubar a leitura', () => {
    assert.equal(lerWifiRssi(-67), -67);
    assert.equal(lerWifiRssi(-67.4), -67);
    assert.equal(lerWifiRssi(0), undefined); // WiFi.RSSI() sem conexão
    assert.equal(lerWifiRssi(-200), undefined);
    assert.equal(lerWifiRssi('-67'), undefined);
    assert.equal(lerWifiRssi(undefined), undefined);
  });
  test('a leitura carrega o RSSI quando informado e continua válida sem ele', () => {
    const com = validarLeitura({ ...sensores, wifi_rssi: -72 });
    assert.equal(com.valida && com.leitura.wifi_rssi, -72);
    const sem = validarLeitura(sensores);
    assert.equal(sem.valida && sem.leitura.wifi_rssi, undefined);
    const lixo = validarLeitura({ ...sensores, wifi_rssi: 'forte' });
    assert.equal(lixo.valida, true);
  });
  test('a linha do banco ganha qualidade e percentual (null sem RSSI)', () => {
    assert.deepEqual(comQualidadeWifi({ wifi_rssi: -75 }), {
      wifi_rssi: -75,
      wifi_qualidade: 'FRACA',
      wifi_percentual: 50,
    });
    assert.deepEqual(comQualidadeWifi({ wifi_rssi: null }), {
      wifi_rssi: null,
      wifi_qualidade: null,
      wifi_percentual: null,
    });
  });
});
