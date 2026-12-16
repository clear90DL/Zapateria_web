import {
    body,
    param,
    validationResult
} from 'express-validator';


// Validaciones de inicio de sesión
export const loginValidator = [

    body('correo')
        .isString()
        .bail()
        .trim()
        .isEmail()
        .withMessage('Ingresa un correo electrónico válido')
        .isLength({ max: 150 })
        .withMessage('El correo es demasiado largo')
        .customSanitizer(value => value.toLowerCase()),

    body('password')
        .isString()
        .withMessage('La contraseña es obligatoria')
        .bail()
        .isLength({ min: 1, max: 128 })
        .withMessage('Contraseña no válida')

];


// Validaciones de registro de compradores
export const registerValidator = [

    body('nombre')
        .isString()
        .withMessage('El nombre es obligatorio')
        .bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage(
            'El nombre debe contener entre 2 y 100 caracteres'
        ),

    body('apellido')
        .isString()
        .withMessage('El apellido es obligatorio')
        .bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage(
            'El apellido debe contener entre 2 y 100 caracteres'
        ),

    body('correo')
        .isString()
        .withMessage('El correo electrónico es obligatorio')
        .bail()
        .trim()
        .isEmail()
        .withMessage('Ingresa un correo electrónico válido')
        .bail()
        .isLength({ max: 150 })
        .withMessage('El correo es demasiado largo')
        .customSanitizer(value => value.toLowerCase()),

    body('telefono')
        .optional({ nullable: true })
        .isString()
        .withMessage('El teléfono debe ser una cadena de texto')
        .bail()
        .trim()
        .isLength({ max: 20 })
        .withMessage('El teléfono no debe superar 20 caracteres')
        .matches(/^[0-9+()\s-]*$/)
        .withMessage('El número de teléfono no es válido'),

    body('password')
        .isString()
        .withMessage('La contraseña es obligatoria')
        .bail()
        .isLength({ min: 12, max: 128 })
        .withMessage(
            'La contraseña debe contener entre 12 y 128 caracteres'
        ),

    // Impedir la asignación de roles desde el cliente
    body('id_rol')
        .not()
        .exists()
        .withMessage('No está permitido asignar un rol'),

    body('rol')
        .not()
        .exists()
        .withMessage('No está permitido seleccionar un rol'),

    body('permisos')
        .not()
        .exists()
        .withMessage('No está permitido asignar permisos'),

    body('estado')
        .not()
        .exists()
        .withMessage('No está permitido asignar el estado de la cuenta'),

    body('password_hash')
        .not()
        .exists()
        .withMessage('Campo no permitido')

];


// Procesar errores de validación
export const validateRequest = (req, res, next) => {

    const errors = validationResult(req);

    if (!errors.isEmpty()) {

        return res.status(400).json({
            success: false,
            message: 'Error de validación',
            errors: errors.array().map(error => ({
                campo: error.path,
                mensaje: error.msg
            }))
        });

    }

    next();

};

// Validar identificador de sesión
export const sessionIdValidator = [

    param('id')
        .isString()
        .bail()
        .matches(/^[1-9][0-9]{0,19}$/)
        .withMessage('Identificador de sesión inválido')
        .bail()
        .custom(value => {

            if (
                BigInt(value) >
                18446744073709551615n
            ) {

                throw new Error(
                    'Identificador de sesión fuera de rango'
                );

            }

            return true;

        })

];
// Validaciones para cambio de contraseña
export const changePasswordValidator = [

    body('password_actual')
        .isString()
        .withMessage(
            'La contraseña actual es obligatoria'
        )
        .bail()
        .isLength({ min: 1, max: 128 })
        .withMessage(
            'La contraseña actual no es válida'
        ),

    body('password_nueva')
        .isString()
        .withMessage(
            'La nueva contraseña es obligatoria'
        )
        .bail()
        .isLength({ min: 12, max: 128 })
        .withMessage(
            'La nueva contraseña debe contener entre 12 y 128 caracteres'
        )
        .bail()
        .custom((value, { req }) => {

            if (value === req.body.password_actual) {

                throw new Error(
                    'La nueva contraseña debe ser diferente de la actual'
                );

            }

            return true;

        }),

    // Impedir modificación de credenciales ajenas
    body('id_usuario')
        .not()
        .exists()
        .withMessage(
            'No está permitido especificar otro usuario'
        ),

    body('password_hash')
        .not()
        .exists()
        .withMessage(
            'Campo no permitido'
        )

];