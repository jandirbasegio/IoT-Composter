USE db_composteira;

-- =============================================================================
-- 06: registra, para auditoria, se o ciclo foi concluído antes do prazo de maturação
--     (esvaziar a célula com force: true).
-- Rode UMA vez, depois do 05. Valores:
--   TRUE  = concluído manualmente antes do prazo
--   FALSE = concluído cumprindo o prazo
--   NULL  = não registrado (ciclo anterior a esta migração, sem como confirmar)
-- =============================================================================

ALTER TABLE ciclos_compostagem
  ADD COLUMN encerrado_antes_do_prazo BOOLEAN NULL DEFAULT NULL;

-- Reconstrói o valor dos ciclos já concluídos que têm as datas da maturação.
-- "id > 0" satisfaz o modo Safe Updates do MySQL Workbench.
UPDATE ciclos_compostagem
   SET encerrado_antes_do_prazo =
         TIMESTAMPDIFF(SECOND, data_inicio_maturacao, data_conclusao) < dias_estimados_maturacao * 86400
 WHERE id > 0
   AND status = 'CONCLUIDO'
   AND data_inicio_maturacao IS NOT NULL
   AND data_conclusao IS NOT NULL;
