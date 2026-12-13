import * as rolRepository
    from '../repositories/rol.repository.js';

// Listar todos los roles
export const getRoles = async () => {
    return await rolRepository.findAllRoles();
};

// Consultar un rol y sus permisos
export const getRoleById = async (idRol) => {

    const rol = await rolRepository.findRoleById(idRol);

    if (!rol) {
        const error = new Error('Rol no encontrado');
        error.statusCode = 404;
        throw error;
    }

    const permisos =
        await rolRepository.findRolePermissions(idRol);

    return {
        ...rol,
        permisos
    };
};

// Listar todos los permisos
export const getPermissions = async () => {
    return await rolRepository.findAllPermissions();
};