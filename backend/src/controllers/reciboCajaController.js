const ReciboImpresion = require('../models/ReciboImpresion');
const User = require('../models/User');
const Notificacion = require('../models/Notificacion');
const pushService = require('../services/pushService');

// ============================================
// HELPER: NOTIFICAR A ADMIN/JEFE (campanita + push)
// ============================================
const notificarAdminJefe = async (titulo, mensaje, datos = {}) => {
  try {
    const usuarios = await User.find({ activo: true, rol: { $in: ['Admin', 'Jefe'] } });
    for (const u of usuarios) {
      try {
        await Notificacion.create({
          titulo,
          mensaje,
          tipo: 'RECIBO',
          usuario: u._id,
          destinatario: u._id,
          datos: { ...datos, url: '/RecibosPorDigitar' },
        });
        await pushService.enviarNotificacionPush(u._id, {
          title: titulo,
          body: mensaje,
          data: { ...datos, url: '/RecibosPorDigitar', tipo: 'RECIBO' },
        });
      } catch (err) {
        console.error('Error notificando a', u.email, ':', err.message);
      }
    }
  } catch (error) {
    console.error('Error notificarAdminJefe:', error.message);
  }
};

// ============================================
// HELPER: NOTIFICAR AL CREADOR (campanita + push)
// ============================================
const notificarCreador = async (usuarioId, titulo, mensaje, datos = {}) => {
  try {
    if (!usuarioId) return;
    await Notificacion.create({
      titulo,
      mensaje,
      tipo: 'RECIBO',
      usuario: usuarioId,
      destinatario: usuarioId,
      datos: { ...datos, url: '/RecibosDigitados' },
    });
    await pushService.enviarNotificacionPush(usuarioId, {
      title: titulo,
      body: mensaje,
      data: { ...datos, url: '/RecibosDigitados', tipo: 'RECIBO' },
    });
  } catch (error) {
    console.error('Error notificarCreador:', error.message);
  }
};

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

    // Notificar a Admin/Jefe (campanita + push)
    await notificarAdminJefe(
      'Nuevo Recibo de Caja',
      'RC ' + recibo.numeroRC + ' de ' + recibo.clienteNombre + ' por $ ' + (recibo.total || 0).toFixed(2),
      { reciboId: recibo._id.toString(), numeroRC: recibo.numeroRC, cliente: recibo.clienteNombre, total: recibo.total }
    );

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
    const { estado, search, fechaInicio, fechaFin } = req.query;
    const query = {};
    if (estado) query.estado = estado;

    // Filtro por búsqueda (nombre, cédula o número RC)
    if (search && search.trim()) {
      const texto = search.trim();
      const regex = new RegExp(texto, 'i');
      query.$or = [
        { clienteNombre: regex },
        { clienteCedula: regex },
        { numeroRC: Number(texto) || -1 },
      ];
    }

    // Filtro por fecha (rango)
    if (fechaInicio || fechaFin) {
      query.fecha = {};
      if (fechaInicio) {
        const inicio = new Date(fechaInicio + 'T00:00:00.000-05:00');
        query.fecha.$gte = inicio;
      }
      if (fechaFin) {
        const fin = new Date(fechaFin + 'T23:59:59.999-05:00');
        query.fecha.$lte = fin;
      }
    }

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
    // Guardar fechaDigitado como string YYYY-MM-DD en zona horaria de Ecuador
    const now = new Date();
    const ecuadorDate = new Date(now.getTime() - 5 * 60 * 60 * 1000);
    recibo.fechaDigitado = ecuadorDate.toISOString().split('T')[0];
    await recibo.save();

    // Notificar al creador (campanita + push)
    await notificarCreador(
      recibo.creadoPor || recibo.digitadorUsuarioId,
      'Recibo Digitado',
      'RC ' + recibo.numeroRC + ' de ' + recibo.clienteNombre + ' fue digitado',
      { reciboId: recibo._id.toString(), numeroRC: recibo.numeroRC, cliente: recibo.clienteNombre }
    );

    res.json({ success: true, message: 'Recibo digitado correctamente', data: recibo });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


