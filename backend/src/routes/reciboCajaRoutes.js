const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const reciboCajaController = require('../controllers/reciboCajaController');

router.use(protect);

// Siguiente numero RC
router.get('/siguiente-numero', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.getSiguienteNumero);

// Crear recibo (Coordinador, Admin, Jefe)
router.post('/', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.crearRecibo);

// Listar recibos por estado
// - POR_DIGITAR: Admin, Jefe
// - DIGITADO: Admin, Jefe
// - sin estado (todos): Admin, Jefe, Coordinador
router.get('/', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.getRecibos);

// Obtener un recibo
router.get('/:id/pdf', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.generarPDF);
router.get('/recaudo', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.getRecaudo);
router.post('/recaudo/transferir', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.transferirRecaudo);
router.post('/recaudo/depositar', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.depositarRecaudo);
router.get('/recaudo/transferencias-pendientes', authorize('Admin', 'Jefe'), reciboCajaController.getTransferenciasPendientes);
router.put('/recaudo/transferencias/:id/aceptar', authorize('Admin', 'Jefe'), reciboCajaController.aceptarTransferencia);
router.put('/recaudo/transferencias/:id/rechazar', authorize('Admin', 'Jefe'), reciboCajaController.rechazarTransferencia);
router.get('/recaudo/recepcion', authorize('Admin', 'Jefe'), reciboCajaController.getRecepcionRecaudo);
router.get('/:id', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.getRecibo);

// Digitar recibo (Admin, Jefe)
router.put('/:id/digitar', authorize('Admin', 'Jefe'), reciboCajaController.digitarRecibo);

module.exports = router;
