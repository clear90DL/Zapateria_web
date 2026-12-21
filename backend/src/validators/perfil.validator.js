// Validar datos personales
export const validarPerfil = (req, res, next) => {

    const errores = [];

    if (
        !req.body ||
        typeof req.body !== 'object' ||
        Array.isArray(req.body)
    ) {

        return res.status(400).json({
            success: false,
            message: 'Error de validación',
            errors: [{
                campo: 'body',
                mensaje: 'Se requiere un objeto JSON'
            }]
        });
    }

    const permitidos = [
        'nombre',
        'apellido',
        'telefono'
    ];

    // Impedir cambios en campos protegidos
    for (const campo of Object.keys(req.body)) {

        if (!permitidos.includes(campo)) {

            errores.push({
                campo,
                mensaje: 'Campo no permitido'
            });
        }
    }

    const {
        nombre,
        apellido,
        telefono
    } = req.body;

    // Validar nombre
    if (
        typeof nombre !== 'string' ||
        nombre.trim().length < 2 ||
        nombre.trim().length > 100
    ) {

        errores.push({
            campo: 'nombre',
            mensaje: 'El nombre debe tener entre 2 y 100 caracteres'
        });
    }

    // Validar apellido
    if (
        typeof apellido !== 'string' ||
        apellido.trim().length < 2 ||
        apellido.trim().length > 100
    ) {

        errores.push({
            campo: 'apellido',
            mensaje: 'El apellido debe tener entre 2 y 100 caracteres'
        });
    }

    // Validar teléfono
    if (telefono != null && telefono !== '') {

        if (
            typeof telefono !== 'string' ||
            telefono.trim().length > 20 ||
            !/^\+?[\d\s().-]+$/.test(telefono.trim()) ||
            telefono.replace(/\D/g, '').length < 7 ||
            telefono.replace(/\D/g, '').length > 15
        ) {

            errores.push({
                campo: 'telefono',
                mensaje: 'Número de teléfono inválido'
            });
        }
    }

    if (errores.length > 0) {

        return res.status(400).json({
            success: false,
            message: 'Error de validación',
            errors: errores
        });
    }

    req.datosPerfil = {
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        telefono: telefono?.trim() || null
    };

    next();
};