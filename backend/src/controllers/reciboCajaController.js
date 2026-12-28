const ReciboImpresion = require('../models/ReciboImpresion');
const User = require('../models/User');

// ============================================
// SIGUIENTE NUMERO RC (global, empieza en 1339396)
// ============================================
exports.getSiguienteNumero = async (req, res) => {
  try {
    const ultimo = await ReciboImpresion.findOne().sort({ numeroRC: -1 }).select('numeroRC').lean();
    let siguiente = 1339396;
    if (ultimo && ultimo.numeroRC) {
      siguiente = Number(ultimo.numeroRC) + 1;
    }
    res.json({ success: true, siguiente });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// CREAR RECIBO (Coordinador, Admin, Jefe)
// ============================================
exports.crearRecibo = async (req, res) => {
  try {
    const {
      numeroRC,
      clienteNombre,
      clienteCedula,
      clienteDireccion,
      fecha,
      productos,
      subtotal,
      total,
      formaPago,
    } = req.body;

    if (!clienteNombre || !clienteCedula || !productos || !productos.length) {
      return res.status(400).json({
        success: false,
        message: 'Cliente, cedula y al menos un producto son obligatorios',
      });
    }

    // Verificar que el numeroRC no exista
    const existe = await ReciboImpresion.findOne({ numeroRC: Number(numeroRC) });
    if (existe) {
      return res.status(400).json({
        success: false,
        message: 'El numero RC ' + numeroRC + ' ya existe',
      });
    }

    const recibo = new ReciboImpresion({
      numeroRC: Number(numeroRC),
      clienteNombre,
      clienteCedula,
      clienteDireccion: clienteDireccion || '',
      fecha: fecha ? new Date(fecha) : new Date(),
      productos,
      subtotal: Number(subtotal) || 0,
      total: Number(total) || 0,
      formaPago: formaPago || 'EFECTIVO COBRADOR',
      digitadorUsuarioId: req.user._id,
      digitadorNombre: req.user.nombre || req.user.email,
      digitadorRol: req.user.rol,
      estado: 'POR_DIGITAR',
      creadoPor: req.user._id,
    });

    await recibo.save();

    res.status(201).json({
      success: true,
      message: 'Recibo creado correctamente',
      data: recibo,
    });
  } catch (error) {
    console.error('Error crearRecibo:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// LISTAR RECIBOS POR ESTADO
// ============================================
exports.getRecibos = async (req, res) => {
  try {
    const { estado } = req.query;
    const query = {};
    if (estado) query.estado = estado;

    const recibos = await ReciboImpresion.find(query)
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    res.json({ success: true, count: recibos.length, data: recibos });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// OBTENER UN RECIBO
// ============================================
exports.getRecibo = async (req, res) => {
  try {
    const recibo = await ReciboImpresion.findById(req.params.id).lean();
    if (!recibo) {
      return res.status(404).json({ success: false, message: 'Recibo no encontrado' });
    }
    res.json({ success: true, data: recibo });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// DIGITAR RECIBO (cambia estado a DIGITADO)
// ============================================
exports.digitarRecibo = async (req, res) => {
  try {
    const recibo = await ReciboImpresion.findById(req.params.id);
    if (!recibo) {
      return res.status(404).json({ success: false, message: 'Recibo no encontrado' });
    }
    if (recibo.estado === 'DIGITADO') {
      return res.status(400).json({ success: false, message: 'El recibo ya fue digitado' });
    }

    recibo.estado = 'DIGITADO';
    recibo.digitadoPor = req.user._id;
    recibo.digitadoPorNombre = req.user.nombre || req.user.email;
    recibo.fechaDigitado = new Date();
    await recibo.save();

    res.json({ success: true, message: 'Recibo digitado correctamente', data: recibo });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
