const express = require('express')
const router = express.Router()
const Objeto = require('../models/Objeto')
const Pessoa = require('../models/Pessoa')
const Emprestimo = require('../models/Emprestimo')
const Sequelize = require('sequelize')
const { body, validationResult } = require('express-validator')
const { requireAuth } = require('../middleware/auth')
const Op = Sequelize.Op

// Aplicar middleware de autenticação a todas as rotas
router.use(requireAuth)

// Rota para listar empréstimos com paginação e busca
router.get('/', async (req, res) => {
   try {
      const page = parseInt(req.query.page) || 1
      const limit = 10
      const offset = (page - 1) * limit
      const search = req.query.search || ''
      const status = req.query.status || 'todos'
      
      let whereClause = {}
      
      if (status === 'ativo') {
         whereClause.status = 'ativo'
      } else if (status === 'devolvido') {
         whereClause.status = 'devolvido'
      }
      
      if (search) {
         whereClause[Op.or] = [
            { '$objeto.nome$': { [Op.iLike]: `%${search}%` } },
            { '$pessoa.nome$': { [Op.iLike]: `%${search}%` } }
         ]
      }
      
      const result = await Emprestimo.findAndCountAll({
         where: whereClause,
         include: [
            { model: Objeto, as: 'objeto' },
            { model: Pessoa, as: 'pessoa' }
         ],
         limit: limit,
         offset: offset,
         order: [['createdAt', 'DESC']]
      })
      
      const totalPages = Math.ceil(result.count / limit)
      
      res.render('emprestimoLista', {
         emprestimos: result.rows,
         currentPage: page,
         totalPages: totalPages,
         search: search,
         status: status,
         user: req.user,
         success: req.session.success,
         error: req.session.error
      })
      
      // Limpar mensagens da sessão
      delete req.session.success
      delete req.session.error
   } catch (err) {
      console.log('Erro ao buscar empréstimos:', err)
      req.session.error = 'Erro ao carregar empréstimos'
      res.redirect('/dashboard')
   }
})

// Rota para buscar pessoas para empréstimo
router.post('/buscarPessoa', async (req, res) => {
   try {
      let pessoas = null
      if (req.body.nomePessoa) {
         pessoas = await Pessoa.findAll({ 
            where: { nome: { [Op.iLike]: `%${req.body.nomePessoa}%` } }
         })
      } else {   
         pessoas = await Pessoa.findAll({ limit: 20 })
      }
      
      let objeto = await Objeto.findByPk(req.body.id)
      
      if (objeto && pessoas) { 
         res.render('emprestimo', {
            pessoas: pessoas,
            objeto: objeto,
            user: req.user,
            errors: []
         })
      } else {
         req.session.error = 'Objeto não encontrado'
         res.redirect('/objetos')
      }
   } catch (err) {
      console.log('Erro ao buscar pessoas:', err)
      req.session.error = 'Erro ao buscar pessoas'
      res.redirect('/objetos')
   }
})

// Rota para exibir formulário de novo empréstimo
router.get('/new/:objetoId', async (req, res) => {
   try {
      const objetoId = req.params.objetoId
      
      if (!objetoId || isNaN(objetoId)) {
         req.session.error = 'ID do objeto inválido'
         return res.redirect('/objetos')
      }
      
      const objeto = await Objeto.findByPk(objetoId)
      
      if (!objeto) {
         req.session.error = 'Objeto não encontrado'
         return res.redirect('/objetos')
      }
      
      if (!objeto.status) {
         req.session.error = 'Objeto já está emprestado'
         return res.redirect('/objetos')
      }
      
      const pessoas = await Pessoa.findAll({ 
         order: [['nome', 'ASC']],
         limit: 50
      })
      
      res.render('emprestimo', {
         pessoas: pessoas,
         objeto: objeto,
         user: req.user,
         errors: []
      })
   } catch (err) {
      console.log('Erro ao carregar formulário de empréstimo:', err)
      req.session.error = 'Erro ao carregar formulário'
      res.redirect('/objetos')
   }
})

//Create <==================================

