USE db_composteira;

-- =============================================================================
-- 05: fase de maturação com prazo e estado final CONCLUIDO.
-- Rode UMA vez, depois do 04. Requer MySQL 8.
--
-- Mudança de regra: a MATURACAO passa a OCUPAR a composteira. Ela só fica livre para
-- um novo ciclo quando o ciclo é esvaziado (CONCLUIDO).
-- Rode as instruções uma a uma se estiver usando o MySQL Workbench.
-- =============================================================================

-- 1) Novo estado e campos da maturação ----------------------------------------
ALTER TABLE ciclos_compostagem
  MODIFY COLUMN status ENUM('ENCHIMENTO', 'ATIVA', 'MATURACAO', 'CONCLUIDO')
    NOT NULL DEFAULT 'ENCHIMENTO',
  ADD COLUMN dias_estimados_maturacao INT UNSIGNED NOT NULL DEFAULT 30,
  ADD COLUMN data_inicio_maturacao DATETIME NULL DEFAULT NULL,
  ADD COLUMN data_conclusao DATETIME NULL DEFAULT NULL;

-- 2) Ciclos antigos em MATURACAO --------------------------------------------
-- Antes desta migração, MATURACAO já liberava a composteira para um novo ciclo.
-- Os que foram sucedidos por um ciclo mais novo na mesma composteira são, na prática,
-- ciclos concluídos. "c.id > 0" satisfaz o modo Safe Updates do MySQL Workbench.
UPDATE ciclos_compostagem c
  JOIN (SELECT composteira_id, MAX(id) AS ultimo FROM ciclos_compostagem GROUP BY composteira_id) m
    ON m.composteira_id = c.composteira_id
   SET c.status = 'CONCLUIDO', c.data_conclusao = NOW()
 WHERE c.id > 0 AND c.status = 'MATURACAO' AND c.id < m.ultimo;

-- Os que sobraram em MATURACAO (o mais recente da composteira) começam a contar a
-- maturação a partir de agora, pois a data real de início não foi registrada.
UPDATE ciclos_compostagem
   SET data_inicio_maturacao = NOW()
 WHERE id > 0 AND status = 'MATURACAO' AND data_inicio_maturacao IS NULL;

-- 3) "Um ciclo aberto por composteira" agora inclui a MATURACAO ----------------
ALTER TABLE ciclos_compostagem
  DROP INDEX uq_ciclo_aberto_por_composteira,
  DROP COLUMN composteira_em_aberto;

ALTER TABLE ciclos_compostagem
  ADD COLUMN composteira_em_aberto INT UNSIGNED
    GENERATED ALWAYS AS (
      CASE WHEN status IN ('ENCHIMENTO', 'ATIVA', 'MATURACAO') THEN composteira_id END
    ) VIRTUAL,
  ADD UNIQUE KEY uq_ciclo_aberto_por_composteira (composteira_em_aberto);
