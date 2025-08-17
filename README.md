# Sistema de Controle de Acervo

Um sistema CRUD genérico para controle de acervo desenvolvido com Node.js, Express, EJS e SQLite.

## Pré-requisitos

- Node.js (versão 14 ou superior)
- npm (gerenciador de pacotes do Node.js)

## Configuração do Banco de Dados

O projeto utiliza SQLite como banco de dados, que é um banco de dados leve e não requer instalação separada. O arquivo do banco de dados será criado automaticamente na pasta `database/` com o nome `controle.db` quando você executar a aplicação pela primeira vez.

### Vantagens do SQLite:
- Não requer instalação de servidor de banco de dados
- Arquivo único e portável
- Ideal para desenvolvimento e aplicações pequenas/médias
- Zero configuração necessária

## Instalação e Execução

### 1. Clonar o repositório
```bash
git clone <url-do-repositorio>
cd ControleAcervo
```

### 2. Instalar dependências
```bash
npm install
```

### 3. Executar o projeto
```bash
npm start
```

Ou para desenvolvimento:
```bash
npm run dev
```

### 4. Acessar a aplicação

Abra seu navegador e acesse: http://localhost:8080

## Estrutura do Projeto

```
ControleAcervo/
├── controllers/          # Controladores das rotas
│   ├── emprestimoController.js
│   ├── objetoController.js
│   └── pessoaController.js
├── database/            # Configuração do banco de dados
│   └── database.js
├── models/              # Modelos do Sequelize
│   ├── Emprestimo.js
│   ├── Objeto.js
│   └── Pessoa.js
├── public/              # Arquivos estáticos
│   ├── css/
│   └── js/
├── views/               # Templates EJS
│   ├── partials/
│   └── *.ejs
└── main.js              # Arquivo principal
```

## Funcionalidades

- **Pessoas**: Cadastro e gerenciamento de pessoas
- **Objetos**: Cadastro e gerenciamento de objetos do acervo
- **Empréstimos**: Controle de empréstimos de objetos

## Tecnologias Utilizadas

- **Backend**: Node.js, Express.js
- **Template Engine**: EJS
- **Banco de Dados**: SQLite
- **ORM**: Sequelize
- **Frontend**: Materialize CSS, jQuery

## Solução de Problemas

### Erro de Conexão com o Banco

Se você receber erro de conexão:

1. Verifique se a pasta `database/` existe no projeto
2. Certifique-se de que o Node.js tem permissão de escrita na pasta do projeto
3. O arquivo `controle.db` será criado automaticamente na primeira execução

### Porta já em uso

Se a porta 8080 estiver em uso, você pode alterar no arquivo `main.js`:

```javascript
app.listen(3000, () => {
   console.log('Servidor on-line!')
})
```

## Autor

ronaldo.pb@ifpi.edu.br

## Licença

ISC