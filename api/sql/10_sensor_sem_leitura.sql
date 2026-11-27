USE db_composteira;

-- =============================================================================
-- 10: sensor sem leitura. Rode UMA vez, depois do 09.
--
-- Quando um sensor está com problema ou desconectado, o ESP32 envia o campo vazio e a API
-- grava NULL só naquele sensor; os outros valores da mesma leitura continuam sendo salvos.
-- As leituras antigas não mudam.
-- =============================================================================

ALTER TABLE leituras_sensores
  MODIFY temperatura_ambiente DECIMAL(5,2) NULL,
  MODIFY umidade_ambiente DECIMAL(5,2) NULL,
  MODIFY temperatura_composteira DECIMAL(5,2) NULL,
  MODIFY gas_amonia_raw INT NULL;
