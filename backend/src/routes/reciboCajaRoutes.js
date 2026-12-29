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
router.get('/recaudo', authorize('Admin', 'Jefe'), reciboCajaController.getRecaudo);
router.get('/:id', authorize('Admin', 'Jefe', 'Coordinador'), reciboCajaController.getRecibo);

// Digitar recibo (Admin, Jefe)
router.put('/:id/digitar', authorize('Admin', 'Jefe'), reciboCajaController.digitarRecibo);

module.exports = router;
