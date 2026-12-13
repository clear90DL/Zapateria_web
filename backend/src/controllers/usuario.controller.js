import * as usuarioService
    from '../services/usuario.service.js';


// GET /api/v1/usuarios
export const listarUsuarios = async (req, res, next) => {

    try {

        const filtros = {
            buscar: req.query.buscar || '',
            id_rol: req.query.id_rol
                ? Number(req.query.id_rol)
                : undefined,
            estado: req.query.estado,
            pagina: Number(req.query.pagina || 1),
            limite: Number(req.query.limite || 10)
        };

        const resultado =
            await usuarioService.getUsers(filtros);

        res.status(200).json({
            success: true,
            data: resultado.usuarios,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }
};


// GET /api/v1/usuarios/:id
export const obtenerUsuario = async (req, res, next) => {

    try {

        const usuario =
            await usuarioService.getUserById(
                Number(req.params.id)
            );

        res.status(200).json({
            success: true,
            data: usuario
        });

    } catch (error) {

        next(error);

    }
};


// POST /api/v1/usuarios
export const crearUsuario = async (req, res, next) => {

    try {

        const usuario =
            await usuarioService.registerUser(req.body);

        res.status(201).json({
            success: true,
            message: 'Usuario registrado correctamente',
            data: usuario
        });

    } catch (error) {

        next(error);

    }
};


// PUT /api/v1/usuarios/:id
export const actualizarUsuario = async (req, res, next) => {

    try {

        const usuario =
            await usuarioService.editUser(
                Number(req.params.id),
                req.body
            );

        res.status(200).json({
            success: true,
            message: 'Usuario actualizado correctamente',
            data: usuario
        });

    } catch (error) {

        next(error);

    }
};


// PATCH /api/v1/usuarios/:id/estado
export const cambiarEstado = async (req, res, next) => {

    try {

        const usuario =
            await usuarioService.changeUserStatus(
                Number(req.params.id),
                req.body.estado,
                req.usuario.id_usuario
            );

        res.status(200).json({
            success: true,
            message: 'Estado actualizado correctamente',
            data: usuario
        });

    } catch (error) {

        next(error);

    }
};


// PATCH /api/v1/usuarios/:id/rol
export const cambiarRol = async (req, res, next) => {

    try {

        const usuario =
            await usuarioService.changeUserRole(
                Number(req.params.id),
                Number(req.body.id_rol),
                req.usuario.id_usuario
            );

        res.status(200).json({
            success: true,
            message: 'Rol actualizado correctamente',
            data: usuario
        });

    } catch (error) {

        next(error);

    }
};