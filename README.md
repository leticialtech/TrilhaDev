# Sistema de Acompanhamento de Demandas de Desenvolvimento

> **Autoria deste README:** primeira versão de Letícia Leme Medeiros (RA 26001789); segunda versão de Beatriz Borelli Valadares (RA 26001106).

## Equipe

**Nome do time:** PI-II-TIME12

### Integrantes

* Beatriz Borelli Valadares RA: 26001106
* Letícia Leme Medeiros RA: 26001789
* Luísa Moraes Miguel RA: 26000274
* Nicolas Marques Linares RA: 24015266
* Sabrina Prates dos Santos RA: 26002779

## Informações Acadêmicas

* **Curso:** Engenharia de Software.
* **Componente curricular:** Projeto Integrador II.
* **Semestre/Ano:** 2º semestre de 2026.
* **Professora orientadora:** Renata Antonia Tadeu Arantes.

## Sobre o Projeto

O projeto é um **Sistema de Acompanhamento de Demandas de Desenvolvimento**, voltado para a organização e o acompanhamento de tarefas, defeitos, melhorias e atividades de documentação relacionadas a projetos de software.

O sistema permite cadastrar, visualizar, editar e cancelar demandas, atualizar o status conforme o ciclo de vida, atribuir responsáveis, alterar prioridades e prazos, registrar comentários e consultar o histórico de alterações. O acesso varia conforme o perfil do usuário: **Administrador**, **Líder de Projeto** ou **Membro da Equipe**.

O projeto integra **frontend, backend e banco de dados**, conforme os requisitos do Projeto Integrador II.

## Tecnologias

* HTML5, CSS3 e JavaScript (telas)
* Node.js (versão LTS), TypeScript e Express (API)
* Oracle Database (banco de dados), acessado pela biblioteca `oracledb`
* Git, GitHub e GitHub Projects

## Estrutura de pastas

```
PI-II-TIME12/
├── banco/                         scripts SQL do banco
│   ├── criar_usuario_time12.sql   cria o usuário (schema) TIME12
│   └── script_oracle_time12.sql   cria as tabelas, a view e os dados de teste
├── CSS/                           estilos das telas
├── HTML/                          telas do sistema
├── JS/                            JavaScript das telas
├── src/                           código da API (TypeScript)
│   ├── banco/                     conexão com o Oracle e teste de conexão
│   ├── dados/                     dados em memória da Reunião 4 (não são mais usados)
│   ├── rotas/                     rotas da API
│   ├── testes/                    teste das regras de perfil (npm run testar-permissoes)
│   ├── validacoes/                validação dos dados de uma demanda
│   ├── index.ts                   liga a API na porta 3000
│   ├── permissoes.ts              regras de cada perfil e do ciclo de vida do status
│   ├── historico.ts               grava o histórico de alterações das demandas
│   └── tipos.ts                   tipos de dados do sistema
├── testes/                        coleção do Postman para testar a API
├── .env.exemplo                   modelo do arquivo de configuração do banco
└── package.json                   dependências e comandos do projeto
```

## Pré-requisitos

