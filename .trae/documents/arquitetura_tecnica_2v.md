# Documento de Arquitetura Técnica - 2V: Vai e Volta

## 1. Architecture design

```mermaid
graph TD
    A[User Browser] --> B[Express.js Application]
    B --> C[EJS Template Engine]
    B --> D[Sequelize ORM]
    D --> E[SQLite Database]
    B --> F[bcrypt Authentication]
    B --> G[Express Session]

    subgraph "Frontend Layer"
        C
        H[Materialize CSS]
        I[jQuery]
    end

    subgraph "Backend Layer"
        B
        F
        G
        J[Controllers]
        K[Models]
        L[Middleware]
    end

    subgraph "Data Layer"
        D
        E
    end
```

## 2. Technology Description
- Frontend: EJS@3.1.10 + Materialize CSS@1.0.0 + jQuery@3.7.1
- Backend: Express.js@4.19.2 + bcrypt + express-session
- ORM: Sequelize@6.37.3
- Database: SQLite@5.1.6
- Build: Node.js (sem bundler, arquivos estáticos servidos diretamente)

## 3. Route definitions
| Route | Purpose |
|-------|----------|
| / | Dashboard principal, redireciona para login se não autenticado |
| /login | Página de login, autenticação de usuários |
| /registro | Página de cadastro de novos usuários |
| /logout | Logout e destruição de sessão |
| /dashboard | Dashboard com coleções do usuário autenticado |
| /colecao/* | CRUD de coleções (listar, criar, editar, excluir) |
| /objeto/* | CRUD de objetos por coleção |
| /pessoa/* | CRUD de pessoas (mantido da versão atual) |
| /emprestimo/* | CRUD de empréstimos com validação de permissões |
| /usuario/* | Gestão de usuários (apenas admin) |
| /permissao/* | Gestão de permissões de coleções (apenas admin) |

## 4. API definitions
Como a aplicação não utiliza API REST, as interações são feitas via formulários HTML e renderização server-side:

### 4.1 Autenticação
```
POST /login
```
Request (form-data):
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| email | string | true | Email do usuário |
| password | string | true | Senha em texto plano |

Response: Redirect para dashboard ou retorno com erro

```
POST /registro
```
Request (form-data):
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| nome_usuario | string | true | Nome de usuário único |
| email | string | true | Email único |
| password | string | true | Senha (será hasheada) |

### 4.2 Gestão de Coleções
```
POST /colecao/criar
```
Request (form-data):
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| nome | string | true | Nome da coleção |
| descricao | string | false | Descrição da coleção |

```
POST /colecao/editar/:id
```
Request (form-data):
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| nome | string | true | Nome atualizado |
| descricao | string | false | Descrição atualizada |

### 4.3 Gestão de Objetos
```
POST /objeto/criar
```
Request (form-data):
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| nome | string | true | Nome do objeto |
| descricao | string | true | Descrição do objeto |
| valor | decimal | false | Valor do objeto |
| data_aquisicao | date | false | Data de aquisição |
| observacoes | string | false | Observações |
| id_colecao | integer | true | ID da coleção |

## 5. Server architecture diagram
```mermaid
graph TD
    A[HTTP Request] --> B[Express Router]
    B --> C[Authentication Middleware]
    C --> D[Authorization Middleware]
    D --> E[Controller Layer]
    E --> F[Service Layer]
    F --> G[Model Layer - Sequelize]
    G --> H[(SQLite Database)]
    
    E --> I[EJS Template Engine]
    I --> J[HTML Response]
    
    subgraph "Middleware Stack"
        C
        D
        K[Session Management]
        L[Error Handling]
    end
    
    subgraph "Business Logic"
        E
        F
    end
    
    subgraph "Data Access"
        G
        H
    end
```

## 6. Data model

### 6.1 Data model definition
```mermaid
erDiagram
    USUARIO ||--o{ COLECAO : cria
    USUARIO ||--o{ GERENCIAMENTO_COLECAO : gerencia
    COLECAO ||--o{ GERENCIAMENTO_COLECAO : "é gerenciada por"
    COLECAO ||--o{ OBJETOS_COLECAO : contem
    OBJETO ||--o{ OBJETOS_COLECAO : "pertence a"
    OBJETO ||--o{ EMPRESTIMO : "é emprestado"
    PESSOA ||--o{ EMPRESTIMO : "recebe emprestimo"

    USUARIO {
        int id PK
        string nome_usuario UK
        string email UK
        string senha_hash
        string papel
        datetime createdAt
        datetime updatedAt
    }
    
    COLECAO {
        int id PK
        string nome
        string descricao
        int id_usuario_criador FK
        datetime createdAt
        datetime updatedAt
    }
    
    OBJETO {
        int id PK
        string nome
        string descricao
        string tipo
        date data_aquisicao
        decimal valor
        string observacoes
        boolean status
        datetime createdAt
        datetime updatedAt
    }
    
    PESSOA {
        int id PK
        string nome
        string cpf UK
        string telefone
        string email
        string endereco
        datetime createdAt
        datetime updatedAt
    }
    
    EMPRESTIMO {
        int id PK
        date data_devolucao
        boolean devolvido
        int pessoaId FK
        int objetoId FK
        datetime createdAt
        datetime updatedAt
    }
    
    OBJETOS_COLECAO {
        int id_objeto FK
        int id_colecao FK
        datetime createdAt
        datetime updatedAt
    }
    
    GERENCIAMENTO_COLECAO {
        int id_usuario FK
        int id_colecao FK
        datetime createdAt
        datetime updatedAt
    }
```

### 6.2 Data Definition Language

**Tabela Usuario**
```sql
-- Criar tabela de usuários
CREATE TABLE usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome_usuario VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    senha_hash VARCHAR(255) NOT NULL,
    papel VARCHAR(20) DEFAULT 'comum' CHECK (papel IN ('admin', 'comum')),
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Índices para performance
CREATE INDEX idx_usuarios_email ON usuarios(email);
CREATE INDEX idx_usuarios_nome_usuario ON usuarios(nome_usuario);
```

**Tabela Colecao**
```sql
-- Criar tabela de coleções
CREATE TABLE colecaos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome VARCHAR(255) NOT NULL,
    descricao TEXT,
    id_usuario_criador INTEGER NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_usuario_criador) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- Índices
CREATE INDEX idx_colecaos_usuario_criador ON colecaos(id_usuario_criador);
CREATE INDEX idx_colecaos_nome ON colecaos(nome);
```

**Tabela ObjetosColecao (Junção N:N)**
```sql
-- Tabela de junção objetos-coleções
CREATE TABLE objetos_colecaos (
    id_objeto INTEGER NOT NULL,
    id_colecao INTEGER NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_objeto, id_colecao),
    FOREIGN KEY (id_objeto) REFERENCES objetos(id) ON DELETE CASCADE,
    FOREIGN KEY (id_colecao) REFERENCES colecaos(id) ON DELETE CASCADE
);
```

**Tabela GerenciamentoColecao (Junção N:N)**
```sql
-- Tabela de gerenciamento de coleções
CREATE TABLE gerenciamento_colecaos (
    id_usuario INTEGER NOT NULL,
    id_colecao INTEGER NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_usuario, id_colecao),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (id_colecao) REFERENCES colecaos(id) ON DELETE CASCADE
);
```

**Dados Iniciais**
```sql
-- Inserir usuário admin padrão
INSERT INTO usuarios (nome_usuario, email, senha_hash, papel) 
VALUES ('admin', 'admin@2v.com', '$2b$10$exemplo_hash_bcrypt', 'admin');

-- Inserir coleção exemplo
INSERT INTO colecaos (nome, descricao, id_usuario_criador)
VALUES ('Coleção Inicial', 'Primeira coleção do sistema', 1);
```

**Modificações nas Tabelas Existentes**
```sql
-- Adicionar campos de auditoria se não existirem
ALTER TABLE objetos ADD COLUMN createdAt DATETIME DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE objetos ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE pessoas ADD COLUMN createdAt DATETIME DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE pessoas ADD COLUMN updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP;

-- Garantir unicidade do CPF
CREATE UNIQUE INDEX idx_pessoas_cpf ON pessoas(cpf);
```