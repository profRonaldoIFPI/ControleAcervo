const express = require('express')
const { body, validationResult } = require('express-validator')
const Emprestimo = require('../models/Emprestimo')
const Objeto = require('../models/Objeto')
const { requireAuth } = require('../middleware/auth')
const router = express.Router()

// Aplicar autenticação a todas as rotas
router.use(requireAuth)

router.get('/new',(req,res)=>{
   res.render('objetoForm',{
      objeto: null,
      errors: [],
      user: req.user
   })
})

//Create <==================================

router.post('/create',[
   body('nome').notEmpty().withMessage('Nome é obrigatório'),
   body('descricao').notEmpty().withMessage('Descrição é obrigatória'),
   body('tipo').notEmpty().withMessage('Tipo é obrigatório'),
   body('valor').optional().isFloat({ min: 0 }).withMessage('Valor deve ser um número positivo')
], (req, res) => {
   const errors = validationResult(req)
   
   if (!errors.isEmpty()) {
      return res.render('objetoForm', {
         objeto: req.body,
         errors: errors.array(),
         user: req.user
      })
   }

   var data = req.body.data_aquisicao
   var valor = req.body.valor
   if(data=="") data = null
   if(valor=="") valor = null

   Objeto.create({
      nome:             req.body.nome,
      descricao:        req.body.descricao,
      tipo:             req.body.tipo,
      data_aquisicao:   data,
      valor:            valor,
      observacoes:      req.body.observacoes,
      status:           true
   }).then(()=>{
      req.session.success = 'Objeto criado com sucesso!'
      res.redirect('/objetos')
   }).catch((err)=>{
      console.log("Erro ao criar objeto: "+err)
      req.session.error = 'Erro ao criar objeto'
      res.redirect('/objetos')
   })
})

//Retrieve  <==================================
 
router.get('/',(req,res)=>{
   const page = parseInt(req.query.page) || 1
   const limit = 10
   const offset = (page - 1) * limit
   const search = req.query.search || ''
   
   let whereClause = {}
   if (search) {
      whereClause = {
         [require('sequelize').Op.or]: [
            { nome: { [require('sequelize').Op.like]: `%${search}%` } },
            { descricao: { [require('sequelize').Op.like]: `%${search}%` } },
            { tipo: { [require('sequelize').Op.like]: `%${search}%` } }
         ]
      }
   }

   Objeto.findAndCountAll({
      where: whereClause,
      limit: limit,
      offset: offset,
      order: [['createdAt', 'DESC']]
   }).then((result)=>{
      const totalPages = Math.ceil(result.count / limit)
      
      res.render('objetoLista',{
         objetos: result.rows,
         currentPage: page,
         totalPages: totalPages,
         search: search,
         user: req.user,
         success: req.session.success,
         error: req.session.error
      })
      
      delete req.session.success
      delete req.session.error
   }).catch((err)=>{
      console.log("Erro ao buscar objetos: "+err)
      res.render('objetoLista',{
         objetos: [],
         currentPage: 1,
         totalPages: 1,
         search: '',
         user: req.user,
         error: 'Erro ao carregar objetos'
      })
   })
})
  
router.get('/edit/:id', (req,res)=>{
   var id = req.params.id;
   
   if(id && !isNaN(id)){
      Objeto.findByPk(id)
      .then((objeto)=>{
         if (!objeto) {
            req.session.error = 'Objeto não encontrado'
            return res.redirect('/objetos')
         }
         
         res.render('objetoForm',{
            objeto: objeto,
            errors: [],
            user: req.user
         })
      }).catch((err)=>{
         console.log("Erro ao buscar objeto: "+err)
         req.session.error = 'Erro ao carregar objeto'
         res.redirect('/objetos')
      })
   } else {
      console.log('Id inválido: '+id)
      req.session.error = 'ID inválido'
      res.redirect('/objetos')
   }
})

//Update  <==================================

router.post('/update',[
   body('nome').notEmpty().withMessage('Nome é obrigatório'),
   body('descricao').notEmpty().withMessage('Descrição é obrigatória'),
   body('tipo').notEmpty().withMessage('Tipo é obrigatório'),
   body('valor').optional().isFloat({ min: 0 }).withMessage('Valor deve ser um número positivo')
], (req, res) => {
   const errors = validationResult(req)
   
   if (!errors.isEmpty()) {
      return res.render('objetoForm', {
         objeto: req.body,
         errors: errors.array(),
         user: req.user
      })
   }

   var data = req.body.data_aquisicao
   var valor = req.body.valor
   if(data=="") data = null
   if(valor=="") valor = null
   
   Objeto.update({
      nome:             req.body.nome,
      descricao:        req.body.descricao,
      tipo:             req.body.tipo,
      data_aquisicao:   data,
      valor:            valor,
      observacoes:      req.body.observacoes
   }, {
      where: {
         id: req.body.id
      }
   }).then((result) => {
      if (result[0] === 0) {
         req.session.error = 'Objeto não encontrado ou não foi possível atualizar'
      } else {
         req.session.success = 'Objeto atualizado com sucesso!'
      }
      res.redirect('/objetos')
   }).catch((err) => {
      console.log("Erro ao atualizar objeto: "+err)
      req.session.error = 'Erro ao atualizar objeto'
      res.redirect('/objetos')
   })
})

// Delete  <==================================

router.post('/delete/:id', (req,res)=>{
   var id = req.params.id;
   
   if(id && !isNaN(id)){
      // Verificar se o objeto tem empréstimos ativos
      Emprestimo.findOne({
         where: {
            id_objeto: id,
            status: 'ativo'
         }
      }).then((emprestimo) => {
         if (emprestimo) {
            req.session.error = 'Não é possível excluir objeto com empréstimos ativos'
            return res.redirect('/objetos')
         }
         
         return Objeto.destroy({
            where: {id: id}
         })
      }).then((result) => {
         if (result === 0) {
            req.session.error = 'Objeto não encontrado'
         } else {
            req.session.success = 'Objeto excluído com sucesso!'
         }
         res.redirect('/objetos')
      }).catch((err)=>{
         console.log("Erro ao excluir objeto: "+err)
         req.session.error = 'Erro ao excluir objeto'
         res.redirect('/objetos')
      })
   } else {
      console.log('Id inválido: '+id)
      req.session.error = 'ID inválido'
      res.redirect('/objetos')
   }
})

// Rota para visualizar detalhes do objeto
router.get('/:id', (req, res) => {
   const id = req.params.id
   
   if (!id || isNaN(id)) {
      req.session.error = 'ID inválido'
      return res.redirect('/objetos')
   }
   
   Objeto.findByPk(id, {
      include: [{
         model: Emprestimo,
         as: 'emprestimos',
         include: [{
            model: require('../models/Pessoa'),
            as: 'pessoa'
         }]
      }]
   }).then((objeto) => {
      if (!objeto) {
         req.session.error = 'Objeto não encontrado'
         return res.redirect('/objetos')
      }
      
      res.render('objetoDetalhes', {
         objeto: objeto,
         user: req.user
      })
   }).catch((err) => {
      console.log('Erro ao buscar objeto:', err)
      req.session.error = 'Erro ao carregar objeto'
      res.redirect('/objetos')
   })
})

module.exports = router