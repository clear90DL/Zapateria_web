import * as imagenService
    from '../services/imagen.service.js';

// Listar imágenes
export const listarImagenes = async (
    req,
    res,
    next
) => {

    try {

        const soloActivos =
            req.usuario.rol === 'Comprador';

        const imagenes =
            await imagenService.getProductImages(
                Number(req.params.id),
                soloActivos
            );

        res.status(200).json({
            success: true,
            data: imagenes
        });

    } catch (error) {

        next(error);

    }

};

// Subir imágenes
export const subirImagenes = async (
    req,
    res,
    next
) => {

    try {

        const imagenes =
            await imagenService.uploadProductImages(
                Number(req.params.id),
                req.files
            );

        res.status(201).json({
            success: true,
            message: 'Imágenes cargadas correctamente',
            data: imagenes
        });

    } catch (error) {

        next(error);

    }

};

// Establecer imagen principal
export const cambiarImagenPrincipal = async (
    req,
    res,
    next
) => {

    try {

        const imagen =
            await imagenService.changeMainImage(
                Number(req.params.id)
            );

        res.status(200).json({
            success: true,
            message: 'Imagen principal actualizada correctamente',
            data: imagen
        });

    } catch (error) {

        next(error);

    }

};

// Eliminar imagen
export const eliminarImagen = async (
    req,
    res,
    next
) => {

    try {

        const imagen =
            await imagenService.removeImage(
                Number(req.params.id)
            );

        res.status(200).json({
            success: true,
            message: 'Imagen eliminada correctamente',
            data: imagen
        });

    } catch (error) {

        next(error);

    }

};