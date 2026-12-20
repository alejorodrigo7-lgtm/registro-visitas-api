const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Ajuste = require('../models/Ajuste');
const Cliente = require('../models/Cliente');
const User = require('../models/User');
const notificationService = require('../services/notificationService');

const notaValida = (n) => typeof n === 'string' && n.trim().length > 0;

// GET /api/ajustes/admins-disponibles
router.get('/admins-disponibles', protect, async (req, res) => {
  try {
    const admins = await User.find(
      { rol: { $in: ['Admin', 'Jefe'] }, activo: { $ne: false } },
      { nombre: 1, email: 1, rol: 1 }
    ).sort({ rol: 1, nombre: 1 }).lean();
    res.json({ success: true, data: admins });
  } catch (error) {
    console.error('Error en /admins-disponibles:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/ajustes/cliente/:identificador
router.get('/cliente/:identificador', protect, async (req, res) => {
  try {
    const { identificador } = req.params;
    const cliente = await Cliente.findOne({
      $or: [
        { identificador: identificador.trim() },
        { _id: identificador.match(/^[0-9a-fA-F]{24}$/) ? identificador : null }
      ].filter(Boolean)
    }).lean();

    if (!cliente) {
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }

    res.json({
      success: true,
      data: {
        numeroDocumento: cliente.identificador || cliente._id.toString(),
        nombre: cliente.nombre || '',
        barrio: cliente.barrio || '',
        direccion: cliente.direccion || '',
        telefono: cliente.telefono || ''
      }
    });
  } catch (error) {
    console.error('Error en /ajustes/cliente:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/ajustes
router.post('/', protect, async (req, res) => {
  try {
    const { cliente, valorAjuste, motivoAjuste, adminAsignadoId } = req.body;

    if (!cliente?.numeroDocumento || !cliente?.nombre) {
      return res.status(400).json({ success: false, message: 'Cliente requerido (documento y nombre)' });
    }
    const valor = Number(valorAjuste);
    if (!Number.isFinite(valor) || valor <= 0) {
      return res.status(400).json({ success: false, message: 'El valor del ajuste debe ser positivo' });
    }
    if (!motivoAjuste || !motivoAjuste.trim()) {
      return res.status(400).json({ success: false, message: 'El motivo del ajuste es obligatorio' });
    }
    if (!adminAsignadoId) {
      return res.status(400).json({ success: false, message: 'Debe asignar un Admin o Jefe' });
    }

    const adminAsignado = await User.findById(adminAsignadoId).lean();
    if (!adminAsignado) {
      return res.status(404).json({ success: false, message: 'Admin asignado no encontrado' });
    }
    if (!['Admin', 'Jefe'].includes(adminAsignado.rol)) {
      return res.status(400).json({ success: false, message: 'El usuario asignado debe ser Admin o Jefe' });
    }

    const ajuste = await Ajuste.create({
      cliente: {
        numeroDocumento: cliente.numeroDocumento,
        nombre: cliente.nombre,
        barrio: cliente.barrio || '',
        direccion: cliente.direccion || '',
        telefono: cliente.telefono || ''
      },
      adminAsignado: {
        userId: adminAsignado._id,
        nombre: adminAsignado.nombre || '',
        rol: adminAsignado.rol || ''
      },
      valorAjuste: valor,
      motivoAjuste: motivoAjuste.trim(),
      estado: 'SUBIDO',
      creadoPor: {
        userId: req.user._id,
        nombre: req.user.nombre || req.user.name || '',
        rol: req.user.rol || ''
      }
    });

    try {
      await notificationService.enviarNotificacion(
        req.user._id,
        '✅ Ajuste subido',
        `Tu ajuste para ${cliente.nombre} por $${valor.toLocaleString('es-CO')} fue subido. Asignado a: ${adminAsignado.nombre}. Esperando revisión.`,
        { ajusteId: ajuste._id.toString(), estado: 'SUBIDO', url: '/Ajustes' },
        'AJUSTE'
      );
    } catch (e) { console.warn('Error notificando creador:', e.message); }

    try {
      await notificationService.enviarNotificacion(
        adminAsignado._id,
        '📥 Nuevo ajuste pendiente',
        `${req.user.nombre || 'Un usuario'} subió un ajuste para ${cliente.nombre} por $${valor.toLocaleString('es-CO')}. Motivo: ${motivoAjuste.trim()}`,
        { ajusteId: ajuste._id.toString(), estado: 'SUBIDO', url: '/Ajustes' },
        'AJUSTE'
      );
    } catch (e) { console.warn('Error notificando admin:', e.message); }

    res.status(201).json({ success: true, message: 'Ajuste creado', data: ajuste });
  } catch (error) {
    console.error('Error en POST /ajustes:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/ajustes
router.get('/', protect, async (req, res) => {
  try {
    const { estado, q } = req.query;
    const filter = {};
    if (estado) filter.estado = estado.toUpperCase();
    if (q) {
      const rx = new RegExp(q, 'i');
      filter.$or = [
        { 'cliente.numeroDocumento': rx },
        { 'cliente.nombre': rx }
      ];
    }
    const ajustes = await Ajuste.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    res.json({ success: true, data: ajustes });
  } catch (error) {
    console.error('Error en GET /ajustes:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/ajustes/:id
router.get('/:id', protect, async (req, res) => {
  try {
    const ajuste = await Ajuste.findById(req.params.id).lean();
    if (!ajuste) {
      return res.status(404).json({ success: false, message: 'Ajuste no encontrado' });
    }
    res.json({ success: true, data: ajuste });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/ajustes/:id/aprobar
router.patch('/:id/aprobar', protect, authorize('Admin', 'Jefe'), async (req, res) => {
  try {
    const { nota } = req.body;
    if (!notaValida(nota)) {
      return res.status(400).json({ success: false, message: 'La nota es obligatoria' });
    }
    const ajuste = await Ajuste.findById(req.params.id);
    if (!ajuste) {
      return res.status(404).json({ success: false, message: 'Ajuste no encontrado' });
    }
    if (ajuste.estado !== 'SUBIDO') {
      return res.status(409).json({ success: false, message: 'Solo se aprueban ajustes en estado SUBIDO' });
    }

    ajuste.estado = 'APROBADO';
    ajuste.notaAprobacion = nota.trim();
    ajuste.revisadoPor = {
      userId: req.user._id,
      nombre: req.user.nombre || req.user.name || '',
      rol: req.user.rol || '',
      fecha: new Date()
    };
    await ajuste.save();

    try {
      await notificationService.enviarNotificacion(
        ajuste.creadoPor.userId,
        '✅ Ajuste aprobado',
        `Tu ajuste para ${ajuste.cliente.nombre} por $${ajuste.valorAjuste.toLocaleString('es-CO')} fue APROBADO por ${req.user.nombre}. Nota: ${nota.trim()}`,
        { ajusteId: ajuste._id.toString(), estado: 'APROBADO', url: '/Ajustes' },
        'AJUSTE'
      );
    } catch (e) { console.warn('Error notificando aprobación:', e.message); }

    res.json({ success: true, message: 'Ajuste aprobado', data: ajuste });
  } catch (error) {
    console.error('Error en PATCH /aprobar:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/ajustes/:id/denegar
router.patch('/:id/denegar', protect, authorize('Admin', 'Jefe'), async (req, res) => {
  try {
    const { nota } = req.body;
    if (!notaValida(nota)) {
      return res.status(400).json({ success: false, message: 'La nota es obligatoria' });
    }
    const ajuste = await Ajuste.findById(req.params.id);
    if (!ajuste) {
      return res.status(404).json({ success: false, message: 'Ajuste no encontrado' });
    }
    if (ajuste.estado !== 'SUBIDO') {
      return res.status(409).json({ success: false, message: 'Solo se deniegan ajustes en estado SUBIDO' });
    }

    ajuste.estado = 'DENEGADO';
    ajuste.notaDenegacion = nota.trim();
    ajuste.revisadoPor = {
      userId: req.user._id,
      nombre: req.user.nombre || req.user.name || '',
      rol: req.user.rol || '',
      fecha: new Date()
    };
    await ajuste.save();

    try {
      await notificationService.enviarNotificacion(
        ajuste.creadoPor.userId,
        '❌ Ajuste denegado',
        `Tu ajuste para ${ajuste.cliente.nombre} por $${ajuste.valorAjuste.toLocaleString('es-CO')} fue DENEGADO por ${req.user.nombre}. Nota: ${nota.trim()}`,
        { ajusteId: ajuste._id.toString(), estado: 'DENEGADO', url: '/Ajustes' },
        'AJUSTE'
      );
    } catch (e) { console.warn('Error notificando denegación:', e.message); }

    res.json({ success: true, message: 'Ajuste denegado', data: ajuste });
  } catch (error) {
    console.error('Error en PATCH /denegar:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
