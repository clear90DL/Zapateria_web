
import argon2 from 'argon2';

// Generar hash de contraseña
export const hashPassword = async (password) => {

    return await argon2.hash(password, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 1
    });

};

// Verificar contraseña
export const verifyPassword = async (password, hash) => {

    return await argon2.verify(hash, password);

};
