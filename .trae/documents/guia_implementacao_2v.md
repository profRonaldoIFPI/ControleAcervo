# Guia de Implementação - 2V: Vai e Volta

## 1. Visão Geral da Migração

Este documento detalha os passos necessários para evoluir o sistema "Controle de Acervo" para "2V: Vai e Volta", implementando funcionalidades multiusuário com autenticação e controle de permissões.

### 1.1 Dependências Adicionais Necessárias
```json
{
  "bcrypt": "^5.1.0",
  "express-session": "^1.17.3",
  "connect-session-sequelize": "^7.1.7",
  "express-validator": "^7.0.1"
}
```

## 2. Implementação do Backend

### 2.1 Novos Modelos Sequelize

**models/Usuario.js**
```javascript
const Sequelize = require('sequelize')
const connection = require('../database/database')
const bcrypt = require('bcrypt')

const Usuario = connection.define('usuarios', {
    nome_usuario: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true
    },
    email: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
        validate: {
            isEmail: true
        }
    },
    senha_hash: {
        type: Sequelize.STRING,
        allowNull: false
    },
    papel: {
        type: Sequelize.ENUM('admin', 'comum'),
        defaultValue: 'comum',
        allowNull: false
    }
}, {
    hooks: {
        beforeCreate: async (usuario) => {
            if (usuario.senha_hash) {
                usuario.senha_hash = await bcrypt.hash(usuario.senha_hash, 10)
            }
        },
        beforeUpdate: async (usuario) => {
            if (usuario.changed('senha_hash')) {
                usuario.senha_hash = await bcrypt.hash(usuario.senha_hash, 10)
            }
        }
    }
})

// Método para verificar senha
Usuario.prototype.verificarSenha = async function(senha) {
    return await bcrypt.compare(senha, this.senha_hash)
}

module.exports = Usuario
```

**models/Colecao.js**
```javascript
const Sequelize = require('sequelize')
const connection = require('../database/database')

const Colecao = connection.define('colecaos', {
    nome: {
        type: Sequelize.STRING,
        allowNull: false
    },
    descricao: {
        type: Sequelize.TEXT,
        allowNull: true
    },
    id_usuario_criador: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
            model: 'usuarios',
            key: 'id'
        }
    }
})

module.exports = Colecao
```

### 2.2 Relacionamentos entre Modelos

**models/associations.js**
```javascript
const Usuario = require('./Usuario')
const Colecao = require('./Colecao')
const Objeto = require('./Objeto')
const Pessoa = require('./Pessoa')
const Emprestimo = require('./Emprestimo')

// Relacionamentos Usuario-Colecao
Usuario.hasMany(Colecao, { 
    foreignKey: 'id_usuario_criador',
    as: 'colecoesCriadas'
})
Colecao.belongsTo(Usuario, { 
    foreignKey: 'id_usuario_criador',
    as: 'criador'
})

// Relacionamento N:N - Gerenciamento de Coleções
Usuario.belongsToMany(Colecao, {
    through: 'gerenciamento_colecaos',
    as: 'colecoesGerenciadas',
    foreignKey: 'id_usuario',
    otherKey: 'id_colecao'
})
Colecao.belongsToMany(Usuario, {
    through: 'gerenciamento_colecaos',
    as: 'gerenciadores',
    foreignKey: 'id_colecao',
    otherKey: 'id_usuario'
})

// Relacionamento N:N - Objetos em Coleções
Objeto.belongsToMany(Colecao, {
    through: 'objetos_colecaos',
    as: 'colecoes',
    foreignKey: 'id_objeto',
    otherKey: 'id_colecao'
})
Colecao.belongsToMany(Objeto, {
    through: 'objetos_colecaos',
    as: 'objetos',
    foreignKey: 'id_colecao',
    otherKey: 'id_objeto'
})

// Manter relacionamentos existentes de Emprestimo
Pessoa.hasMany(Emprestimo)
Emprestimo.belongsTo(Pessoa)
Objeto.hasMany(Emprestimo)
Emprestimo.belongsTo(Objeto)

module.exports = {
    Usuario,
    Colecao,
    Objeto,
    Pessoa,
    Emprestimo
}
```

### 2.3 Middleware de Autenticação e Autorização

