const express = require('express')
const router = express.Router()
const Pessoa = require('../models/Pessoa')
const Emprestimo = require('../models/Emprestimo')
const { body, validationResult } = require('express-validator')
const { requireAuth } = require('../middleware/auth')

// Aplicar middleware de autenticação a todas as rotas
router.use(requireAuth)

router.get('/new',(req,res)=>{
   res.render('pessoaForm',{
      pessoa: null,
      errors: [],
      user: req.user
   })
})

// Rota para listar pessoas com paginação e busca
router.get('/', (req, res) => {
   const page = parseInt(req.query.page) || 1
   const limit = 10
   const offset = (page - 1) * limit
   const search = req.query.search || ''
   
   const whereClause = search ? {
      [require('sequelize').Op.or]: [
         { nome: { [require('sequelize').Op.iLike]: `%${search}%` } },
         { cpf: { [require('sequelize').Op.iLike]: `%${search}%` } },
         { email: { [require('sequelize').Op.iLike]: `%${search}%` } }
      ]
   } : {}
   
   Pessoa.findAndCountAll({
      where: whereClause,
      limit: limit,
      offset: offset,
      order: [['nome', 'ASC']]
   }).then((result) => {
      const totalPages = Math.ceil(result.count / limit)
      
      res.render('pessoaLista', {
         pessoas: result.rows,
         currentPage: page,
         totalPages: totalPages,
         search: search,
         user: req.user,
         success: req.session.success,
         error: req.session.error
      })
      
      // Limpar mensagens da sessão
      delete req.session.success
      delete req.session.error
   }).catch((err) => {
      console.log('Erro ao buscar pessoas:', err)
      req.session.error = 'Erro ao carregar pessoas'
      res.redirect('/dashboard')
   })
})

//Create <==================================

router.post('/create', [
   body('nome').notEmpty().withMessage('Nome é obrigatório'),
   body('cpf').notEmpty().withMessage('CPF é obrigatório')
      .isLength({ min: 11, max: 14 }).withMessage('CPF deve ter entre 11 e 14 caracteres'),
   body('email').optional().isEmail().withMessage('Email deve ser válido'),
   body('telefone').optional().isMobilePhone('pt-BR').withMessage('Telefone deve ser válido')
], (req, res) => {
   const errors = validationResult(req)
   
   if (!errors.isEmpty()) {
      return res.render('pessoaForm', {
         pessoa: req.body,
         errors: errors.array(),
         user: req.user
      })
   }
   
   // Verificar se CPF já existe
   Pessoa.findOne({ where: { cpf: req.body.cpf } })
   .then((pessoaExistente) => {
      if (pessoaExistente) {
         return res.render('pessoaForm', {
            pessoa: req.body,
            errors: [{ msg: 'CPF já cadastrado' }],
            user: req.user
         })
      }
      
      return Pessoa.create({
         nome: req.body.nome,
         cpf: req.body.cpf,
         endereco: req.body.endereco,
         telefone: req.body.telefone,
         email: req.body.email
      })
   }).then((pessoa) => {
      if (pessoa) {
         req.session.success = 'Pessoa cadastrada com sucesso!'
         res.redirect('/pessoas')
      }
   }).catch((err) => {
      console.log('Erro ao criar pessoa:', err)
      req.session.error = 'Erro ao cadastrar pessoa'
      res.redirect('/pessoas')
   })
})

// Manter rota antiga para compatibilidade
router.get('/retreave', (req, res) => {
   res.redirect('/pessoas')
})
  
router.get('/edit/:id', (req,res)=>{
   var id = req.params.id;
   
   if(id && !isNaN(id)){
      Pessoa.findByPk(id)
      .then((pessoa)=>{
         if (!pessoa) {
            req.session.error = 'Pessoa não encontrada'
            return res.redirect('/pessoas')
         }
         
         res.render('pessoaForm',{
            pessoa: pessoa,
            errors: [],
            user: req.user
         })
      }).catch((err)=>{
         console.log("Erro ao buscar pessoa: "+err)
         req.session.error = 'Erro ao carregar pessoa'
         res.redirect('/pessoas')
      })
   } else {
      console.log('Id inválido: '+id)
      req.session.error = 'ID inválido'
      res.redirect('/pessoas')
   }
})

