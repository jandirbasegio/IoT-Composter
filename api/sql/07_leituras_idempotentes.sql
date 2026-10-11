USE db_composteira;

-- =============================================================================
-- 07: leituras idempotentes (reenvio do ESP32 depois de uma queda de internet).
-- Rode UMA vez, depois do 06. Requer MySQL 8.
--
-- Cada composteira só pode ter uma leitura por segundo. Se o ESP32 reenviar uma leitura
-- que a API já salvou (a resposta se perdeu), ela é ignorada em vez de duplicada.
-- Rode as instruções uma a uma se estiver usando o MySQL Workbench.
-- =============================================================================

-- 1) Remove duplicatas existentes (mesma composteira e mesmo segundo), mantendo a mais antiga.
--    O modo Safe Updates do MySQL Workbench recusa este DELETE (erro 1175: ele precisa varrer a
--    tabela inteira para achar as duplicatas). Por isso o desligamos só para esta instrução e
--    restauramos o valor que a sua conexão tinha. Se não houver duplicatas, nada é apagado.
SET @safe_updates_anterior = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

DELETE FROM leituras_sensores
 WHERE id IN (
   SELECT id FROM (
     SELECT l1.id
       FROM leituras_sensores l1
       JOIN leituras_sensores l2
         ON l2.composteira_id = l1.composteira_id
        AND l2.data_hora = l1.data_hora
        AND l2.id < l1.id
   ) AS duplicadas
 );

SET SQL_SAFE_UPDATES = @safe_updates_anterior;

-- 2) A chave única passa a valer no banco.
ALTER TABLE leituras_sensores
  ADD UNIQUE KEY uq_leitura_composteira_hora (composteira_id, data_hora);
