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