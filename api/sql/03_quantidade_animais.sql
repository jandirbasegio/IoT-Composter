USE db_composteira;

-- Permite registrar vários animais de peso parecido em um único lançamento.
ALTER TABLE eventos_animais
  ADD COLUMN quantidade INT UNSIGNED NOT NULL DEFAULT 1 AFTER peso_estimado_kg;