// ============================================
// GENERAR PDF DEL RECIBO (formato térmico 80mm)
// ============================================
exports.generarPDF = async (req, res) => {
  try {
    const PDFDocument = require('pdfkit');
    const ReciboImpresion = require('../models/ReciboImpresion');

    const recibo = await ReciboImpresion.findById(req.params.id).lean();
    if (!recibo) {
      return res.status(404).json({ success: false, message: 'Recibo no encontrado' });
    }

    const anchoPagina = 164; // 58mm en pt
    const doc = new PDFDocument({
      size: [anchoPagina, 600],
      margin: 4,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=recibo-' + recibo.numeroRC + '.pdf');
    doc.pipe(res);

    // Usar Courier (monoespaciado) para alinear con padLinea
    doc.font('Helvetica-Bold').fontSize(9);

    const ancho = 32;
    const padLinea = (izq, der) => {
      return { izq: String(izq || ''), der: String(der || '') };
    };
    const lineaGuiones = () => '-'.repeat(ancho);
    const lineaIguales = () => '='.repeat(ancho);

    const cortarLinea = (texto, max = ancho) => {
      const str = String(texto || '');
      // Para el nombre del cliente, la direccion y el header, cortar por palabras
      if (str.startsWith('Cliente:') || str.startsWith('CLL') || str.startsWith('TELECOMUNICACIONES') || str.startsWith('RUC.') || str.startsWith('C - QUITO') || str.startsWith('2591640')) {
        const palabras = str.split(' ');
        const lineas = [];
        let lineaActual = '';
        for (const palabra of palabras) {
          if ((lineaActual + ' ' + palabra).trim().length <= max) {
            lineaActual = (lineaActual + ' ' + palabra).trim();
          } else {
            if (lineaActual) lineas.push(lineaActual);
            lineaActual = palabra;
          }
        }
        if (lineaActual) lineas.push(lineaActual);
        return lineas;
      }
      // Para el resto, cortar por caracteres si es muy largo
      if (str.startsWith('C (CEDULA)') || str.startsWith('RC ') || str.startsWith('Fecha:') || str.startsWith('Digitador:') || str.startsWith('Forma Pago:') || str.startsWith('TELECOMUNICACIONES') || str.startsWith('C - QUITO') || str.startsWith('2591640')) {
        return [str];
      }
      if (str.length <= max) return [str];
      const partes = [];
      for (let i = 0; i < str.length; i += max) {
        partes.push(str.substring(i, i + max));
      }
      return partes;
    };

    const fecha = recibo.fecha ? new Date(recibo.fecha).toISOString().split('T')[0].split('-').reverse().join('/') : new Date().toISOString().split('T')[0].split('-').reverse().join('/');

    let y = 8;
    const escribir = (texto, opciones = {}) => {
      // Si es un objeto { izq, der } (padLinea), dibujar izq a la izquierda y der a la derecha
      if (texto && typeof texto === 'object' && 'izq' in texto && 'der' in texto) {
        doc.text(texto.izq, 4, y, { width: anchoPagina - 8, align: 'left', lineBreak: false });
        doc.text(texto.der, 4, y, { width: anchoPagina - 8, align: 'right', lineBreak: false });
        y += 24;
        return;
      }
      const partes = cortarLinea(texto);
      partes.forEach(parte => {
        const align = opciones.align || 'left';
        const x = align === 'center' ? 0 : 4;
        const width = align === 'center' ? anchoPagina : anchoPagina - 8;
        doc.text(parte, x, y, { width, align, lineBreak: false });
        y += 16;
      });
    };

    // Header centrado
    escribir('TELECOMUNICACIONES LA RED S.A.', { align: 'center' });
    escribir('RUC. 1792554136001 Regimen Simplificado', { align: 'center' });
    escribir('C - QUITO', { align: 'center' });
    escribir('2591640', { align: 'center' });

    escribir(lineaGuiones());
    escribir('RC COORDINADOR Nro. ' + (recibo.numeroRC || ''));
    escribir('Fecha: ' + fecha);
    escribir(lineaGuiones());
    escribir('RECIBO DE CAJA ECUADOR');
    escribir(lineaGuiones());
    escribir('Cliente: ' + (recibo.clienteNombre || ''));
    escribir('C (CEDULA): # ' + (recibo.clienteCedula || ''));
    escribir(recibo.clienteDireccion || '');
    escribir(lineaIguales());
    escribir(padLinea('Producto', 'Valor'));

    (recibo.productos || []).forEach(p => {
      const nombre = p.tipo === 'TELEVISION' ? 'TELEVISION' : 'INTERNET';
      const etiqueta = nombre + (p.codigo ? ' ' + p.codigo : '');
      const valor = '$ ' + Number(p.valor || 0).toFixed(2);
      escribir(padLinea(etiqueta, valor));
    });

    escribir(lineaGuiones());
    escribir(padLinea('SUBTOTAL:', '$ ' + Number(recibo.subtotal || 0).toFixed(2)));
    escribir(padLinea('TOTAL A PAGAR:', '$ ' + Number(recibo.total || 0).toFixed(2)));
    escribir(lineaGuiones());
    escribir('Forma Pago: ' + (recibo.formaPago || 'EFECTIVO COBRADOR'));
    escribir('');
    escribir(lineaGuiones());
    escribir('Digitador: ' + (recibo.digitadorNombre || ''));
    escribir(lineaGuiones());

    doc.end();
  } catch (error) {
    console.error('Error generarPDF:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};


// ============================================
// RECAUDO POR FECHA (agrupado por digitador)
// ============================================
exports.getRecaudo = async (req, res) => {
  try {
    const { fecha } = req.query;
    if (!fecha) {
      return res.status(400).json({ success: false, message: 'Fecha requerida' });
    }

    // Filtrar por fechaDigitado (string YYYY-MM-DD en zona horaria de Ecuador)
    // o por Date (para recibos antiguos)
    const inicio = new Date(fecha + 'T00:00:00.000-05:00');
    const fin = new Date(fecha + 'T23:59:59.999-05:00');

    // Sin filtro de estado: mostrar todos los recibos ingresados/creados/digitados ese día
    const recibos = await ReciboImpresion.find({
      $or: [
        { fechaDigitado: fecha.trim() },
        { fechaDigitado: { $gte: inicio, $lte: fin } },
        { createdAt: { $gte: inicio, $lte: fin } },
        { fecha: { $gte: inicio, $lte: fin } },
      ],
    }).lean();

    // Agrupar por digitador
    const agrupado = {};
    recibos.forEach(r => {
      const key = r.digitadoPorNombre || r.digitadorNombre || 'Sin nombre';
      if (!agrupado[key]) {
        agrupado[key] = { nombre: key, total: 0, cantidad: 0 };
      }
      agrupado[key].total += Number(r.total || 0);
      agrupado[key].cantidad += 1;
    });

    const data = Object.values(agrupado).sort((a, b) => b.total - a.total);
    const totalGeneral = data.reduce((acc, d) => acc + d.total, 0);

    res.json({ success: true, data, totalGeneral, cantidadRecibos: recibos.length });
  } catch (error) {
    console.error('Error getRecaudo:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};


// ============================================
// TRANSFERIR RECAUDO A ALEJANDRO ABRIL
// ============================================
exports.transferirRecaudo = async (req, res) => {
  try {
    const { usuarioOrigenId, usuarioOrigenNombre, monto, fecha } = req.body;
    if (!usuarioOrigenId || !monto) {
      return res.status(400).json({ success: false, message: 'Faltan datos' });
    }

    // Buscar a Alejandro Abril por email
    const User = require('../models/User');
    const destino = await User.findOne({ email: 'alejorodrigo7@gmail.com' });
    if (!destino) {
      return res.status(404).json({ success: false, message: 'Usuario destino no encontrado' });
    }

    const TransferenciaRecaudo = require('../models/TransferenciaRecaudo');
    const now = new Date();
    const ecuadorDate = new Date(now.getTime() - 5 * 60 * 60 * 1000);

    const transferencia = await TransferenciaRecaudo.create({
      usuarioOrigen: usuarioOrigenId,
      usuarioOrigenNombre: usuarioOrigenNombre,
      usuarioDestino: destino._id,
      usuarioDestinoNombre: destino.nombre || 'Alejandro Abril',
      monto: Number(monto),
      tipo: 'TRANSFERENCIA',
      estado: 'PENDIENTE',
      fecha: new Date(fecha + 'T12:00:00.000-05:00'),
      fechaDigitado: ecuadorDate.toISOString().split('T')[0],
      creadoPor: req.user._id,
    });

    res.status(201).json({ success: true, message: 'Transferencia creada', data: transferencia });
  } catch (error) {
    console.error('Error transferirRecaudo:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// DEPOSITAR RECAUDO
// ============================================
exports.depositarRecaudo = async (req, res) => {
  try {
    const { usuarioOrigenId, usuarioOrigenNombre, monto, fecha, valor, numeroDeposito, cuenta } = req.body;
    if (!usuarioOrigenId || !monto || !numeroDeposito || !cuenta) {
      return res.status(400).json({ success: false, message: 'Faltan datos' });
    }

    const TransferenciaRecaudo = require('../models/TransferenciaRecaudo');
    const now = new Date();
    const ecuadorDate = new Date(now.getTime() - 5 * 60 * 60 * 1000);

    const deposito = await TransferenciaRecaudo.create({
      usuarioOrigen: usuarioOrigenId,
      usuarioOrigenNombre: usuarioOrigenNombre,
      monto: Number(monto),
      tipo: 'DEPOSITO',
      estado: 'ACEPTADO',
      datosDeposito: {
        valor: Number(valor) || Number(monto),
        numeroDeposito,
        cuenta,
      },
      fecha: new Date(fecha + 'T12:00:00.000-05:00'),
      fechaDigitado: ecuadorDate.toISOString().split('T')[0],
      creadoPor: req.user._id,
      aceptadoPor: req.user._id,
      fechaAceptacion: new Date(),
    });

    res.status(201).json({ success: true, message: 'Depósito registrado', data: deposito });
  } catch (error) {
    console.error('Error depositarRecaudo:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// TRANSFERENCIAS PENDIENTES (para Alejandro)
// ============================================
exports.getTransferenciasPendientes = async (req, res) => {
  try {
    const TransferenciaRecaudo = require('../models/TransferenciaRecaudo');
    const pendientes = await TransferenciaRecaudo.find({
      estado: 'PENDIENTE',
      tipo: 'TRANSFERENCIA',
    }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, count: pendientes.length, data: pendientes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// ACEPTAR TRANSFERENCIA
// ============================================
exports.aceptarTransferencia = async (req, res) => {
  try {
    const TransferenciaRecaudo = require('../models/TransferenciaRecaudo');
    const t = await TransferenciaRecaudo.findById(req.params.id);
    if (!t) return res.status(404).json({ success: false, message: 'Transferencia no encontrada' });
    if (t.estado !== 'PENDIENTE') return res.status(400).json({ success: false, message: 'No está pendiente' });

    t.estado = 'ACEPTADO';
    t.aceptadoPor = req.user._id;
    t.fechaAceptacion = new Date();
    await t.save();

    res.json({ success: true, message: 'Transferencia aceptada', data: t });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// RECHAZAR TRANSFERENCIA
// ============================================
exports.rechazarTransferencia = async (req, res) => {
  try {
    const TransferenciaRecaudo = require('../models/TransferenciaRecaudo');
    const t = await TransferenciaRecaudo.findById(req.params.id);
    if (!t) return res.status(404).json({ success: false, message: 'Transferencia no encontrada' });
    if (t.estado !== 'PENDIENTE') return res.status(400).json({ success: false, message: 'No está pendiente' });

    t.estado = 'RECHAZADO';
    t.aceptadoPor = req.user._id;
    t.fechaAceptacion = new Date();
    await t.save();

    res.json({ success: true, message: 'Transferencia rechazada', data: t });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// RECEPCIÓN DE RECAUDO (todos los recibidos, con filtro de fecha)
// ============================================
exports.getRecepcionRecaudo = async (req, res) => {
  try {
    const { fecha } = req.query;
    const TransferenciaRecaudo = require('../models/TransferenciaRecaudo');
    const query = { estado: 'ACEPTADO' };
    if (fecha) {
      query.fechaDigitado = fecha.trim();
    }
    const recibidos = await TransferenciaRecaudo.find(query).sort({ createdAt: -1 }).lean();
    const totalGeneral = recibidos.reduce((acc, r) => acc + Number(r.monto || 0), 0);
    res.json({ success: true, count: recibidos.length, totalGeneral, data: recibidos });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
