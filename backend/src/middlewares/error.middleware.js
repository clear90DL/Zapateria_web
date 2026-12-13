
// Manejar rutas inexistentes
export const notFound = (req, res) => {

    return res.status(404).json({
        success: false,
        message: 'Ruta no encontrada',
        path: req.originalUrl
    });
};

// Manejar errores generales
export const errorHandler = (err, req, res, next) => {

    console.error(err.stack);

    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.statusCode || err.status || 500;

    return res.status(statusCode).json({
        success: false,
        message: statusCode >= 500
            ? 'Error interno del servidor'
            : err.message,

        ...(process.env.NODE_ENV === 'development' && {
            error: err.message
        })
    });
};
