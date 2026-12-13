
import 'dotenv/config';
import jwt from 'jsonwebtoken';

const getSecret = () => {

    const secret = process.env.JWT_SECRET;

    if (
        !secret ||
        secret.length < 32 ||
        secret === 'REEMPLAZAR_CON_CLAVE_SEGURA'
    ) {
        throw new Error('JWT_SECRET no configurado correctamente');
    }

    return secret;
};

// Generar token de acceso
export const generateToken = (usuario) => {

    return jwt.sign(
        {
            sub: String(usuario.id_usuario)
        },
        getSecret(),
        {
            algorithm: 'HS256',
            expiresIn: process.env.JWT_EXPIRES_IN || '8h',
            issuer: 'chinos-shoes-api',
            audience: 'chinos-shoes-web'
        }
    );

};

// Verificar token
export const verifyToken = (token) => {

    return jwt.verify(
        token,
        getSecret(),
        {
            algorithms: ['HS256'],
            issuer: 'chinos-shoes-api',
            audience: 'chinos-shoes-web'
        }
    );

};
