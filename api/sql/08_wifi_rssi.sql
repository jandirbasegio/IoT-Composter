USE db_composteira;

-- =============================================================================
-- 08: qualidade do sinal Wi-Fi (RSSI, em dBm) que o ESP32 informa em cada leitura.
-- Rode UMA vez, depois do 07.
--
-- A coluna é opcional (NULL): leituras antigas e firmwares que não enviam o RSSI continuam
-- válidos. Rode as instruções uma a uma se estiver usando o MySQL Workbench.
-- =============================================================================

ALTER TABLE leituras_sensores
  ADD COLUMN wifi_rssi SMALLINT NULL AFTER gas_amonia_raw;