**middleware/auth.js**
```javascript
const { Usuario, Colecao } = require('../models/associations')

// Middleware para verificar se usuário está logado
const requireAuth = (req, res, next) => {
    if (req.session && req.session.userId) {
        return next()
    } else {
        return res.redirect('/login')
    }
}

// Middleware para verificar se usuário é admin
const requireAdmin = async (req, res, next) => {
    try {
        if (!req.session || !req.session.userId) {
            return res.redirect('/login')
        }
        
        const usuario = await Usuario.findByPk(req.session.userId)
        if (!usuario || usuario.papel !== 'admin') {
            return res.status(403).render('error', { 
                message: 'Acesso negado. Apenas administradores.' 
            })
        }
        
        req.user = usuario
        next()
    } catch (error) {
        console.error('Erro no middleware admin:', error)
        res.status(500).render('error', { message: 'Erro interno do servidor' })
    }
}

// Middleware para verificar permissão de gerenciar coleção
const requireColecaoPermission = async (req, res, next) => {
    try {
        const colecaoId = req.params.id || req.body.id_colecao
        const userId = req.session.userId
        
        const usuario = await Usuario.findByPk(userId)
        
        // Admin tem acesso a tudo
        if (usuario.papel === 'admin') {
            req.user = usuario
            return next()
        }
        
        // Verificar se é criador ou tem permissão
        const colecao = await Colecao.findByPk(colecaoId, {
            include: [{
                model: Usuario,
                as: 'gerenciadores',
                where: { id: userId },
                required: false
            }]
        })
        
        if (!colecao) {
            return res.status(404).render('error', { message: 'Coleção não encontrada' })
        }
        
        const temPermissao = colecao.id_usuario_criador === userId || 
                           colecao.gerenciadores.length > 0
        
        if (!temPermissao) {
            return res.status(403).render('error', { 
                message: 'Você não tem permissão para gerenciar esta coleção' 
            })
        }
        
        req.user = usuario
        req.colecao = colecao
        next()
    } catch (error) {
        console.error('Erro no middleware de permissão:', error)
        res.status(500).render('error', { message: 'Erro interno do servidor' })
    }
}

// Middleware para carregar usuário na sessão
const loadUser = async (req, res, next) => {
    if (req.session && req.session.userId) {
        try {
            const usuario = await Usuario.findByPk(req.session.userId)
            req.user = usuario
            res.locals.user = usuario
        } catch (error) {
            console.error('Erro ao carregar usuário:', error)
        }
    }
    next()
}

module.exports = {
    requireAuth,
    requireAdmin,
    requireColecaoPermission,
    loadUser
}
```

### 2.4 Controladores Principais

**controllers/authController.js**
```javascript
const express = require('express')
const router = express.Router()
const { body, validationResult } = require('express-validator')
const { Usuario } = require('../models/associations')

// GET /login
router.get('/login', (req, res) => {
    if (req.session && req.session.userId) {
        return res.redirect('/dashboard')
    }
    res.render('login', { errors: [], formData: {} })
})

// POST /login
router.post('/login', [
    body('email').isEmail().withMessage('Email inválido'),
    body('password').notEmpty().withMessage('Senha é obrigatória')
], async (req, res) => {
    try {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            return res.render('login', { 
                errors: errors.array(), 
                formData: req.body 
            })
        }
        
        const { email, password } = req.body
        const usuario = await Usuario.findOne({ where: { email } })
        
        if (!usuario || !(await usuario.verificarSenha(password))) {
            return res.render('login', { 
                errors: [{ msg: 'Email ou senha incorretos' }], 
                formData: req.body 
            })
        }
        
        req.session.userId = usuario.id
        res.redirect('/dashboard')
    } catch (error) {
        console.error('Erro no login:', error)
        res.render('login', { 
            errors: [{ msg: 'Erro interno do servidor' }], 
            formData: req.body 
        })
    }
})

// GET /registro
router.get('/registro', (req, res) => {
    res.render('registro', { errors: [], formData: {} })
})

// POST /registro
router.post('/registro', [
    body('nome_usuario').isLength({ min: 3 }).withMessage('Nome de usuário deve ter pelo menos 3 caracteres'),
    body('email').isEmail().withMessage('Email inválido'),
    body('password').isLength({ min: 6 }).withMessage('Senha deve ter pelo menos 6 caracteres')
], async (req, res) => {
    try {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            return res.render('registro', { 
                errors: errors.array(), 
                formData: req.body 
            })
        }
        
        const { nome_usuario, email, password } = req.body
        
        // Verificar se usuário já existe
        const usuarioExistente = await Usuario.findOne({
            where: {
                [Op.or]: [{ email }, { nome_usuario }]
            }
        })
        
        if (usuarioExistente) {
            return res.render('registro', { 
                errors: [{ msg: 'Email ou nome de usuário já cadastrado' }], 
                formData: req.body 
            })
        }
        
        const usuario = await Usuario.create({
            nome_usuario,
            email,
            senha_hash: password // Será hasheada pelo hook
        })
        
        req.session.userId = usuario.id
        res.redirect('/dashboard')
    } catch (error) {
        console.error('Erro no registro:', error)
        res.render('registro', { 
            errors: [{ msg: 'Erro interno do servidor' }], 
            formData: req.body 
        })
    }
})

// POST /logout
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Erro ao fazer logout:', err)
        }
        res.redirect('/login')
    })
})

module.exports = router
```

