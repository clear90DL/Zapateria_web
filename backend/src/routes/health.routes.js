
import { Router } from 'express';
import pool from '../config/database.js';

const router = Router();

router.get('/', async (req, res) => {

    try {

        await pool.query('SELECT 1');

        return res.status(200).json({
            success: true,
            message: 'API CHINOS SHOES funcionando correctamente',
            server: 'online',
            database: 'connected',
            timestamp: new Date().toISOString()
        });

    } catch (error) {

        console.error(error.message);

        return res.status(503).json({
            success: false,
            message: 'Error de conexion con la base de datos',
            server: 'online',
            database: 'disconnected'
        });
    }
});

export default router;
