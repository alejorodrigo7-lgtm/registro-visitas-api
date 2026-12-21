const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const transferenciaController = require('../controllers/transferenciaController');

// ============================================
// ✅ MIDDLEWARE DE VALIDACIÓN DE DOCUMENTO ÚNICO
// ============================================
const validarDocumentoUnico = async (req, res, next) => {
  try {
    const { numeroDocumento } = req.body;
    
    if (!numeroDocumento) {
      return next();
    }
    
    const Transferencia = require('../models/Transferencia');
    const existe = await Transferencia.findOne({
      numeroDocumento: numeroDocumento.trim(),
      estado: { $ne: 'DENEGADA' }
    });

    if (existe) {
      return res.status(400).json({
        success: false,
        message: 'El numero de documento ' + numeroDocumento + ' ya existe en otra transferencia activa',
        campo: 'numeroDocumento',
        transferenciaExistente: {
          id: existe._id,
          fecha: existe.fechaTransferencia,
          nombre: existe.nombreUsuario,
          estado: existe.estado
        }
      });
    }

    next();
  } catch (error) {
    console.error('❌ Error validando documento:', error);
    res.status(500).json({
      success: false,
      message: 'Error al validar documento'
    });
  }
};

// ============================================
// 🔒 TODAS LAS RUTAS REQUIEREN AUTENTICACIÓN
// ============================================
router.use(protect);

// ============================================
// 📤 RUTAS DE TRANSFERENCIAS CON CONTROL DE ROLES
// ============================================

// ✅ SUBIR TRANSFERENCIA - ADMIN, JEFE, COORDINADOR
router.post('/subir', 
  authorize('Admin', 'Jefe', 'Coordinador'), 
  validarDocumentoUnico, 
  transferenciaController.subirTransferencia
);

// 📋 OBTENER TODAS LAS TRANSFERENCIAS - ADMIN, JEFE, COORDINADOR
router.get('/', 
  authorize('Admin', 'Jefe', 'Coordinador'), 
  transferenciaController.getTransferencias
);

// 📋 OBTENER TRANSFERENCIAS POR ESTADO - ADMIN, JEFE, COORDINADOR
router.get('/estado/:estado', 
  authorize('Admin', 'Jefe', 'Coordinador'), 
  transferenciaController.getTransferenciasByEstado
);

// 🔍 BUSCAR TRANSFERENCIAS - SIN LIMITE (alias de buscar-revision) - ADMIN, JEFE, COORDINADOR
router.get('/buscar',
  authorize('Admin', 'Jefe', 'Coordinador'),
  transferenciaController.buscarTransferenciasRevision
);

// 🔍 BUSCAR TRANSFERENCIAS PARA REVISIÓN - ADMIN, JEFE
router.get('/buscar-revision', 
  authorize('Admin', 'Jefe'), 
  transferenciaController.buscarTransferenciasRevision
);

// ✅ VERIFICAR SI UN NÚMERO DE DOCUMENTO YA EXISTE - ADMIN, JEFE, COORDINADOR
router.get('/verificar-documento/:numero', 
  authorize('Admin', 'Jefe', 'Coordinador'), 
  async (req, res) => {
    try {
      const { numero } = req.params;
      const Transferencia = require('../models/Transferencia');
      
      const existe = await Transferencia.findOne({ numeroDocumento: numero, estado: { $ne: 'DENEGADA' } });
      
      res.json({
        success: true,
        exists: !!existe,
        data: existe ? { 
          id: existe._id, 
          fecha: existe.fechaTransferencia,
          nombre: existe.nombreUsuario
        } : null
      });
    } catch (error) {
      console.error('Error verificando documento:', error);
      res.status(500).json({
        success: false,
        message: error.message
      });
    }
  }
);

// 📋 OBTENER UNA TRANSFERENCIA POR ID - ADMIN, JEFE, COORDINADOR
router.get('/denegadas-pendientes',
  authorize('Admin', 'Jefe'),
  transferenciaController.getDenegadasPendientes
);

// Listar transferencias DENEGADAS del creador (Creador)
router.get('/denegadas-por-creador',
  authorize('Admin', 'Jefe', 'Coordinador'),
  transferenciaController.getDenegadasPorCreador
);

router.get('/mis-denegadas-count',
  authorize('Admin', 'Jefe', 'Coordinador'),
  transferenciaController.getMisDenegadasCount
);

router.get('/mis-denegadas',
  authorize('Admin', 'Jefe', 'Coordinador'),
  transferenciaController.getMisDenegadas
);

// Resolver transferencia denegada (Creador)
router.post('/:id/resolver',
  authorize('Admin', 'Jefe', 'Coordinador'),
  transferenciaController.resolverTransferenciaDenegada
);

// Aprobar resolucion (Admin/Jefe)
router.patch('/:id/aprobar-resolucion',
  authorize('Admin', 'Jefe'),
  transferenciaController.aprobarResolucion
);

// Rechazar resolucion (Admin/Jefe)
router.patch('/:id/rechazar-resolucion',
  authorize('Admin', 'Jefe'),
  transferenciaController.rechazarResolucion
);


router.get('/:id', 
  authorize('Admin', 'Jefe', 'Coordinador'), 
  transferenciaController.getTransferencia
);

// ✅ CONFIRMAR O DENEGAR TRANSFERENCIA - ADMIN, JEFE
router.put('/:id/confirmar', 
  authorize('Admin', 'Jefe'), 
  transferenciaController.confirmarTransferencia
);

// 💰 INGRESAR TRANSFERENCIA - ADMIN, JEFE
router.put('/:id/ingresar', 
  authorize('Admin', 'Jefe'), 
  transferenciaController.ingresarTransferencia
);


// ============================================
// NUEVAS RUTAS: RESOLUCION DE TRANSFERENCIAS DENEGADAS
// ============================================

// Listar transferencias DENEGADAS pendientes (Admin/Jefe)

// ============================================
// ELIMINAR TRANSFERENCIA (Admin/Jefe)
// ============================================
router.delete('/:id',
  authorize('Admin', 'Jefe'),
  transferenciaController.eliminarTransferencia
);

module.exports = router;