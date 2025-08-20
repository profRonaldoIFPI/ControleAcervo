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