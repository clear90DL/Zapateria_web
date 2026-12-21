import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requirePermission, requireRole } from '../middlewares/permission.middleware.js';
import {
    listarVentas, obtenerVenta, obtenerResumen, listarMetodosPago,
    registrarVenta, cancelarVenta, descargarTicket
} from '../controllers/venta.controller.js';
import {
    validateSaleRequest, listSalesValidator, saleIdValidator,
    createSaleValidator, cancelSaleValidator
} from '../validators/venta.validator.js';

const router = Router();

router.use(authenticate);
router.use(requireRole('Administrador', 'Vendedor'));

router.get('/resumen', requirePermission('ventas.ver'), obtenerResumen);
router.get('/metodos-pago', requirePermission('ventas.crear'), listarMetodosPago);
router.get('/', requirePermission('ventas.ver'), listSalesValidator,
    validateSaleRequest, listarVentas);
router.get('/:id/ticket', requirePermission('ventas.ver'), saleIdValidator,
    validateSaleRequest, descargarTicket);
router.get('/:id', requirePermission('ventas.ver'), saleIdValidator,
    validateSaleRequest, obtenerVenta);
router.post('/', requirePermission('ventas.crear'), createSaleValidator,
    validateSaleRequest, registrarVenta);
router.patch('/:id/cancelar', requireRole('Administrador'), requirePermission('ventas.cancelar'),
    cancelSaleValidator, validateSaleRequest, cancelarVenta);

export default router;
