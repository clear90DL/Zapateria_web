
import {
    body,
    validationResult
} from 'express-validator';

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
