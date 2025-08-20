const { Usuario, Colecao } = require('../models/associations')
const { Op } = require('sequelize')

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