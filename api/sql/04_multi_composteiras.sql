USE db_composteira;

-- =============================================================================
-- 04: várias composteiras (células), anti-spam no banco e selo sanitário.
-- Rode UMA vez, depois de init.sql, 02_ciclos.sql e 03_quantidade_animais.sql.
-- Requer MySQL 8 (usa colunas geradas e funções de janela).
-- =============================================================================

-- 1) Composteiras físicas da granja ------------------------------------------
CREATE TABLE IF NOT EXISTS composteiras (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(80) NOT NULL,
  status ENUM('ATIVA', 'INATIVA') NOT NULL DEFAULT 'ATIVA',
  PRIMARY KEY (id),
  UNIQUE KEY uq_composteiras_nome (nome)
) ENGINE=InnoDB;

-- Composteira padrão: recebe os ciclos e leituras que já existiam e as leituras de
-- firmwares do ESP32 que ainda não enviam composteira_id.
INSERT INTO composteiras (id, nome) VALUES (1, 'Composteira 1')
  ON DUPLICATE KEY UPDATE nome = nome;

-- 2) Ciclos: vínculo com a composteira, anti-spam e selo sanitário -------------
ALTER TABLE ciclos_compostagem
  ADD COLUMN composteira_id INT UNSIGNED NULL AFTER id,
  ADD COLUMN ultimo_alerta_temperatura DATETIME NULL DEFAULT NULL,
  ADD COLUMN ultimo_alerta_amonia DATETIME NULL DEFAULT NULL,
  ADD COLUMN patogenos_eliminados BOOLEAN NOT NULL DEFAULT FALSE;

-- "id > 0" satisfaz o modo Safe Updates do MySQL Workbench (que bloqueia UPDATE sem filtro por chave).
UPDATE ciclos_compostagem SET composteira_id = 1 WHERE id > 0 AND composteira_id IS NULL;

ALTER TABLE ciclos_compostagem
  MODIFY COLUMN composteira_id INT UNSIGNED NOT NULL,
  ADD CONSTRAINT fk_ciclos_composteira FOREIGN KEY (composteira_id)
    REFERENCES composteiras (id),
  -- "Um ciclo em aberto por composteira" garantido pelo próprio banco: a coluna gerada
  -- vale o id da composteira enquanto o ciclo está aberto e NULL depois (NULLs não colidem).
  ADD COLUMN composteira_em_aberto INT UNSIGNED
    GENERATED ALWAYS AS (CASE WHEN status IN ('ENCHIMENTO', 'ATIVA') THEN composteira_id END) VIRTUAL,
  ADD UNIQUE KEY uq_ciclo_aberto_por_composteira (composteira_em_aberto),
  ADD INDEX idx_ciclos_composteira (composteira_id, status);

-- 3) Leituras: de qual composteira vem cada telemetria ------------------------
ALTER TABLE leituras_sensores
  ADD COLUMN composteira_id INT UNSIGNED NOT NULL DEFAULT 1 AFTER id,
  ADD CONSTRAINT fk_leituras_composteira FOREIGN KEY (composteira_id)
    REFERENCES composteiras (id),
  ADD INDEX idx_leituras_composteira_data (composteira_id, data_hora);
