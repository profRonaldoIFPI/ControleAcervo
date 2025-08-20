const express = require('express')
const session = require('express-session')
const SequelizeStore = require('connect-session-sequelize')(session.Store)
const app = express()
const connection = require('./database/database')
const pessoaController = require('./controllers/pessoaController')
const objetoController = require('./controllers/objetoController')
const emprestimoController = require('./controllers/emprestimoController')
const authController = require('./controllers/authController')
const colecaoController = require('./controllers/colecaoController')
const dashboardController = require('./controllers/dashboardController')
const { loadUser } = require('./middleware/auth')
require('./models/associations')

app.set('view engine','ejs')

// Configuração de sessões
const sessionStore = new SequelizeStore({
   db: connection
})

app.use(session({
   secret: 'controle-acervo-2v-secret-key',
   store: sessionStore,
   resave: false,
   saveUninitialized: false,
   cookie: {
      secure: false, // true apenas em HTTPS
      maxAge: 24 * 60 * 60 * 1000 // 24 horas
   }
}))

sessionStore.sync()

app.use(express.urlencoded({extended:true})) //para usar post
app.use(express.json()) //para usar json
app.use(express.static('public')) //diretorio do conteúdo estático (css, js)

// Middleware para carregar usuário em todas as rotas
app.use(loadUser)

// Rotas de autenticação
app.use('/', authController)

// Rota do dashboard
app.use('/dashboard', dashboardController)

// Rotas de coleções
app.use('/colecoes', colecaoController)

// Rotas padronizadas (plural)
app.use('/pessoas', pessoaController)
app.use('/objetos', objetoController)
app.use('/emprestimos', emprestimoController)

connection.authenticate()
   .then(()=>{
      connection.sync({force: false})  //(re)cria as tabelas (models)[true = drop & create]
      console.log('Conexão com SGDB:\t[ok]')
   })
   .catch((err)=>{
      console.log('Conexão com SGDB:\t[falhou]\n'+err)
   })

app.get('/',(req, res)=>{ 
   if (req.user) {
      res.redirect('/dashboard')
   } else {
      res.redirect('/login')
   }
})

const PORT = 8080;

app.listen(PORT,()=>{
   console.log(`Servidor on-line na porta ${PORT}!`)
})