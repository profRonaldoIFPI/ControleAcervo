const express = require('express')
const router = express.Router()
const { Usuario, Colecao, Objeto, Pessoa, Emprestimo } = require('../models/associations')
const { requireAuth } = require('../middleware/auth')
const { Op } = require('sequelize')

// Dashboard principal
router.get('/', requireAuth, async (req, res) => {
    try {
        const userId = req.user.id
        const isAdmin = req.user.papel === 'admin'
        
        let estatisticas = {}
        let colecoes = []
        let emprestimosRecentes = []
        let objetosRecentes = []
        
        if (isAdmin) {
            // Estatísticas para admin - visão geral do sistema
            estatisticas = {
                totalUsuarios: await Usuario.count(),
                totalColecoes: await Colecao.count(),
                totalObjetos: await Objeto.count(),
                totalEmprestimos: await Emprestimo.count(),
                emprestimosAtivos: await Emprestimo.count({
                    where: { data_devolucao: null }
                }),
                emprestimosVencidos: await Emprestimo.count({
                    where: {
                        data_devolucao: null,
                        data_prevista_devolucao: {
                            [Op.lt]: new Date()
                        }
                    }
                })
            }
            
            // Coleções mais recentes (admin vê todas)
            colecoes = await Colecao.findAll({
                include: [{
                    model: Usuario,
                    as: 'criador',
                    attributes: ['nome_usuario']
                }],
                order: [['createdAt', 'DESC']],
                limit: 5
            })
            
            // Empréstimos mais recentes
            emprestimosRecentes = await Emprestimo.findAll({
                include: [{
                    model: Objeto,
                    attributes: ['nome']
                }, {
                    model: Pessoa,
                    attributes: ['nome']
                }],
                order: [['createdAt', 'DESC']],
                limit: 5
            })
            
        } else {
            // Estatísticas para usuário comum - apenas suas coleções
            estatisticas = {
                minhasColecoes: await Colecao.count({
                    where: {
                        [Op.or]: [
                            { id_usuario_criador: userId },
                            { '$gerenciadores.id$': userId }
                        ]
                    },
                    include: [{
                        model: Usuario,
                        as: 'gerenciadores',
                        where: { id: userId },
                        required: false
                    }]
                }),
                objetosNasMinhasColecoes: await Objeto.count({
                    include: [{
                        model: Colecao,
                        as: 'colecoes',
                        where: {
                            [Op.or]: [
                                { id_usuario_criador: userId },
                                { '$colecoes.gerenciadores.id$': userId }
                            ]
                        },
                        include: [{
                            model: Usuario,
                            as: 'gerenciadores',
                            where: { id: userId },
                            required: false
                        }]
                    }]
                })
            }
            
            // Coleções do usuário
            colecoes = await Colecao.findAll({
                include: [{
                    model: Usuario,
                    as: 'criador',
                    attributes: ['nome_usuario']
                }, {
                    model: Usuario,
                    as: 'gerenciadores',
                    where: { id: userId },
                    required: false
                }],
                where: {
                    [Op.or]: [
                        { id_usuario_criador: userId },
                        { '$gerenciadores.id$': userId }
                    ]
                },
                order: [['createdAt', 'DESC']],
                limit: 5
            })
        }
        
        // Objetos mais recentes (todos os usuários podem ver)
        objetosRecentes = await Objeto.findAll({
            order: [['createdAt', 'DESC']],
            limit: 5
        })
        
        res.render('dashboard', {
            title: '2V: Vai e Volta - Dashboard',
            user: req.user,
            estatisticas,
            colecoes,
            emprestimosRecentes,
            objetosRecentes,
            isAdmin
        })
        
    } catch (error) {
        console.error('Erro ao carregar dashboard:', error)
        res.status(500).render('error', { 
            message: 'Erro ao carregar dashboard',
            user: req.user 
        })
    }
})

// Página de perfil do usuário
router.get('/perfil', requireAuth, async (req, res) => {
    try {
        const usuario = await Usuario.findByPk(req.user.id, {
            include: [{
                model: Colecao,
                as: 'colecoesCriadas'
            }]
        })
        
        res.render('perfil', {
            title: '2V: Vai e Volta - Meu Perfil',
            user: req.user,
            usuario,
            error: null,
            success: null
        })
    } catch (error) {
        console.error('Erro ao carregar perfil:', error)
        res.status(500).render('error', { 
            message: 'Erro ao carregar perfil',
            user: req.user 
        })
    }
})

// Atualizar perfil
router.post('/perfil', requireAuth, async (req, res) => {
    try {
        const { nome_usuario, email } = req.body
        
        // Verificar se email já existe (exceto o próprio usuário)
        const emailExiste = await Usuario.findOne({ 
            where: { 
                email,
                id: { [Op.ne]: req.user.id }
            } 
        })
        
        if (emailExiste) {
            const usuario = await Usuario.findByPk(req.user.id, {
                include: [{
                    model: Colecao,
                    as: 'colecoesCriadas'
                }]
            })
            
            return res.render('perfil', {
                title: '2V: Vai e Volta - Meu Perfil',
                user: req.user,
                usuario,
                error: 'Este email já está em uso por outro usuário',
                success: null
            })
        }
        
        // Verificar se nome de usuário já existe (exceto o próprio usuário)
        const nomeExiste = await Usuario.findOne({ 
            where: { 
                nome_usuario,
                id: { [Op.ne]: req.user.id }
            } 
        })
        
        if (nomeExiste) {
            const usuario = await Usuario.findByPk(req.user.id, {
                include: [{
                    model: Colecao,
                    as: 'colecoesCriadas'
                }]
            })
            
            return res.render('perfil', {
                title: '2V: Vai e Volta - Meu Perfil',
                user: req.user,
                usuario,
                error: 'Este nome de usuário já está em uso',
                success: null
            })
        }
        
        // Atualizar usuário
        await Usuario.update(
            { nome_usuario, email },
            { where: { id: req.user.id } }
        )
        
        const usuario = await Usuario.findByPk(req.user.id, {
            include: [{
                model: Colecao,
                as: 'colecoesCriadas'
            }]
        })
        
        res.render('perfil', {
            title: '2V: Vai e Volta - Meu Perfil',
            user: usuario, // Usuário atualizado
            usuario,
            error: null,
            success: 'Perfil atualizado com sucesso!'
        })
        
    } catch (error) {
        console.error('Erro ao atualizar perfil:', error)
        const usuario = await Usuario.findByPk(req.user.id, {
            include: [{
                model: Colecao,
                as: 'colecoesCriadas'
            }]
        })
        
        res.render('perfil', {
            title: '2V: Vai e Volta - Meu Perfil',
            user: req.user,
            usuario,
            error: 'Erro interno do servidor',
            success: null
        })
    }
})

module.exports = router