import {Router} from 'express';
import {authenticate} from '../middlewares/auth.middleware.js';
import {requirePermission,requireRole} from '../middlewares/permission.middleware.js';
import {resumen} from '../controllers/dashboard.controller.js';
const router=Router();
// El permiso concede acceso a los indicadores comerciales de toda la tienda.
router.get('/resumen',authenticate,requireRole('Administrador','Vendedor'),requirePermission('dashboard.ver'),resumen);
export default router;
