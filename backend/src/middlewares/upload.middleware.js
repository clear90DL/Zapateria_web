import multer from 'multer';

const formatosPermitidos = [
    'image/jpeg',
    'image/png',
    'image/webp'
];

const upload = multer({

    storage: multer.memoryStorage(),

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 8,
        fields: 0,
        parts: 9
    },

    fileFilter: (req, file, cb) => {

        if (!formatosPermitidos.includes(file.mimetype)) {

            const error = new Error(
                'Solo se permiten imágenes JPEG, PNG y WebP'
            );

            error.statusCode = 400;

            return cb(error);
        }

        cb(null, true);

    }

});

export const uploadImagenes = (req, res, next) => {

    upload.array('imagenes', 8)(req, res, error => {

        if (error instanceof multer.MulterError) {

            const mensajes = {
                LIMIT_FILE_SIZE:
                    'Cada imagen debe pesar como máximo 5 MB',

                LIMIT_FILE_COUNT:
                    'Solo puedes cargar hasta 8 imágenes',

                LIMIT_UNEXPECTED_FILE:
                    'Campo de archivo inválido o demasiadas imágenes'
            };

            return res.status(400).json({
                success: false,
                message: mensajes[error.code] ||
                    'Error al cargar las imágenes'
            });

        }

        if (error) {
            return next(error);
        }

        if (!req.files || req.files.length === 0) {

            return res.status(400).json({
                success: false,
                message: 'Debes seleccionar al menos una imagen'
            });

        }

        next();

    });

};