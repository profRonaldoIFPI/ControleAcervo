const Usuario = require('./Usuario')
const Colecao = require('./Colecao')
const Objeto = require('./Objeto')
const Pessoa = require('./Pessoa')
const Emprestimo = require('./Emprestimo')

// Relacionamentos Usuario-Colecao
Usuario.hasMany(Colecao, { 
    foreignKey: 'id_usuario_criador',
    as: 'colecoesCriadas'
})
Colecao.belongsTo(Usuario, { 
    foreignKey: 'id_usuario_criador',
    as: 'criador'
})

// Relacionamento N:N - Gerenciamento de Coleções
Usuario.belongsToMany(Colecao, {
    through: 'gerenciamento_colecaos',
    as: 'colecoesGerenciadas',
    foreignKey: 'id_usuario',
    otherKey: 'id_colecao'
})
Colecao.belongsToMany(Usuario, {
    through: 'gerenciamento_colecaos',
    as: 'gerenciadores',
    foreignKey: 'id_colecao',
    otherKey: 'id_usuario'
})

// Relacionamento N:N - Objetos em Coleções
Objeto.belongsToMany(Colecao, {
    through: 'objetos_colecaos',
    as: 'colecoes',
    foreignKey: 'id_objeto',
    otherKey: 'id_colecao'
})
Colecao.belongsToMany(Objeto, {
    through: 'objetos_colecaos',
    as: 'objetos',
    foreignKey: 'id_colecao',
    otherKey: 'id_objeto'
})

// Manter relacionamentos existentes de Emprestimo
Pessoa.hasMany(Emprestimo)
Emprestimo.belongsTo(Pessoa)
Objeto.hasMany(Emprestimo)
Emprestimo.belongsTo(Objeto)

module.exports = {
    Usuario,
    Colecao,
    Objeto,
    Pessoa,
    Emprestimo
}