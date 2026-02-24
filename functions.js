// Fonctions utilitaires pour formater les réponses
success = (result) => {
    return {
        status: 'success',
        result: result
    }
};

error = (message) => {
    return {
        status: 'error',
        message: message
    }
};

exports.success = success;
exports.error = error;