//Update  <==================================

router.post('/update', [
   body('nome').notEmpty().withMessage('Nome é obrigatório'),
   body('cpf').notEmpty().withMessage('CPF é obrigatório')
      .isLength({ min: 11, max: 14 }).withMessage('CPF deve ter entre 11 e 14 caracteres'),
   body('email').optional().isEmail().withMessage('Email deve ser válido'),
   body('telefone').optional().isMobilePhone('pt-BR').withMessage('Telefone deve ser válido')
], (req, res) => {
   const errors = validationResult(req)
   
   if (!errors.isEmpty()) {
      return res.render('pessoaForm', {
         pessoa: req.body,
         errors: errors.array(),
         user: req.user
      })
   }
   
   // Verificar se CPF já existe (exceto para a própria pessoa)
   Pessoa.findOne({ 
      where: { 
         cpf: req.body.cpf,
         id: { [require('sequelize').Op.ne]: req.body.id }
      } 
   }).then((pessoaExistente) => {
      if (pessoaExistente) {
         return res.render('pessoaForm', {
            pessoa: req.body,
            errors: [{ msg: 'CPF já cadastrado para outra pessoa' }],
            user: req.user
         })
      }
      
      return Pessoa.update({
         nome:       req.body.nome,
         cpf:        req.body.cpf,
         endereco:   req.body.endereco,
         telefone:   req.body.telefone,
         email:      req.body.email
      }, {
         where: {
            id: req.body.id
         }
      })
   }).then((result) => {
      if (result && result[0] === 0) {
         req.session.error = 'Pessoa não encontrada ou não foi possível atualizar'
      } else if (result) {
         req.session.success = 'Pessoa atualizada com sucesso!'
      }
      res.redirect('/pessoas')
   }).catch((err) => {
      console.log('Erro ao atualizar pessoa:', err)
      req.session.error = 'Erro ao atualizar pessoa'
      res.redirect('/pessoas')
   })
})

// Delete  <==================================

router.post('/delete/:id', (req,res)=>{
   var id = req.params.id;
   
   if(id && !isNaN(id)){
      // Verificar se a pessoa tem empréstimos ativos
      Emprestimo.findOne({
         where: {
            id_pessoa: id,
            status: 'ativo'
         }
      }).then((emprestimo) => {
         if (emprestimo) {
            req.session.error = 'Não é possível excluir pessoa com empréstimos ativos'
            return res.redirect('/pessoas')
         }
         
         return Pessoa.destroy({
            where: {id: id}
         })
      }).then((result) => {
         if (result === 0) {
            req.session.error = 'Pessoa não encontrada'
         } else {
            req.session.success = 'Pessoa excluída com sucesso!'
         }
         res.redirect('/pessoas')
      }).catch((err)=>{
         console.log("Erro ao excluir pessoa: "+err)
         req.session.error = 'Erro ao excluir pessoa'
         res.redirect('/pessoas')
      })
   } else {
      console.log('Id inválido: '+id)
      req.session.error = 'ID inválido'
      res.redirect('/pessoas')
   }
})

// Rota para visualizar detalhes da pessoa
router.get('/:id', (req, res) => {
   const id = req.params.id
   
   if (!id || isNaN(id)) {
      req.session.error = 'ID inválido'
      return res.redirect('/pessoas')
   }
   
   Pessoa.findByPk(id, {
      include: [{
         model: Emprestimo,
         as: 'emprestimos',
         include: [{
            model: require('../models/Objeto'),
            as: 'objeto'
         }]
      }]
   }).then((pessoa) => {
      if (!pessoa) {
         req.session.error = 'Pessoa não encontrada'
         return res.redirect('/pessoas')
      }
      
      res.render('pessoaDetalhes', {
         pessoa: pessoa,
         user: req.user
      })
   }).catch((err) => {
      console.log('Erro ao buscar pessoa:', err)
      req.session.error = 'Erro ao carregar pessoa'
      res.redirect('/pessoas')
   })
})

module.exports = router