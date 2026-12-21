import {Router} from 'express';
import {authenticate} from '../middlewares/auth.middleware.js';
import {requirePermission,requireRole} from '../middlewares/permission.middleware.js';
import {listarDevoluciones,obtenerResumen,obtenerDevolucion,consultarVenta,registrarDevolucion,
    aprobarDevolucion,rechazarDevolucion,descargarComprobante} from '../controllers/devolucion.controller.js';
import {validateReturnRequest,returnIdValidator,listReturnsValidator,createReturnValidator,
    approveReturnValidator,rejectReturnValidator} from '../validators/devolucion.validator.js';

const router=Router();
router.use(authenticate,requireRole('Administrador','Vendedor'));
router.get('/resumen',requirePermission('devoluciones.gestionar'),obtenerResumen);
router.get('/venta/:id',requirePermission('devoluciones.gestionar'),returnIdValidator,validateReturnRequest,consultarVenta);
router.get('/',requirePermission('devoluciones.gestionar'),listReturnsValidator,validateReturnRequest,listarDevoluciones);
router.get('/:id/comprobante',requirePermission('devoluciones.gestionar'),returnIdValidator,validateReturnRequest,descargarComprobante);
router.get('/:id',requirePermission('devoluciones.gestionar'),returnIdValidator,validateReturnRequest,obtenerDevolucion);
router.post('/',requirePermission('devoluciones.gestionar'),createReturnValidator,validateReturnRequest,registrarDevolucion);
router.patch('/:id/aprobar',requireRole('Administrador'),requirePermission('devoluciones.aprobar'),approveReturnValidator,validateReturnRequest,aprobarDevolucion);
router.patch('/:id/rechazar',requireRole('Administrador'),requirePermission('devoluciones.aprobar'),rejectReturnValidator,validateReturnRequest,rechazarDevolucion);
export default router;
