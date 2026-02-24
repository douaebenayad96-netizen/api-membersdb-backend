const { success, error } = require('./functions');
const mysql = require('mysql');
const bodyParser = require('body-parser');
const express = require('express');
const morgan = require('morgan');
const config = require('./config');

// Utilisation d'un pool de connexions (plus stable)
const pool = mysql.createPool({
    connectionLimit: 10,
    host: config.db.host,
    database: config.db.database,
    user: config.db.user,
    password: config.db.password
});

// Fonction pour garder la connexion active
setInterval(() => {
    pool.query('SELECT 1', (err) => {
        if (err) console.log('Keep-alive error:', err);
    });
}, 60000); // Ping toutes les 60 secondes

const app = express();

// Middlewares
app.use(morgan('dev'));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// CORS
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
    next();
});

// Routes
const MembersRouter = express.Router();

// GET all members
MembersRouter.get('/', (req, res) => {
    if (req.query.max) {
        const max = parseInt(req.query.max);
        if (isNaN(max) || max <= 0) {
            return res.json(error('Valeur max incorrecte'));
        }
        pool.query('SELECT * FROM members LIMIT ?', [max], (err, result) => {
            if (err) return res.json(error(err.message));
            res.json(success(result));
        });
    } else {
        pool.query('SELECT * FROM members', (err, result) => {
            if (err) return res.json(error(err.message));
            res.json(success(result));
        });
    }
});

// GET member by ID
MembersRouter.get('/:id', (req, res) => {
    pool.query('SELECT * FROM members WHERE id = ?', [req.params.id], (err, result) => {
        if (err) return res.json(error(err.message));
        if (result[0]) {
            res.json(success(result[0]));
        } else {
            res.json(error('Aucun membre trouvé'));
        }
    });
});

// POST new member
MembersRouter.post('/', (req, res) => {
    if (!req.body.name) {
        return res.json(error('Le nom est requis'));
    }
    if (!req.body.email) {
        return res.json(error('L\'email est requis'));
    }
    
    pool.query('INSERT INTO members(name, email) VALUES(?, ?)', [req.body.name, req.body.email], (err, result) => {
        if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
                return res.json(error('Ce nom ou email existe déjà'));
            }
            return res.json(error(err.message));
        }
        
        res.json(success({
            id: result.insertId,
            name: req.body.name,
            email: req.body.email
        }));
    });
});

// PUT update member
MembersRouter.put('/:id', (req, res) => {
    if (!req.body.name) {
        return res.json(error('Le nom est requis'));
    }
    if (!req.body.email) {
        return res.json(error('L\'email est requis'));
    }
    
    pool.query('UPDATE members SET name = ?, email = ? WHERE id = ?', 
        [req.body.name, req.body.email, req.params.id], 
        (err, result) => {
            if (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.json(error('Ce nom ou email existe déjà'));
                }
                return res.json(error(err.message));
            }
            
            if (result.affectedRows === 0) {
                return res.json(error('Membre non trouvé'));
            }
            
            res.json(success('Modification réussie'));
        }
    );
});

// DELETE member
MembersRouter.delete('/:id', (req, res) => {
    pool.query('DELETE FROM members WHERE id = ?', [req.params.id], (err, result) => {
        if (err) return res.json(error(err.message));
        
        if (result.affectedRows === 0) {
            return res.json(error('Membre non trouvé'));
        }
        
        // Réinitialiser l'auto-increment pour réutiliser les IDs manquants
        pool.query(`
            SELECT COALESCE(MIN(t.id), 1) AS next_id
            FROM (
                SELECT 1 AS id 
                UNION ALL 
                SELECT id + 1 FROM members ORDER BY id
            ) t
            LEFT JOIN members m ON t.id = m.id
            WHERE m.id IS NULL
        `, (err2, result2) => {
            if (!err2 && result2[0] && result2[0].next_id) {
                pool.query('ALTER TABLE members AUTO_INCREMENT = ?', [result2[0].next_id], (err3) => {
                    if (err3) console.log('Erreur lors de la réinitialisation de l\'auto-increment:', err3);
                });
            }
        });
        
        res.json(success('Suppression réussie'));
    });
});

app.use(config.rootAPI + 'members', MembersRouter);

// Route de test
app.get('/', (req, res) => {
    res.json({ message: 'API Members - Déployée sur Alwaysdata' });
});

const PORT = config.port;
app.listen(PORT, '::', () => {
    console.log(`🚀 Serveur démarré sur le port ${PORT}`);
});