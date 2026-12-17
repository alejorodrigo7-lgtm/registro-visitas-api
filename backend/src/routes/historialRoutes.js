const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const h = require('../controllers/historialController');

router.use(protect);

router.get('/clientes', authorize('Admin', 'Jefe', 'Coordinador'), h.buscarClientes);
router.get('/:identificador/resumen', authorize('Admin', 'Jefe', 'Coordinador'), h.resumenCliente);
router.get('/:identificador', authorize('Admin', 'Jefe', 'Coordinador'), h.historialCliente);

module.exports = router;
