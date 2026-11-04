USE db_composteira;

-- =============================================================================
-- 09: compostagem que já estava em andamento quando a célula foi fechada no app.
-- Rode UMA vez, depois do 08.
--
-- Ao fechar a célula, o produtor pode informar que a leira já compostava havia N dias (começou
-- antes de usar o app). A data_fechamento passa a ser N dias atrás, para os prazos e a previsão
-- de término contarem esse tempo, e N fica registrado aqui para auditoria: esses dias foram
-- informados, não medidos. NULL = compostagem nova (a célula foi fechada de fato naquele momento).
-- =============================================================================

ALTER TABLE ciclos_compostagem
  ADD COLUMN dias_em_andamento_ao_fechar SMALLINT UNSIGNED NULL AFTER data_fechamento;