* [Node.js](https://nodejs.org/) 20 ou mais novo (versão LTS)
* [Git](https://git-scm.com/), para baixar o projeto
* Um banco Oracle, de uma destas formas:
  * **Oracle no computador:** Oracle Database XE ou Oracle Database Free (instalado no Windows ou rodando no Docker)
  * **Oracle Cloud:** Autonomous Database (Always Free)
* [Oracle SQL Developer](https://www.oracle.com/database/sqldeveloper/), para rodar os scripts SQL
* [Visual Studio Code](https://code.visualstudio.com/) com a extensão **Live Server**, para abrir as telas

## 0. Baixar o projeto

```bash
git clone https://github.com/leticialtech/TrilhaDev.git
cd PI-II-TIME12
```

Ou, no GitHub, clique em **Code > Download ZIP** e extraia a pasta.

## 1. Criar o banco de dados

### 1.1. Criar o usuário TIME12

Rode o arquivo `banco/criar_usuario_time12.sql` **uma vez só**:

* **Oracle no computador:** conecte no SQL Developer como **SYSTEM**, no serviço do banco (`FREEPDB1` no Oracle Free ou `XEPDB1` no Oracle XE). No script, deixe só a linha `QUOTA UNLIMITED ON USERS` e apague o bloco `ORDS_ADMIN`.
* **Oracle Cloud:** rode no **Database Actions > SQL**, logado como **ADMIN**. Deixe a linha `QUOTA UNLIMITED ON DATA`.

Antes de rodar, troque a senha `TroqueEstaSenha2026` por uma senha sua.

### 1.2. Criar as tabelas e os dados de teste

1. No SQL Developer, crie uma conexão com o usuário **TIME12** e a senha escolhida.
2. Abra o arquivo `banco/script_oracle_time12.sql`.
3. Confira se a conexão selecionada é a do **TIME12** e aperte **F5** (Executar Script).

O script apaga as tabelas, se já existirem, e cria tudo de novo: as 10 tabelas, os índices, a view `VW_DEMANDA`, os valores fixos (perfis, tipos, prioridades e status) e os dados de teste.

## 2. Configurar a conexão com o banco

1. Copie o arquivo `.env.exemplo` e renomeie a cópia para `.env`.
2. Preencha com os dados do seu banco:

```
DB_USUARIO=time12
DB_SENHA=sua_senha
DB_CONEXAO=localhost:1521/FREEPDB1
```

* No **Oracle XE**, troque `FREEPDB1` por `XEPDB1`.
* No **Oracle Cloud**, preencha também `DB_WALLET` (a pasta da wallet baixada no painel da Oracle) e `DB_WALLET_SENHA`.

> O arquivo `.env` **não vai para o GitHub**, porque guarda a senha do banco. Cada integrante tem o seu.

## 3. Instalar e executar

No terminal, dentro da pasta do projeto:

```bash
# instala as dependências (só na primeira vez)
npm install

# testa a conexão com o banco
npm run testar-banco

# liga a API (fica rodando na porta 3000)
npm start
```

Se o `npm run testar-banco` mostrar a tabela com as demandas por status, o banco e o `.env` estão certos.

Com a API ligada, abra as telas:

1. No VS Code, clique com o botão direito em `HTML/login.html`.
2. Escolha **Open with Live Server**.
3. A tela abre em `http://127.0.0.1:5500/HTML/login.html`.

> Deixe o terminal do `npm start` aberto enquanto usa o sistema.

## 4. Usuários de teste

| Perfil | E-mail | Senha | Projetos |
|---|---|---|---|
| Administrador | carla@pi2.com | Admin123 | todos |
| Líder de Projeto | rafael@pi2.com | Lider123 | Portal do Aluno e Sistema de Estoque |
| Líder de Projeto | juliana@pi2.com | Lider456 | App de Agendamentos |
| Membro da Equipe | marcos@pi2.com | Membro123 | Portal do Aluno e Sistema de Estoque |
| Membro da Equipe | pedro@pi2.com | Membro456 | Portal do Aluno e Sistema de Estoque |
| Membro da Equipe | julia@pi2.com | Membro789 | App de Agendamentos |

Regras de cada perfil:

* O **Administrador** vê todos os projetos e todas as demandas.
* **Líder** e **Membro** veem só os projetos em que participam e as demandas atribuídas a eles. O dashboard segue a mesma regra.
* Só **Administrador** e **Líder de Projeto** cadastram, editam e cancelam demandas.
* O **Membro da Equipe** só muda o status das demandas atribuídas a ele: de Aberta para Em andamento e de Em andamento para Em revisão.

Se alguém digitar o endereço de uma tela que o seu perfil não pode usar, o sistema não mostra a tela e avisa que não tem permissão.

## 5. Testes da API (opcional)

Com o banco ligado e o `.env` configurado, confira as regras de cada perfil:

```bash
npm run testar-permissoes
```

Cada regra aparece na tela com **OK** ou **FALHA**.

Para testar as rotas de detalhes e comentários pelo Postman:

1. Ligue a API com `npm start`.
2. No Postman, clique em **Import** e escolha o arquivo `testes/detalhes_demanda.postman_collection.json`.
3. Rode as requisições. O código HTTP esperado está entre colchetes no nome de cada uma, por exemplo `[403] Usuário de fora do projeto`.

## 6. Problemas comuns

| Erro | O que fazer |
|---|---|
| `ORA-12541` (não há listener) | O Oracle está desligado. No Windows, abra `services.msc` e inicie o listener (`Oracle...TNSListener`) e o serviço do banco (`OracleServiceXE`). No Docker, ligue o container. |
| `ORA-12514` (serviço não registrado) | O nome do serviço está errado no `.env` ou no SQL Developer. Use `FREEPDB1` no Oracle Free ou `XEPDB1` no Oracle XE. |
| `ORA-01017` (usuário ou senha inválidos) | Confira `DB_USUARIO` e `DB_SENHA` no `.env`. |
| `ORA-00942` (tabela não existe) | O script `banco/script_oracle_time12.sql` ainda não foi rodado no usuário TIME12. |
| Live Server não abre (`ERR_EMPTY_RESPONSE`) | No Oracle XE, o EM Express também usa a porta 5500. Conectado como SYSDBA, rode `EXEC DBMS_XDB_CONFIG.SETHTTPSPORT(0);` para liberar a porta. |
| "Não foi possível conectar ao servidor" na tela | A API está desligada. Rode `npm start`. |

## Instituição

**Pontifícia Universidade Católica de Campinas — PUC-Campinas**

**Engenharia de Software — Projeto Integrador II**

**Campinas — SP | 2026**
