const express = require('express')
const router = express.Router()
const { body, validationResult } = require('express-validator')
const { Usuario, Colecao, Objeto } = require('../models/associations')
const { requireAuth, requireColecaoPermission, requireAdmin } = require('../middleware/auth')
const { Op } = require('sequelize')

// Listar todas as coleções (apenas para admins)
router.get('/', requireAuth, async (req, res) => {
    try {
        let colecoes
        
        if (req.user.papel === 'admin') {
            // Admin vê todas as coleções
            colecoes = await Colecao.findAll({
                include: [{
                    model: Usuario,
                    as: 'criador',
                    attributes: ['nome_usuario']
                }],
                order: [['createdAt', 'DESC']]
            })
        } else {
            // Usuário comum vê apenas suas coleções e as que pode gerenciar
            colecoes = await Colecao.findAll({
                include: [{
                    model: Usuario,
                    as: 'criador',
                    attributes: ['nome_usuario']
                }, {
                    model: Usuario,
                    as: 'gerenciadores',
                    where: { id: req.user.id },
                    required: false
                }],
                where: {
                    [Op.or]: [
                        { id_usuario_criador: req.user.id },
                        { '$gerenciadores.id$': req.user.id }
                    ]
                },
                order: [['createdAt', 'DESC']]
            })
        }
        
        res.render('colecaoLista', {
            colecoes,
            title: '2V: Vai e Volta - Coleções',
            user: req.user
        })
    } catch (error) {
        console.error('Erro ao listar coleções:', error)
        res.status(500).render('error', { message: 'Erro ao carregar coleções' })
    }
})

// Formulário para criar nova coleção
router.get('/nova', requireAuth, (req, res) => {
    res.render('colecaoForm', {
        colecao: null,
        title: '2V: Vai e Volta - Nova Coleção',
        user: req.user,
        error: null
    })
})

// Criar nova coleção
router.post('/nova', requireAuth, [
    body('nome')
        .isLength({ min: 3 })
        .withMessage('Nome da coleção deve ter pelo menos 3 caracteres'),
    body('descricao')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Descrição deve ter no máximo 500 caracteres')
], async (req, res) => {
    try {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            return res.render('colecaoForm', {
                colecao: null,
                title: '2V: Vai e Volta - Nova Coleção',
                user: req.user,
                error: errors.array()[0].msg
            })
        }

        const { nome, descricao } = req.body
        
        await Colecao.create({
            nome,
            descricao,
            id_usuario_criador: req.user.id
        })

        res.redirect('/colecoes')
    } catch (error) {
        console.error('Erro ao criar coleção:', error)
        res.render('colecaoForm', {
            colecao: null,
            title: '2V: Vai e Volta - Nova Coleção',
            user: req.user,
            error: 'Erro interno do servidor'
        })
    }
})

// Visualizar coleção específica
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const colecaoId = req.params.id
        
        const colecao = await Colecao.findByPk(colecaoId, {
            include: [{
                model: Usuario,
                as: 'criador',
                attributes: ['nome_usuario']
            }, {
                model: Usuario,
                as: 'gerenciadores',
                attributes: ['id', 'nome_usuario']
            }, {
                model: Objeto,
                as: 'objetos',
                through: { attributes: [] }
            }]
        })
        
        if (!colecao) {
            return res.status(404).render('error', { message: 'Coleção não encontrada' })
        }
        
        // Verificar se usuário tem permissão para ver a coleção
        const temPermissao = req.user.papel === 'admin' || 
                           colecao.id_usuario_criador === req.user.id ||
                           colecao.gerenciadores.some(g => g.id === req.user.id)
        
        if (!temPermissao) {
            return res.status(403).render('error', { 
                message: 'Você não tem permissão para ver esta coleção' 
            })
        }
        
        res.render('colecaoDetalhes', {
            colecao,
            title: `2V: Vai e Volta - ${colecao.nome}`,
            user: req.user
        })
    } catch (error) {
        console.error('Erro ao visualizar coleção:', error)
        res.status(500).render('error', { message: 'Erro ao carregar coleção' })
    }
})

// Formulário para editar coleção
router.get('/:id/editar', requireColecaoPermission, async (req, res) => {
    try {
        const colecao = req.colecao
        
        res.render('colecaoForm', {
            colecao,
            title: `2V: Vai e Volta - Editar ${colecao.nome}`,
            user: req.user,
            error: null
        })
    } catch (error) {
        console.error('Erro ao carregar formulário de edição:', error)
        res.status(500).render('error', { message: 'Erro ao carregar formulário' })
    }
})

// Atualizar coleção
router.post('/:id/editar', requireColecaoPermission, [
    body('nome')
        .isLength({ min: 3 })
        .withMessage('Nome da coleção deve ter pelo menos 3 caracteres'),
    body('descricao')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Descrição deve ter no máximo 500 caracteres')
], async (req, res) => {
    try {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            return res.render('colecaoForm', {
                colecao: req.colecao,
                title: `2V: Vai e Volta - Editar ${req.colecao.nome}`,
                user: req.user,
                error: errors.array()[0].msg
            })
        }

        const { nome, descricao } = req.body
        
        await req.colecao.update({
            nome,
            descricao
        })

        res.redirect(`/colecoes/${req.colecao.id}`)
    } catch (error) {
        console.error('Erro ao atualizar coleção:', error)
        res.render('colecaoForm', {
            colecao: req.colecao,
            title: `2V: Vai e Volta - Editar ${req.colecao.nome}`,
            user: req.user,
            error: 'Erro interno do servidor'
        })
    }
})

// Excluir coleção
router.post('/:id/excluir', requireColecaoPermission, async (req, res) => {
    try {
        await req.colecao.destroy()
        res.redirect('/colecoes')
    } catch (error) {
        console.error('Erro ao excluir coleção:', error)
        res.status(500).render('error', { message: 'Erro ao excluir coleção' })
    }
})

// Adicionar objeto à coleção
router.post('/:id/adicionar-objeto', requireColecaoPermission, async (req, res) => {
    try {
        const { objeto_id } = req.body
        const objeto = await Objeto.findByPk(objeto_id)
        
        if (!objeto) {
            return res.status(404).json({ error: 'Objeto não encontrado' })
        }
        
        await req.colecao.addObjeto(objeto)
        res.redirect(`/colecoes/${req.colecao.id}`)
    } catch (error) {
        console.error('Erro ao adicionar objeto:', error)
        res.status(500).json({ error: 'Erro ao adicionar objeto' })
    }
})

// Remover objeto da coleção
router.post('/:id/remover-objeto', requireColecaoPermission, async (req, res) => {
    try {
        const { objeto_id } = req.body
        const objeto = await Objeto.findByPk(objeto_id)
        
        if (!objeto) {
            return res.status(404).json({ error: 'Objeto não encontrado' })
        }
        
        await req.colecao.removeObjeto(objeto)
        res.redirect(`/colecoes/${req.colecao.id}`)
    } catch (error) {
        console.error('Erro ao remover objeto:', error)
        res.status(500).json({ error: 'Erro ao remover objeto' })
    }
})

module.exports = router