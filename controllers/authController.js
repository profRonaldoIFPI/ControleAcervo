const express = require('express')
const router = express.Router()
const { body, validationResult } = require('express-validator')
const { Usuario } = require('../models/associations')
const bcrypt = require('bcrypt')

// Rota GET para exibir formulário de login
router.get('/login', (req, res) => {
    if (req.user) {
        return res.redirect('/dashboard')
    }
    res.render('login', { 
        error: null,
        title: '2V: Vai e Volta - Login'
    })
})

// Rota POST para processar login
router.post('/login', [
    body('email')
        .isEmail()
        .withMessage('Email inválido')
        .normalizeEmail(),
    body('senha')
        .isLength({ min: 6 })
        .withMessage('Senha deve ter pelo menos 6 caracteres')
], async (req, res) => {
    try {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            return res.render('login', {
                error: errors.array()[0].msg,
                title: '2V: Vai e Volta - Login'
            })
        }

        const { email, senha } = req.body
        
        const usuario = await Usuario.findOne({ where: { email } })
        if (!usuario) {
            return res.render('login', {
                error: 'Email ou senha incorretos',
                title: '2V: Vai e Volta - Login'
            })
        }

        const senhaValida = await usuario.verificarSenha(senha)
        if (!senhaValida) {
            return res.render('login', {
                error: 'Email ou senha incorretos',
                title: '2V: Vai e Volta - Login'
            })
        }

        // Criar sessão
        req.session.userId = usuario.id
        req.session.userRole = usuario.papel
        
        res.redirect('/dashboard')
    } catch (error) {
        console.error('Erro no login:', error)
        res.render('login', {
            error: 'Erro interno do servidor',
            title: '2V: Vai e Volta - Login'
        })
    }
})

// Rota GET para exibir formulário de registro
router.get('/registro', (req, res) => {
    if (req.user) {
        return res.redirect('/dashboard')
    }
    res.render('registro', { 
        error: null,
        success: null,
        title: '2V: Vai e Volta - Registro'
    })
})

// Rota POST para processar registro
router.post('/registro', [
    body('nome_usuario')
        .isLength({ min: 3 })
        .withMessage('Nome de usuário deve ter pelo menos 3 caracteres')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('Nome de usuário deve conter apenas letras, números e underscore'),
    body('email')
        .isEmail()
        .withMessage('Email inválido')
        .normalizeEmail(),
    body('senha')
        .isLength({ min: 6 })
        .withMessage('Senha deve ter pelo menos 6 caracteres'),
    body('confirmar_senha')
        .custom((value, { req }) => {
            if (value !== req.body.senha) {
                throw new Error('Confirmação de senha não confere')
            }
            return true
        })
], async (req, res) => {
    try {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            return res.render('registro', {
                error: errors.array()[0].msg,
                success: null,
                title: '2V: Vai e Volta - Registro'
            })
        }

        const { nome_usuario, email, senha } = req.body
        
        // Verificar se email já existe
        const emailExiste = await Usuario.findOne({ where: { email } })
        if (emailExiste) {
            return res.render('registro', {
                error: 'Este email já está cadastrado',
                success: null,
                title: '2V: Vai e Volta - Registro'
            })
        }

        // Verificar se nome de usuário já existe
        const nomeExiste = await Usuario.findOne({ where: { nome_usuario } })
        if (nomeExiste) {
            return res.render('registro', {
                error: 'Este nome de usuário já está em uso',
                success: null,
                title: '2V: Vai e Volta - Registro'
            })
        }

        // Criar usuário
        await Usuario.create({
            nome_usuario,
            email,
            senha_hash: senha, // O hook beforeCreate vai fazer o hash
            papel: 'comum' // Usuários novos são sempre 'comum'
        })

        res.render('registro', {
            error: null,
            success: 'Usuário criado com sucesso! Faça login para continuar.',
            title: '2V: Vai e Volta - Registro'
        })
    } catch (error) {
        console.error('Erro no registro:', error)
        res.render('registro', {
            error: 'Erro interno do servidor',
            success: null,
            title: '2V: Vai e Volta - Registro'
        })
    }
})

// Rota para logout
router.post('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Erro ao fazer logout:', err)
        }
        res.redirect('/login')
    })
})

module.exports = router