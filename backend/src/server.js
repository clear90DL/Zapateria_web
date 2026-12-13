
import 'dotenv/config';

import app from './app.js';
import pool, { testConnection } from './config/database.js';

const PORT = Number(process.env.PORT || 3000);

const startServer = async () => {

    try {

        // Comprobar conexion con MySQL
        await testConnection();

        // Iniciar servidor Express
        const server = app.listen(PORT, () => {

            console.log('');
            console.log('========================================');
            console.log("          CHINO'S SHOES");
            console.log('      SISTEMA WEB PUNTO DE VENTA');
            console.log('========================================');
            console.log(` Entorno: ${process.env.NODE_ENV}`);
            console.log(` Puerto: ${PORT}`);
            console.log(` URL: http://localhost:${PORT}`);
            console.log(` API: http://localhost:${PORT}/api/v1`);
            console.log(' Estado: SERVIDOR ACTIVO');
            console.log('========================================');
        });

        server.on('error', async (error) => {
            console.error(error.message);
            await pool.end();
            process.exit(1);
        });

        // Cierre controlado del servidor
        const shutdown = () => {

            console.log('Cerrando servidor...');

            server.close(async () => {
                try {
                    await pool.end();
                    process.exit(0);
                } catch (error) {
                    console.error(error.message);
                    process.exit(1);
                }
            });
        };

        process.once('SIGINT', shutdown);
        process.once('SIGTERM', shutdown);

    } catch (error) {

        console.error('No se pudo iniciar el servidor:');
        console.error(error.message);

        await pool.end();
        process.exit(1);
    }
};

startServer();