router.post('/loan', [
   body('pessoaId').notEmpty().withMessage('Pessoa é obrigatória'),
   body('objetoId').notEmpty().withMessage('Objeto é obrigatório'),
   body('data_devolucao').notEmpty().withMessage('Data de devolução é obrigatória')
      .isDate().withMessage('Data de devolução deve ser válida')
], async (req, res) => {
   const errors = validationResult(req)
   
   if (!errors.isEmpty()) {
      try {
         const objeto = await Objeto.findByPk(req.body.objetoId)
         const pessoas = await Pessoa.findAll({ order: [['nome', 'ASC']] })
         
         return res.render('emprestimo', {
            pessoas: pessoas,
            objeto: objeto,
            user: req.user,
            errors: errors.array()
         })
      } catch (err) {
         req.session.error = 'Erro ao processar empréstimo'
         return res.redirect('/objetos')
      }
   }
   
   try {
      const pessoaId = req.body.pessoaId
      const objetoId = req.body.objetoId
      const dataDevolucao = req.body.data_devolucao
      
      // Verificar se a data de devolução não é no passado
      const hoje = new Date()
      const dataDevol = new Date(dataDevolucao)
      
      if (dataDevol <= hoje) {
         const objeto = await Objeto.findByPk(objetoId)
         const pessoas = await Pessoa.findAll({ order: [['nome', 'ASC']] })
         
         return res.render('emprestimo', {
            pessoas: pessoas,
            objeto: objeto,
            user: req.user,
            errors: [{ msg: 'Data de devolução deve ser futura' }]
         })
      }
      
      const pessoa = await Pessoa.findByPk(pessoaId)
      const objeto = await Objeto.findByPk(objetoId)
      
      if (!objeto || !pessoa) {
         req.session.error = 'Pessoa ou objeto não encontrado'
         return res.redirect('/objetos')
      }
      
      if (!objeto.status) {
         req.session.error = 'Objeto já está emprestado'
         return res.redirect('/objetos')
      }
      
      // Criar empréstimo
      await Emprestimo.create({
         id_objeto: objetoId,
         id_pessoa: pessoaId,
         data_emprestimo: new Date(),
         data_devolucao: dataDevolucao,
         status: 'ativo'
      })
      
      // Atualizar status do objeto
      await Objeto.update({ 
         status: false
      }, {
         where: { id: objetoId }
      })
      
      req.session.success = 'Empréstimo realizado com sucesso!'
      res.redirect('/emprestimos')
   } catch (err) {
      console.log('Erro ao criar empréstimo:', err)
      req.session.error = 'Erro ao realizar empréstimo'
      res.redirect('/objetos')
   }
})

// Relatório de empréstimos ativos
router.get('/loanReport', async (req, res) => {
   try {
      const emprestimosAtivos = await Emprestimo.findAll({
         where: { status: 'ativo' },
         include: [
            { model: Objeto, as: 'objeto' },
            { model: Pessoa, as: 'pessoa' }
         ],
         order: [['data_devolucao', 'ASC']]
      })
      
      res.render('emprestadosLista', {
         emprestimos: emprestimosAtivos,
         user: req.user
      })
   } catch (err) {
      console.log('Erro ao gerar relatório:', err)
      req.session.error = 'Erro ao gerar relatório'
      res.redirect('/emprestimos')
   }
})

// Manter rota antiga para compatibilidade
router.get('/retreave', (req, res) => {
   res.redirect('/emprestimos')
})

//Update <==================================

// Rota para devolução de objeto
router.post('/giveBack', [
   body('emprestimoId').notEmpty().withMessage('ID do empréstimo é obrigatório')
], async (req, res) => {
   const errors = validationResult(req)
   
   if (!errors.isEmpty()) {
      req.session.error = 'Dados inválidos para devolução'
      return res.redirect('/emprestimos')
   }
   
   try {
      const emprestimoId = req.body.emprestimoId
      
      // Buscar empréstimo ativo
      const emprestimo = await Emprestimo.findOne({
         where: {
            id: emprestimoId,
            status: 'ativo'
         },
         include: [{ model: Objeto, as: 'objeto' }]
      })
      
      if (!emprestimo) {
         req.session.error = 'Empréstimo não encontrado ou já devolvido'
         return res.redirect('/emprestimos')
      }
      
      // Atualizar empréstimo
      await Emprestimo.update({
         status: 'devolvido',
         data_devolucao_real: new Date()
      }, {
         where: { id: emprestimoId }
      })
      
      // Atualizar status do objeto
      await Objeto.update({
         status: true
      }, {
         where: { id: emprestimo.id_objeto }
      })
      
      req.session.success = 'Devolução realizada com sucesso!'
      res.redirect('/emprestimos')
   } catch (err) {
      console.log('Erro ao processar devolução:', err)
      req.session.error = 'Erro ao processar devolução'
      res.redirect('/emprestimos')
   }
})

// Rota para visualizar detalhes de um empréstimo
router.get('/:id', async (req, res) => {
   try {
      const emprestimo = await Emprestimo.findByPk(req.params.id, {
         include: [
            { model: Objeto, as: 'objeto' },
            { model: Pessoa, as: 'pessoa' }
         ]
      })
      
      if (!emprestimo) {
         req.session.error = 'Empréstimo não encontrado'
         return res.redirect('/emprestimos')
      }
      
      res.render('emprestimoDetalhes', {
         emprestimo: emprestimo,
         user: req.user,
         success: req.session.success,
         error: req.session.error
      })
      
      delete req.session.success
      delete req.session.error
   } catch (err) {
      console.log('Erro ao buscar empréstimo:', err)
      req.session.error = 'Erro ao buscar empréstimo'
      res.redirect('/emprestimos')
   }
})

module.exports = router