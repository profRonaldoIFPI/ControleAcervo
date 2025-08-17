const Sequelize = require('sequelize')
const connection = new Sequelize({
   dialect: 'sqlite',
   storage: './database/controle.db'
})
module.exports = connection