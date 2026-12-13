import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';


// Procesar errores de validación
export const validateUserRequest = (req, res, next) => {

    const errores = validationResult(req);

    if (!errores.isEmpty()) {

        return res.status(400).json({
            success: false,
            message: 'Error de validación',
            errors: errores.array().map(error => ({
                campo: error.path,
                mensaje: error.msg
            }))
        });

    }

    next();
};


// Validar identificador
export const idUsuarioValidator = [

    param('id')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('ID de usuario no válido')
        .toInt()

];


// Campos personales
const datosPersonales = [

    body('nombre')
        .isString()
        .withMessage('El nombre es obligatorio')
        .bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('El nombre debe tener entre 2 y 100 caracteres'),

    body('apellido')
        .isString()
        .withMessage('El apellido es obligatorio')
        .bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('El apellido debe tener entre 2 y 100 caracteres'),

    body('correo')
        .isString()
        .bail()
        .trim()
        .isEmail()
        .withMessage('Correo electrónico no válido')
        .bail()
        .isLength({ max: 150 })
        .withMessage('El correo no puede superar 150 caracteres')
        .customSanitizer(valor => valor.toLowerCase()),

    body('telefono')
        .optional({ values: 'null' })
        .isString()
        .withMessage('El teléfono debe ser una cadena de texto')
        .bail()
        .trim()
        .isLength({ max: 20 })
        .withMessage('El teléfono no puede superar 20 caracteres')
        .matches(/^[0-9+()\s-]*$/)
        .withMessage('El teléfono contiene caracteres no válidos')

];


// Registrar usuario
export const createUserValidator = [

    ...datosPersonales,

    body('id_rol')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Selecciona un rol válido')
        .toInt(),

    body('password')
        .isString()
        .withMessage('La contraseña es obligatoria')
        .bail()
        .isLength({ min: 12, max: 128 })
        .withMessage('La contraseña debe tener entre 12 y 128 caracteres')

];


// Actualizar usuario
export const updateUserValidator = [

    ...idUsuarioValidator,
    ...datosPersonales

];


// Cambiar estado
export const statusUserValidator = [

    ...idUsuarioValidator,

    body('estado')
        .isIn(['activo', 'inactivo', 'bloqueado'])
        .withMessage('Estado de usuario no válido')

];


// Cambiar rol
export const roleUserValidator = [

    ...idUsuarioValidator,

    body('id_rol')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Rol no válido')
        .toInt()

];


// Filtros y paginación
export const listUsersValidator = [

    query('buscar')
        .optional()
        .isString()
        .bail()
        .trim()
        .isLength({ max: 150 })
        .withMessage('Búsqueda demasiado extensa'),

    query('id_rol')
        .optional()
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Rol no válido')
        .toInt(),

    query('estado')
        .optional()
        .isIn(['activo', 'inactivo', 'bloqueado'])
        .withMessage('Estado no válido'),

    query('pagina')
        .optional()
        .isInt({ min: 1, max: 1000000 })
        .withMessage('Número de página no válido')
        .toInt(),

    query('limite')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('El límite debe estar entre 1 y 100')
        .toInt()

];