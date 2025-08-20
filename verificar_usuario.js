const { Usuario } = require('./models/associations')
const connection = require('./database/database')

async function verificarUsuario() {
    try {
        // Sincronizar banco de dados
        await connection.sync()
        
        // Buscar usuário pelo email
        const usuario = await Usuario.findOne({
            where: { email: 'ronaldo.pb@ifpi.edu.br' }
        })
        
        if (usuario) {
            console.log('✅ Usuário encontrado:')
            console.log('ID:', usuario.id)
            console.log('Nome de usuário:', usuario.nome_usuario)
            console.log('Email:', usuario.email)
            console.log('Papel:', usuario.papel)
            console.log('Criado em:', usuario.createdAt)
            console.log('Atualizado em:', usuario.updatedAt)
        } else {
            console.log('❌ Usuário não encontrado no banco de dados')
        }
        
        // Listar todos os usuários para verificação
        const todosUsuarios = await Usuario.findAll({
            attributes: ['id', 'nome_usuario', 'email', 'papel', 'createdAt']
        })
        
        console.log('\n📋 Todos os usuários no banco:')
        if (todosUsuarios.length === 0) {
            console.log('Nenhum usuário encontrado')
        } else {
            todosUsuarios.forEach(user => {
                console.log(`- ID: ${user.id}, Nome: ${user.nome_usuario}, Email: ${user.email}, Papel: ${user.papel}`)
            })
        }
        
    } catch (error) {
        console.error('❌ Erro ao verificar usuário:', error)
    } finally {
        // Fechar conexão
        await connection.close()
    }
}

// Executar verificação
verificarUsuario()