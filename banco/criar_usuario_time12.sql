/* =====================================================================
   PI-II-TIME12 - Cria o usuario (schema) do time no Oracle
   Autora: Letícia Leme Medeiros RA 26001789

   Rodar UMA vez so, por uma pessoa so:
     - Oracle Cloud: Database Actions > SQL, logado como ADMIN
     - Docker / Oracle no PC: conectado como SYSTEM em localhost:1521/FREEPDB1

   Antes de rodar, troque a senha abaixo. Regras da Oracle Cloud:
   12 a 30 caracteres, com letra maiuscula, minuscula e numero,
   sem aspas duplas e sem a palavra time12 dentro dela.
   ===================================================================== */

CREATE USER time12 IDENTIFIED BY "TroqueEstaSenha2026";

-- o minimo para entrar e criar as tabelas, a view e os ids automaticos
GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE SEQUENCE TO time12;

-- espaco para guardar os dados: deixe so a linha do seu caso
ALTER USER time12 QUOTA UNLIMITED ON DATA;      -- Oracle Cloud (Autonomous)
-- ALTER USER time12 QUOTA UNLIMITED ON USERS;  -- Docker / Oracle no PC


/* So na Oracle Cloud: libera o TIME12 para entrar no Database Actions
   (o SQL pelo navegador). No Docker, apague este bloco. */
BEGIN
  ORDS_ADMIN.ENABLE_SCHEMA(
    p_enabled             => TRUE,
    p_schema              => 'TIME12',
    p_url_mapping_type    => 'BASE_PATH',
    p_url_mapping_pattern => 'time12',
    p_auto_rest_auth      => TRUE
  );
  COMMIT;
END;
/