## 3. Configuração da Aplicação Principal

**main.js (atualizado)**
```javascript
const express = require('express')
const session = require('express-session')
const SequelizeStore = require('connect-session-sequelize')(session.Store)
const app = express()
const connection = require('./database/database')

// Importar controladores
const authController = require('./controllers/authController')
const pessoaController = require('./controllers/pessoaController')
const objetoController = require('./controllers/objetoController')
const emprestimoController = require('./controllers/emprestimoController')
const colecaoController = require('./controllers/colecaoController')
const dashboardController = require('./controllers/dashboardController')

// Importar middleware
const { loadUser, requireAuth } = require('./middleware/auth')

// Configurar sessões
const sessionStore = new SequelizeStore({
    db: connection
})

app.use(session({
    secret: 'seu-secret-muito-seguro-aqui',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false, // true em produção com HTTPS
        maxAge: 24 * 60 * 60 * 1000 // 24 horas
    }
}))

sessionStore.sync()

app.set('view engine', 'ejs')
app.use(express.urlencoded({ extended: true }))
app.use(express.json())
app.use(express.static('public'))

// Middleware global para carregar usuário
app.use(loadUser)

// Rotas públicas
app.use('/', authController)

// Rotas protegidas
app.use('/dashboard', requireAuth, dashboardController)
app.use('/pessoa', requireAuth, pessoaController)
app.use('/objeto', requireAuth, objetoController)
app.use('/emprestimo', requireAuth, emprestimoController)
app.use('/colecao', requireAuth, colecaoController)

// Rota raiz
app.get('/', (req, res) => {
    if (req.session && req.session.userId) {
        res.redirect('/dashboard')
    } else {
        res.redirect('/login')
    }
})

// Inicializar banco e associações
require('./models/associations')

connection.authenticate()
    .then(() => {
        connection.sync({ force: false })
        console.log('Conexão com SGDB:\t[ok]')
    })
    .catch((err) => {
        console.log('Conexão com SGDB:\t[falhou]\n' + err)
    })

const PORT = 8080
app.listen(PORT, () => {
    console.log(`Servidor on-line na porta ${PORT}!`)
})
```

## 4. Considerações de Segurança

### 4.1 Validação de Dados
- Usar express-validator para validação de entrada
- Sanitizar dados antes de salvar no banco
- Validar unicidade de email e nome de usuário
- Validar formato de CPF na entidade Pessoa

### 4.2 Autenticação
- Senhas hasheadas com bcrypt (salt rounds: 10)
- Sessões seguras com express-session
- Timeout de sessão configurável
- Logout seguro com destruição de sessão

### 4.3 Autorização
- Middleware de verificação de permissões
- Controle granular por coleção
- Separação clara entre papéis admin e comum
- Validação de propriedade de recursos

## 5. Próximos Passos de Implementação

1. **Instalar dependências adicionais**
2. **Criar novos modelos** (Usuario, Colecao)
3. **Implementar middleware de autenticação**
4. **Criar controladores de autenticação**
5. **Atualizar controladores existentes** com validação de permissões
6. **Criar views para login, registro e dashboard**
7. **Atualizar views existentes** com controle de acesso
8. **Implementar testes** de funcionalidade
9. **Configurar ambiente de produção**

## 6. Estrutura de Arquivos Atualizada

```
ControleAcervo/
├── controllers/
│   ├── authController.js          # NOVO
│   ├── colecaoController.js       # NOVO
│   ├── dashboardController.js     # NOVO
│   ├── emprestimoController.js    # ATUALIZAR
│   ├── objetoController.js        # ATUALIZAR
│   └── pessoaController.js        # MANTER
├── middleware/
│   └── auth.js                    # NOVO
├── models/
│   ├── associations.js           # NOVO
│   ├── Usuario.js                 # NOVO
│   ├── Colecao.js                 # NOVO
│   ├── Emprestimo.js             # ATUALIZAR
│   ├── Objeto.js                 # MANTER
│   └── Pessoa.js                 # MANTER
├── views/
│   ├── login.ejs                 # MOVER de views_modelo
│   ├── registro.ejs              # NOVO
│   ├── dashboard.ejs             # NOVO
│   ├── colecaoForm.ejs           # NOVO
│   ├── colecaoLista.ejs          # NOVO
│   └── ... (views existentes)    # ATUALIZAR
└── main.js                       # ATUALIZAR
```