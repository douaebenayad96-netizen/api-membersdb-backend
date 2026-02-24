// config.js
module.exports = {
    port: process.env.PORT || 3000,  // Alwaysdata définit le PORT automatiquement
    rootAPI: '/api/',
    
    // Configuration base de données Alwaysdata
    db: {
        host: 'mysql-douae-stack.alwaysdata.net',
        database: 'douae-stack_nodejs',
        user: 'douae-stack',
        password: 'DB@2026'
    }
};