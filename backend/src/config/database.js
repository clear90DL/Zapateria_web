import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    waitForConnections: true,
    connectionLimit: Number(
        process.env.DB_CONNECTION_LIMIT || 10
    ),
    queueLimit: 0,

    enableKeepAlive: true,
    keepAliveInitialDelay: 0,

    charset: 'utf8mb4'
});

// Verificar conexion con MySQL
export const testConnection = async () => {
    let connection;

    try {
        connection = await pool.getConnection();

        await connection.ping();

        console.log('====================================');
        console.log(' MYSQL CONECTADO CORRECTAMENTE');
        console.log(` Base de datos: ${process.env.DB_NAME}`);
        console.log('====================================');

        return true;

    } catch (error) {

        console.error('Error de conexion con MySQL:');
        console.error(error.message);

        throw error;

    } finally {

        if (connection) {
            connection.release();
        }
    }
};

export default pool;
