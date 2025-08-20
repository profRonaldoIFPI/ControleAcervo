# Documento de Requisitos do Produto - 2V: Vai e Volta

## 1. Product Overview
O "2V: Vai e Volta" é uma evolução do sistema "Controle de Acervo" para uma aplicação multiusuário que permite gerenciar coleções de objetos com controle de permissões e rastreamento de empréstimos.

O sistema resolve o problema de gestão descentralizada de acervos, permitindo que múltiplos usuários criem e gerenciem suas próprias coleções, atribuam permissões a outros usuários e controlem empréstimos de forma organizada e segura.

O produto visa atender organizações, bibliotecas, museus e colecionadores que precisam de um sistema colaborativo para gestão de acervos com controle de acesso granular.

## 2. Core Features

### 2.1 User Roles
| Role | Registration Method | Core Permissions |
|------|---------------------|------------------|
| Admin | Cadastro direto ou promoção por outro admin | Pode criar, editar e excluir qualquer coleção e objeto; pode atribuir papel admin; pode gerenciar qualquer coleção; pode dar permissões de gerenciamento |
| Comum | Cadastro por email | Pode gerenciar apenas coleções próprias ou com permissão explícita; pode criar objetos apenas em coleções que gerencia |

### 2.2 Feature Module
Nossa aplicação "2V: Vai e Volta" consiste nas seguintes páginas principais:
1. **Página de Login**: formulário de autenticação, link para cadastro
2. **Página de Cadastro**: formulário de registro de usuário, validação de dados
3. **Dashboard**: lista de coleções gerenciáveis pelo usuário, navegação principal
4. **Gestão de Coleções**: criação, listagem, edição e exclusão de coleções
5. **Gestão de Objetos**: criação, listagem, edição e exclusão de objetos por coleção
6. **Gestão de Pessoas**: cadastro e listagem de pessoas para empréstimos
7. **Gestão de Empréstimos**: registro, listagem e controle de empréstimos
8. **Gestão de Usuários**: listagem e gerenciamento de usuários (apenas admin)

### 2.3 Page Details
| Page Name | Module Name | Feature description |
|-----------|-------------|---------------------|
| Login | Formulário de Autenticação | Validar credenciais (email/senha), criar sessão, redirecionar para dashboard |
| Login | Link para Cadastro | Navegar para página de registro de novo usuário |
| Cadastro | Formulário de Registro | Coletar dados (nome_usuario, email, senha), validar unicidade, hash da senha, criar usuário |
| Dashboard | Lista de Coleções | Exibir coleções que o usuário pode gerenciar, filtrar por permissões, links para ações |
| Dashboard | Navegação Principal | Menu com acesso a todas as funcionalidades permitidas ao usuário |
| Gestão de Coleções | CRUD de Coleções | Criar, listar, editar e excluir coleções respeitando permissões do usuário |
| Gestão de Coleções | Gerenciamento de Permissões | Atribuir/remover permissões de gerenciamento a outros usuários (apenas admin) |
| Gestão de Objetos | CRUD de Objetos | Criar, listar, editar e excluir objetos dentro de coleções permitidas |
| Gestão de Objetos | Associação a Coleções | Vincular objetos a coleções específicas, validar permissões |
| Gestão de Pessoas | CRUD de Pessoas | Manter cadastro de pessoas para empréstimos (nome, CPF, email, telefone) |
| Gestão de Empréstimos | Controle de Empréstimos | Registrar empréstimos, definir prazos, marcar devoluções, validar permissões |
| Gestão de Usuários | Administração de Usuários | Listar usuários, alterar papéis, gerenciar permissões (apenas admin) |

## 3. Core Process

**Fluxo do Usuário Comum:**
1. Acessa página de login ou se cadastra
2. Após autenticação, é direcionado ao dashboard
3. Visualiza apenas coleções que criou ou tem permissão para gerenciar
4. Pode criar novas coleções (torna-se criador)
5. Dentro de coleções permitidas, pode gerenciar objetos
6. Pode registrar empréstimos de objetos de suas coleções
7. Pode cadastrar pessoas para empréstimos

**Fluxo do Usuário Admin:**
1. Possui todos os privilégios do usuário comum
2. Pode acessar qualquer coleção, independente do criador
3. Pode atribuir permissões de gerenciamento de coleções a outros usuários
4. Pode promover usuários comuns para admin
5. Pode gerenciar todos os usuários do sistema

```mermaid
graph TD
    A[Login/Cadastro] --> B[Dashboard]
    B --> C[Gestão de Coleções]
    B --> D[Gestão de Objetos]
    B --> E[Gestão de Pessoas]
    B --> F[Gestão de Empréstimos]
    B --> G[Gestão de Usuários - Admin]
    C --> H[Criar Coleção]
    C --> I[Editar Coleção]
    C --> J[Gerenciar Permissões - Admin]
    D --> K[Criar Objeto]
    D --> L[Editar Objeto]
    F --> M[Registrar Empréstimo]
    F --> N[Marcar Devolução]
```

## 4. User Interface Design

### 4.1 Design Style
- **Cores primárias**: Cinza escuro (#424242) para backgrounds, branco para cards
- **Cores secundárias**: Verde para ações positivas, vermelho para alertas
- **Estilo de botões**: Material Design com efeitos waves, bordas arredondadas
- **Fonte**: Roboto (padrão Material Design), tamanhos 14px-16px para texto, 18px-24px para títulos
- **Layout**: Card-based com navegação superior, design responsivo mobile-first
- **Ícones**: Material Icons para consistência visual

### 4.2 Page Design Overview
| Page Name | Module Name | UI Elements |
|-----------|-------------|-------------|
| Login | Formulário de Autenticação | Card centralizado, logo à esquerda, campos com ícones prefix, botão Material Design cinza escuro, layout responsivo |
| Dashboard | Lista de Coleções | Cards em grid responsivo, ícones de ação, cores diferenciadas por status, navegação superior |
| Gestão de Coleções | CRUD Interface | Tabela responsiva com ações inline, modal para edição, botões flutuantes para criação |
| Gestão de Objetos | Lista por Coleção | Cards com imagens, status visual (disponível/emprestado), filtros por coleção |
| Gestão de Empréstimos | Controle de Status | Timeline visual, badges de status, alertas para prazos vencidos |

### 4.3 Responsiveness
O produto é mobile-first com adaptação progressiva para desktop. Inclui otimização para touch em dispositivos móveis, com elementos de interface adequadamente dimensionados para interação por toque e navegação simplificada em telas menores.