const Cliente = require('../models/Cliente');
const Servicio = require('../models/Servicio');
const Ajuste = require('../models/Ajuste');
const Visita = require('../models/Visita');
const DesconexionReconexion = require('../models/DesconexionReconexion');
const ReciboImpresion = require('../models/ReciboImpresion');
const SolicitudRecibo = require('../models/SolicitudRecibo');
const Transferencia = require('../models/Transferencia');

const CATEGORIAS = {
  servicios: {
    modelo: Servicio,
    filtro: (id) => ({ codigoIdentificador: id }),
    campos: 'cliente codigoIdentificador tipoServicio estado prioridad fechaLimite direccion tecnico createdAt',
    orden: { createdAt: -1 },
  },
  ajustes: {
    modelo: Ajuste,
    filtro: (id) => ({ 'cliente.numeroDocumento': id }),
    campos: 'cliente valorAjuste motivoAjuste estado notas createdAt',
    orden: { createdAt: -1 },
  },
  visitas: {
    modelo: Visita,
    filtro: (id) => ({ codigoCliente: id }),
    campos: 'cliente codigoCliente fecha tecnicoNombre observaciones createdAt',
    orden: { fecha: -1, createdAt: -1 },
  },
  desconexiones: {
    modelo: DesconexionReconexion,
    filtro: (id) => ({ codigoCliente: id, tipo: 'DESCONEXION' }),
    campos: 'cliente codigoCliente tipo fecha observaciones estado realizadoPorNombre createdAt',
    orden: { fecha: -1, createdAt: -1 },
  },
  reconexiones: {
    modelo: DesconexionReconexion,
    filtro: (id) => ({ codigoCliente: id, tipo: 'RECONEXION' }),
    campos: 'cliente codigoCliente tipo fecha observaciones estado realizadoPorNombre createdAt',
    orden: { fecha: -1, createdAt: -1 },
  },
  transferencias: {
    modelo: Transferencia,
    filtro: (id) => ({ codigoIdentificador: id }),
    campos: 'nombreUsuario codigoIdentificador numeroDocumento valor fechaTransferencia zonaSector bancoCuenta estado createdAt',
    orden: { fechaTransferencia: -1, createdAt: -1 },
  },
};

exports.buscarClientes = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) {
      return res.json({ success: true, data: [] });
    }

    const regex = new RegExp(q, 'i');
    const clientes = await Cliente.find({
      $or: [{ nombre: regex }, { identificador: regex }, { telefono: regex }],
    }).limit(20).lean();

    const resultado = await Promise.all(
      clientes.map(async (c) => {
        const id = c.identificador;
        const conteos = {};
        let total = 0;
        for (const [key, cfg] of Object.entries(CATEGORIAS)) {
          const count = await cfg.modelo.countDocuments(cfg.filtro(id));
          conteos[key] = count;
          total += count;
        }
        const rec1 = await ReciboImpresion.countDocuments({ clienteCedula: id });
        const rec2 = await SolicitudRecibo.countDocuments({ 'cliente.codigo': id });
        conteos.recibos = rec1 + rec2;
        total += conteos.recibos;

        return {
          _id: c._id,
          nombre: c.nombre,
          identificador: c.identificador,
          telefono: c.telefono,
          totalRegistros: total,
          conteos,
        };
      })
    );

    resultado.sort((a, b) => b.totalRegistros - a.totalRegistros);
    res.json({ success: true, data: resultado });
  } catch (err) {
    console.error('[historial] buscarClientes:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.resumenCliente = async (req, res) => {
  try {
    const { identificador } = req.params;
    const resumen = {};
    for (const [key, cfg] of Object.entries(CATEGORIAS)) {
      resumen[key] = await cfg.modelo.countDocuments(cfg.filtro(identificador));
    }
    const rec1 = await ReciboImpresion.countDocuments({ clienteCedula: identificador });
    const rec2 = await SolicitudRecibo.countDocuments({ 'cliente.codigo': identificador });
    resumen.recibos = rec1 + rec2;
    res.json({ success: true, data: resumen });
  } catch (err) {
    console.error('[historial] resumenCliente:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.historialCliente = async (req, res) => {
  try {
    const { identificador } = req.params;
    const { categoria = 'servicios', page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    if (categoria === 'recibos') {
      const [r1, r2] = await Promise.all([
        ReciboImpresion.find({ clienteCedula: identificador })
          .sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)).lean(),
        SolicitudRecibo.find({ 'cliente.codigo': identificador })
          .sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)).lean(),
      ]);
      const total1 = await ReciboImpresion.countDocuments({ clienteCedula: identificador });
      const total2 = await SolicitudRecibo.countDocuments({ 'cliente.codigo': identificador });

      const data = [
        ...r1.map((r) => ({ ...r, _tipoRecibo: 'IMPRESION' })),
        ...r2.map((r) => ({ ...r, _tipoRecibo: 'SOLICITUD' })),
      ].sort((a, b) => new Date(b.fecha || b.createdAt) - new Date(a.fecha || a.createdAt));

      return res.json({
        success: true,
        data,
        pagination: { page: parseInt(page), limit: parseInt(limit), total: total1 + total2 },
      });
    }

    const cfg = CATEGORIAS[categoria];
    if (!cfg) {
      return res.status(400).json({ success: false, message: 'Categoria invalida' });
    }

    const filtro = cfg.filtro(identificador);
    const [registros, total] = await Promise.all([
      cfg.modelo.find(filtro).select(cfg.campos).sort(cfg.orden).skip(skip).limit(parseInt(limit)).lean(),
      cfg.modelo.countDocuments(filtro),
    ]);

    res.json({
      success: true,
      data: registros,
      pagination: { page: parseInt(page), limit: parseInt(limit), total },
    });
  } catch (err) {
    console.error('[historial] historialCliente:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};
