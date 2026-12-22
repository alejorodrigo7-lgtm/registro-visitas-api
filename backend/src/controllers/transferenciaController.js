const Transferencia = require('../models/Transferencia');
const User = require('../models/User');
const Notificacion = require('../models/Notificacion');
const pushService = require('../services/pushService');

// ✅ SHARP PARA COMPRIMIR IMÁGENES
const sharp = require('sharp');

// ============================================
// 📸 COMPRIMIR IMAGEN (SOPORTA CLOUDINARY Y BASE64)
// ============================================
const comprimirImagen = async (imagen) => {
    try {
        // ✅ Si es URL de Cloudinary (empieza con http)
        if (imagen && imagen.startsWith('http')) {
            console.log('✅ Imagen es URL de Cloudinary, no se comprime');
            return imagen;
        }

        // ✅ Si es base64 con prefijo
        if (imagen && imagen.startsWith('data:image')) {
            let base64Data = imagen.split(',')[1];
            
            // Validar que sea base64 válido
            if (!/^[A-Za-z0-9+/=]+$/.test(base64Data.substring(0, 100))) {
                return imagen; // Devolver original si no es válido
            }

            // Comprimir con sharp
            const buffer = Buffer.from(base64Data, 'base64');
            const compressedBuffer = await sharp(buffer)
                .resize(300, 300, { fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 60 })
                .toBuffer();

            return `data:image/jpeg;base64,${compressedBuffer.toString('base64')}`;
        }

        // ✅ Si es base64 sin prefijo
        if (imagen && imagen.length > 100) {
            // Validar que sea base64 válido
            if (!/^[A-Za-z0-9+/=]+$/.test(imagen.substring(0, 100))) {
                return `data:image/jpeg;base64,${imagen}`;
            }

            // Comprimir con sharp
            const buffer = Buffer.from(imagen, 'base64');
            const compressedBuffer = await sharp(buffer)
                .resize(300, 300, { fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 60 })
                .toBuffer();

            return `data:image/jpeg;base64,${compressedBuffer.toString('base64')}`;
        }

        // Si no hay imagen o es null
        console.log('⚠️ No hay imagen para comprimir');
        return imagen;
    } catch (error) {
        console.error('❌ Error comprimiendo imagen:', error.message);
        return imagen; // Devolver la imagen original si falla la compresión
    }
};

// ============================================
// 📲 ENVIAR NOTIFICACIÓN DE TRANSFERENCIA
// ============================================
// ============================================
// ENVIAR NOTIFICACION DE TRANSFERENCIA (campana a todos + push al creador)
// ============================================
const enviarNotificacionTransferencia = async (usuarioIdCreador, titulo, mensaje, data = {}) => {
  console.log('[enviarNotificacionTransferencia] INICIO - creador:', usuarioIdCreador, 'estado:', data.estado);
  try {
    // Agregar url por defecto segun el tipo/estado si no viene
    if (!data.url) {
      const tipo = data.tipo || '';
      const estado = data.estado || '';
      if (tipo === 'TRANSFERENCIA_DENEGADA') data.url = '/TransferenciasDenegadas';
      else if (tipo === 'TRANSFERENCIA_RESUELTA') data.url = '/RevisionResoluciones';
      else if (tipo === 'TRANSFERENCIA_APROBADA') data.url = '/TransferenciasDenegadas';
      else if (tipo === 'TRANSFERENCIA_RECHAZADA') data.url = '/TransferenciasDenegadas';
      else if (tipo === 'NUEVA_TRANSFERENCIA') data.url = '/RevisionTransferencias';
      else if (estado === 'CONFIRMADA') data.url = '/ConfirmacionTransferencias';
      else if (estado === 'INGRESADA') data.url = '/IngresoTransferencias';
      else if (estado === 'SUBIDA') data.url = '/RevisionTransferencias';
      else data.url = '/RevisionTransferencias';
    }
    const mongoose = require('mongoose');
    if (!usuarioIdCreador || !mongoose.Types.ObjectId.isValid(usuarioIdCreador)) {
      console.error('usuarioId creador invalido:', usuarioIdCreador);
      throw new Error('usuarioId creador invalido: ' + usuarioIdCreador);
    }
    // 1) CAMPANA a TODOS los usuarios activos
    const todosLosUsuarios = await User.find({ activo: true });
    console.log('Creando campana de transferencia para ' + todosLosUsuarios.length + ' usuarios');
    for (const usuarioNotif of todosLosUsuarios) {
      try {
        await Notificacion.create({
          titulo,
          mensaje,
          tipo: 'transferencia',
          usuario: usuarioNotif._id,
          destinatario: usuarioNotif._id,
          datos: data,
        });
      } catch (err) {
        console.error('Error creando campana para ' + usuarioNotif.email + ':', err.message);
      }
    }
    console.log('Campana de transferencia creada para todos');
    // 2) PUSH solo al creador
    try {
      await pushService.enviarNotificacionPush(usuarioIdCreador, {
        title: titulo,
        body: mensaje,
        data: { ...data, tipo: 'transferencia' },
      });
      console.log('Push enviado al creador:', usuarioIdCreador);
    } catch (pushError) {
      console.error('Error push al creador:', pushError.message);
    }
  } catch (error) {
    console.error('Error enviarNotificacionTransferencia:', error.message, error.name);
  }
};

// ============================================
// 📤 SUBIR TRANSFERENCIA (CON COMPRESIÓN)
// ============================================
exports.subirTransferencia = async (req, res) => {
  console.log('📤 subirTransferencia - INICIO');
  console.log(`📤 Usuario: ${req.user?.email}`);

  try {
    const {
      fechaTransferencia,
      codigoIdentificador,
      nombreUsuario,
      numeroDocumento,
      valor,
      zonaSector,
      barrio,
      bancoCuenta,
      soporte,
      imagenComprobante,
    } = req.body;

    if (!fechaTransferencia || !codigoIdentificador || !nombreUsuario || 
        !numeroDocumento || !valor || !zonaSector || !barrio || 
        !bancoCuenta || !soporte) {
      console.log('❌ Error: Campos faltantes');
      return res.status(400).json({
        success: false,
        message: 'Todos los campos son obligatorios',
      });
    }

    // Validacion: verificar documento duplicado SOLO entre transferencias NO denegadas
    const documentoExistente = await Transferencia.findOne({
      numeroDocumento: numeroDocumento.trim(),
      estado: { $ne: 'DENEGADA' }
    });

    if (documentoExistente) {
      console.log('Documento duplicado activo: ' + numeroDocumento + ' (estado: ' + documentoExistente.estado + ')');
      return res.status(400).json({
        success: false,
        message: 'El numero de documento ' + numeroDocumento + ' ya esta registrado en otra transferencia activa (' + documentoExistente.estado + ')',
        campo: 'numeroDocumento',
        transferenciaExistente: {
          id: documentoExistente._id,
          fecha: documentoExistente.fechaTransferencia,
          nombre: documentoExistente.nombreUsuario,
          estado: documentoExistente.estado
        }
      });
    }

    const responsable = await User.findById(req.user._id);
    if (!responsable) {
      console.log('❌ Responsable no encontrado');
      return res.status(404).json({
        success: false,
        message: 'Usuario responsable no encontrado',
      });
    }

    // ✅ COMPRIMIR IMAGEN ANTES DE GUARDAR
    const imagenComprimida = await comprimirImagen(imagenComprobante);

    const transferencia = await Transferencia.create({
      responsable: responsable.nombre,
      responsableId: req.user._id,
      fechaTransferencia: new Date(fechaTransferencia),
      codigoIdentificador,
      nombreUsuario,
      numeroDocumento,
      valor: parseFloat(valor),
      zonaSector,
      barrio,
      bancoCuenta,
      soporte,
      imagenComprobante: imagenComprimida,
      estado: 'SUBIDA',
    });

    // 1. Crear notificacion en CAMPANA para TODOS los usuarios (incluyendo al que sube)
    const todosLosUsuarios = await User.find({
      activo: true,
    });

    console.log(`📢 Creando notificacion en campana para ${todosLosUsuarios.length} usuarios`);

    for (const usuario of todosLosUsuarios) {
      await Notificacion.create({
        titulo: '💰 Nueva Transferencia',
        mensaje: `${responsable.nombre} subio la transferencia de ${nombreUsuario} por $${parseFloat(valor).toFixed(2)}`,
        tipo: 'transferencia',
        usuario: usuario._id,
        datos: {
          transferenciaId: transferencia._id,
          nombreUsuario,
          valor: parseFloat(valor),
          estado: 'SUBIDA',
          tipo: 'NUEVA_TRANSFERENCIA',
          screen: 'RevisionTransferencias',
          url: '/RevisionTransferencias',
        },
      });
    }

    // 2. Enviar PUSH solo a otros usuarios (excepto al que sube)
    const usuariosConPush = await User.find({
      _id: { $ne: req.user._id },
      activo: true,
      rol: { $in: ['Admin', 'Jefe', 'Coordinador'] },
      expoPushToken: { $exists: true, $nin: [null, ''] },
    });

    console.log(`Enviando push a ${usuariosConPush.length} usuarios (Admin/Jefe/Coordinador)`);

    for (const usuario of usuariosConPush) {
      try {
        await pushService.enviarNotificacionPush(usuario._id, {
          title: '💰 Nueva Transferencia',
          body: `${responsable.nombre} subio la transferencia de ${nombreUsuario} por $${parseFloat(valor).toFixed(2)}`,
          data: {
            transferenciaId: transferencia._id,
            nombreUsuario,
            valor: parseFloat(valor),
            estado: 'SUBIDA',
            tipo: 'NUEVA_TRANSFERENCIA',
            screen: 'RevisionTransferencias',
          url: '/RevisionTransferencias',
          },
        });
      } catch (pushError) {
        console.error(`❌ Error enviando push a ${usuario.email}:`, pushError.message);
      }
    }

    console.log(`✅ Transferencia creada: ${transferencia._id}`);
    res.status(201).json({
      success: true,
      message: 'Transferencia subida correctamente',
      data: transferencia,
    });
  } catch (error) {
    console.error('❌ Error en subirTransferencia:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 📋 OBTENER TODAS LAS TRANSFERENCIAS
// ============================================
exports.getTransferencias = async (req, res) => {
  try {
    const { estado, fechaInicio, fechaFin } = req.query;
    let query = {};

    if (estado) {
      query.estado = estado;
    }

    // Filtro por rango de fechas (getTransferencias)
    if (fechaInicio && fechaFin) {
      // ⚠️ Usar zona horaria de Ecuador (UTC-5) para evitar desfase
      const inicio = new Date(`${fechaInicio}T00:00:00.000-05:00`);
      const fin = new Date(`${fechaFin}T23:59:59.999-05:00`);
      query.fechaTransferencia = { $gte: inicio, $lte: fin };
      console.log(`📅 [getTransferencias] Filtro: ${inicio.toISOString()} a ${fin.toISOString()}`);
    }

    // ✅ TODOS los roles ven TODAS las transferencias
    // (Sin filtro por responsableId)

    // ✅ Límite alto para mostrar todas las transferencias del rango
    const limite = 1000;

    const transferencias = await Transferencia.find(query)
      .populate('responsableId', 'nombre email rol')
      .sort({ createdAt: -1 })
      .limit(limite)
      .lean();

    // Match manual de denegadoPor (puede estar guardado como String o ObjectId)
    const denegadoPorIds = [...new Set(
      transferencias
        .map(t => t.denegadoPor)
        .filter(Boolean)
        .map(id => String(id))
    )];
    let usuariosDenegadores = [];
    if (denegadoPorIds.length > 0) {
      const mongoose = require('mongoose');
      const idsObjectId = denegadoPorIds
        .filter(id => mongoose.Types.ObjectId.isValid(id))
        .map(id => new mongoose.Types.ObjectId(id));
      if (idsObjectId.length > 0) {
        console.log('[DEBUG] denegadoPorIds:', denegadoPorIds);
        console.log('[DEBUG] idsObjectId:', idsObjectId);
        usuariosDenegadores = await User.find(
          { _id: { $in: idsObjectId } },
          'nombre email rol'
        ).lean();
        console.log('[DEBUG] usuariosDenegadores encontrados:', usuariosDenegadores.length);
        console.log('[DEBUG] usuariosDenegadores:', JSON.stringify(usuariosDenegadores));
      }
    }
    const denegadorMap = {};
    usuariosDenegadores.forEach(u => {
      denegadorMap[String(u._id)] = u;
    });
    console.log('[DEBUG] denegadorMap keys:', Object.keys(denegadorMap));
    transferencias.forEach(t => {
      const key = t.denegadoPor ? String(t.denegadoPor) : null;
      console.log('[DEBUG] t.denegadoPor:', t.denegadoPor, 'key:', key, 'match:', !!denegadorMap[key]);
      t.denegadoPorNombre = key && denegadorMap[key] ? denegadorMap[key].nombre : null;
    });

    res.json({
      success: true,
      count: transferencias.length,
      data: transferencias,
    });
  } catch (error) {
    console.error('❌ Error en getTransferencias:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 📋 OBTENER UNA TRANSFERENCIA
// ============================================
exports.getTransferencia = async (req, res) => {
  try {
    const { id } = req.params;
    const transferencia = await Transferencia.findById(id)
      .populate('responsableId', 'nombre email rol');

    if (!transferencia) {
      return res.status(404).json({
        success: false,
        message: 'Transferencia no encontrada',
      });
    }

    res.json({
      success: true,
      data: transferencia,
    });
  } catch (error) {
    console.error('❌ Error en getTransferencia:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// ✅ CONFIRMAR TRANSFERENCIA (CON NOTA DE DENEGACIÓN)
// ============================================
exports.confirmarTransferencia = async (req, res) => {
  console.log('✅ confirmarTransferencia - INICIO');
  console.log(`✅ ID: ${req.params.id}`);
  console.log(`✅ Estado: ${req.body.estado}`);
  console.log(`✅ Nota: ${req.body.notaDenegacion}`);

  try {
    const { id } = req.params;
    const { estado, notaDenegacion, imagenComprobante } = req.body;

    if (!['CONFIRMADA', 'DENEGADA'].includes(estado)) {
      console.log('❌ Error: Estado inválido');
      return res.status(400).json({
        success: false,
        message: 'Estado inválido. Debe ser CONFIRMADA o DENEGADA',
      });
    }

    const transferencia = await Transferencia.findById(id);
    if (!transferencia) {
      console.log('❌ Transferencia no encontrada');
      return res.status(404).json({
        success: false,
        message: 'Transferencia no encontrada',
      });
    }

    if (transferencia.estado !== 'SUBIDA') {
      console.log(`❌ Error: Estado actual ${transferencia.estado} no es SUBIDA`);
      return res.status(400).json({
        success: false,
        message: `La transferencia ya está en estado ${transferencia.estado}`,
      });
    }

    // ✅ VALIDACIÓN: VERIFICAR DOCUMENTO DUPLICADO AL CONFIRMAR
    if (estado === 'CONFIRMADA') {
      const documentoExistente = await Transferencia.findOne({
        numeroDocumento: transferencia.numeroDocumento,
        _id: { $ne: id },
        estado: { $in: ['CONFIRMADA', 'INGRESADA'] }
      });
      
      if (documentoExistente) {
        console.log(`❌ Documento duplicado al confirmar: ${transferencia.numeroDocumento}`);
        return res.status(400).json({
          success: false,
          message: `El número de documento ${transferencia.numeroDocumento} ya está confirmado en otra transferencia`,
          campo: 'numeroDocumento',
          transferenciaExistente: {
            id: documentoExistente._id,
            fecha: documentoExistente.fechaTransferencia,
            nombre: documentoExistente.nombreUsuario
          }
        });
      }
    }

    // ✅ ACTUALIZAR SEGÚN EL ESTADO
    if (estado === 'CONFIRMADA') {
      transferencia.estado = 'CONFIRMADA';
      transferencia.fechaConfirmacion = new Date();
      transferencia.confirmadoPor = req.user._id;
      console.log(`✅ Transferencia CONFIRMADA`);
    } else if (estado === 'DENEGADA') {
      transferencia.estado = 'DENEGADA';
      transferencia.notaDenegacion = notaDenegacion || 'Sin nota';
      transferencia.denegadoPor = req.user._id;
      transferencia.fechaDenegacion = new Date();
      
      if (imagenComprobante) {
        transferencia.imagenComprobante = imagenComprobante;
      }
      console.log(`✅ Transferencia DENEGADA - Nota: ${transferencia.notaDenegacion}`);
    }

    transferencia.updatedAt = new Date();
    await transferencia.save();
    console.log(`✅ Transferencia guardada con estado ${transferencia.estado}`);

    // ✅ ENVIAR NOTIFICACIÓN AL RESPONSABLE
    const titulo = estado === 'CONFIRMADA' ? '✅ Transferencia Confirmada' : '❌ Transferencia Denegada';
    const mensaje = estado === 'CONFIRMADA' 
      ? `Tu transferencia de ${transferencia.nombreUsuario} por $${transferencia.valor.toFixed(2)} ha sido confirmada`
      : `Tu transferencia de ${transferencia.nombreUsuario} por $${transferencia.valor.toFixed(2)} ha sido denegada. Motivo: ${transferencia.notaDenegacion}`;

    await enviarNotificacionTransferencia(
      transferencia.responsableId,
      titulo,
      mensaje,
      {
        transferenciaId: transferencia._id,
        nombreUsuario: transferencia.nombreUsuario,
        valor: transferencia.valor,
        estado: transferencia.estado,
        notaDenegacion: transferencia.notaDenegacion,
      }
    );

    res.json({
      success: true,
      message: `Transferencia ${estado === 'CONFIRMADA' ? 'confirmada' : 'denegada'} correctamente`,
      data: transferencia,
    });
  } catch (error) {
    console.error('❌ Error en confirmarTransferencia:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 💰 INGRESAR TRANSFERENCIA
// ============================================
exports.ingresarTransferencia = async (req, res) => {
  console.log('💰 ingresarTransferencia - INICIO');
  console.log(`💰 ID: ${req.params.id}`);
  console.log(`💰 Estado: ${req.body.estado}`);

  try {
    const { id } = req.params;
    const { estado } = req.body;

    if (!['INGRESADA', 'EN_REVISION'].includes(estado)) {
      console.log('❌ Error: Estado inválido');
      return res.status(400).json({
        success: false,
        message: 'Estado inválido. Debe ser INGRESADA o EN_REVISION',
      });
    }

    const transferencia = await Transferencia.findById(id);
    if (!transferencia) {
      console.log('❌ Transferencia no encontrada');
      return res.status(404).json({
        success: false,
        message: 'Transferencia no encontrada',
      });
    }

    if (transferencia.estado !== 'CONFIRMADA') {
      console.log(`❌ Error: Estado actual ${transferencia.estado} no es CONFIRMADA`);
      return res.status(400).json({
        success: false,
        message: `La transferencia debe estar CONFIRMADA. Estado actual: ${transferencia.estado}`,
      });
    }

    transferencia.estado = estado;
    transferencia.updatedAt = new Date();
    await transferencia.save();
    console.log(`✅ Transferencia ${estado}`);

    const titulo = estado === 'INGRESADA' ? '💰 Transferencia Ingresada' : '📋 Transferencia en Revisión';
    const mensaje = estado === 'INGRESADA'
      ? `Tu transferencia de ${transferencia.nombreUsuario} por $${transferencia.valor.toFixed(2)} ha sido ingresada`
      : `Tu transferencia de ${transferencia.nombreUsuario} por $${transferencia.valor.toFixed(2)} está en revisión`;

    await enviarNotificacionTransferencia(
      transferencia.responsableId,
      titulo,
      mensaje,
      {
        transferenciaId: transferencia._id,
        nombreUsuario: transferencia.nombreUsuario,
        valor: transferencia.valor,
        estado: transferencia.estado,
      }
    );

    res.json({
      success: true,
      message: `Transferencia ${estado === 'INGRESADA' ? 'ingresada' : 'en revisión'} correctamente`,
      data: transferencia,
    });
  } catch (error) {
    console.error('❌ Error en ingresarTransferencia:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 🔍 BUSCAR TRANSFERENCIAS PARA REVISIÓN
// ============================================
exports.buscarTransferenciasRevision = async (req, res) => {
  try {
    const { search, zona, estado, banco, fechaInicio, fechaFin } = req.query;

    // Construir query
    const query = {};

    // Busqueda por texto (nombre, codigo, documento)
    if (search && search.trim() !== '') {
      query.$or = [
        { nombreUsuario: { $regex: search, $options: 'i' } },
        { codigoIdentificador: { $regex: search, $options: 'i' } },
        { numeroDocumento: { $regex: search, $options: 'i' } },
      ];
    }

    // Filtro por zona
    if (zona && zona !== 'TODAS') {
      query.zonaSector = zona;
    }

    // Filtro por estado
    if (estado && estado !== 'TODOS') {
      query.estado = estado;
    }

    // Filtro por banco
    if (banco && banco !== 'TODOS') {
      query.bancoCuenta = banco;
    }

    // Filtro por fecha
    if (fechaInicio || fechaFin) {
      query.fechaTransferencia = {};
      if (fechaInicio) {
        const inicio = new Date(fechaInicio);
        inicio.setHours(0, 0, 0, 0);
        query.fechaTransferencia.$gte = inicio;
      }
      if (fechaFin) {
        const fin = new Date(fechaFin);
        fin.setHours(23, 59, 59, 999);
        query.fechaTransferencia.$lte = fin;
      }
    }

    // SIN LIMITE - buscar en TODA la base de datos
    console.log('🔍 Buscando transferencias:', JSON.stringify(query));

    const esEstadoPendiente = estado === 'CONFIRMADA' || estado === 'SUBIDA' || estado === 'EN_REVISION';
    const limite = esEstadoPendiente ? 1000 : 100;

    const transferencias = await Transferencia.find(query)
      .populate('responsableId', 'nombre email rol')
      .sort({ fechaTransferencia: -1 })
      .lean();

    console.log(`✅ Encontradas: ${transferencias.length}`);

    res.json({
      success: true,
      count: transferencias.length,
      data: transferencias,
    });
  } catch (error) {
    console.error('❌ Error en buscarTransferenciasRevision:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 📋 OBTENER TRANSFERENCIAS POR ESTADO
// ============================================
exports.getTransferenciasByEstado = async (req, res) => {
  console.log('🔍 getTransferenciasByEstado - INICIO');
  
  try {
    const { estado } = req.params;
    console.log(`📊 Estado: ${estado}`);
    console.log(`📊 Usuario: ${req.user?.email}, Rol: ${req.user?.rol}`);

    if (!estado) {
      return res.status(400).json({
        success: false,
        message: 'Se requiere un estado'
      });
    }

    const estadosValidos = ['SUBIDA', 'CONFIRMADA', 'DENEGADA', 'INGRESADA', 'EN_REVISION'];
    if (!estadosValidos.includes(estado)) {
      return res.status(400).json({
        success: false,
        message: `Estado inválido. Estados válidos: ${estadosValidos.join(', ')}`
      });
    }

    let query = { estado };
    
    // ✅ TODOS los roles ven TODAS las transferencias
    // (Sin filtro por responsableId)

    console.log('📊 Usando índice createdAt_-1 para ordenar...');
    
    const esEstadoPendiente = estado === 'CONFIRMADA' || estado === 'SUBIDA' || estado === 'EN_REVISION';
    const limite = esEstadoPendiente ? 1000 : 100;

    const transferencias = await Transferencia.find(query)
      .populate('responsableId', 'nombre email rol')
      .sort({ createdAt: -1 })
      .limit(limite)
      .lean();

    // Match manual de denegadoPor
    const denegadoPorIds = [...new Set(
      transferencias
        .map(t => t.denegadoPor)
        .filter(Boolean)
        .map(id => String(id))
    )];
    let usuariosDenegadores = [];
    if (denegadoPorIds.length > 0) {
      const mongoose = require('mongoose');
      const idsObjectId = denegadoPorIds
        .filter(id => mongoose.Types.ObjectId.isValid(id))
        .map(id => new mongoose.Types.ObjectId(id));
      if (idsObjectId.length > 0) {
        usuariosDenegadores = await User.find(
          { _id: { $in: idsObjectId } },
          'nombre email rol'
        ).lean();
      }
    }
    const denegadorMap = {};
    usuariosDenegadores.forEach(u => {
      denegadorMap[String(u._id)] = u;
    });
    transferencias.forEach(t => {
      const key = t.denegadoPor ? String(t.denegadoPor) : null;
      t.denegadoPorNombre = key && denegadorMap[key] ? denegadorMap[key].nombre : null;
    });


    console.log(`✅ Encontradas: ${transferencias.length}`);
    
    res.json({
      success: true,
      count: transferencias.length,
      data: transferencias,
    });

  } catch (error) {
    console.error('❌ Error en getTransferenciasByEstado:', error.message);
    console.error('📚 Stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error al obtener transferencias por estado',
      error: error.message
    });
  }
};


// ============================================
// NUEVOS METODOS: RESOLUCION DE TRANSFERENCIAS DENEGADAS
// ============================================

exports.getDenegadasPendientes = async (req, res) => {
  try {
    const Transferencia = require('../models/Transferencia');
    const transferencias = await Transferencia.find({
      estado: 'DENEGADA',
      'resolucion.estado': 'denegada',
    'resolucion.descripcion': { $exists: true, $ne: '' },
    })
      .populate('responsableId', 'nombre email rol')
      .populate('denegadoPor', 'nombre email rol')
      .sort({ fechaDenegacion: -1 })
      .lean();
    res.json({ success: true, data: transferencias });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMisDenegadas = async (req, res) => {
  try {
    const Transferencia = require('../models/Transferencia');
    const transferencias = await Transferencia.find({
      responsableId: req.user._id,
      estado: 'DENEGADA',
      'resolucion.estado': 'denegada',
    })
      .populate('responsableId', 'nombre email rol')
      .populate('denegadoPor', 'nombre email rol')
      .sort({ fechaDenegacion: -1 })
      .lean();
    res.json({ success: true, data: transferencias });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.resolverTransferenciaDenegada = async (req, res) => {
  try {
    const { id } = req.params;
    const { descripcion, numeroDocumento, valor, imagenComprobante, bancoCuenta, soporte, barrio, zonaSector, fechaTransferencia } = req.body;
    const Transferencia = require('../models/Transferencia');
    const transferencia = await Transferencia.findById(id);
    if (!transferencia) return res.status(404).json({ success: false, message: 'Transferencia no encontrada' });
    if (transferencia.estado !== 'DENEGADA') return res.status(400).json({ success: false, message: 'La transferencia no esta DENEGADA' });
    if (numeroDocumento) transferencia.numeroDocumento = numeroDocumento;
    if (valor !== undefined) transferencia.valor = valor;
    if (imagenComprobante) transferencia.imagenComprobante = imagenComprobante;
    if (bancoCuenta) transferencia.bancoCuenta = bancoCuenta;
    if (soporte) transferencia.soporte = soporte;
    if (barrio) transferencia.barrio = barrio;
    if (zonaSector) transferencia.zonaSector = zonaSector;
    if (fechaTransferencia) transferencia.fechaTransferencia = new Date(fechaTransferencia);
    transferencia.resolucion = {
      ...transferencia.resolucion,
      estado: 'denegada',
      descripcion: descripcion || '',
      creadoPor: req.user._id,
      creadoPorNombre: req.user.nombre || req.user.email,
      fechaResolucion: new Date(),
    };
    await transferencia.save();
    try {
      const notificationService = require('../services/notificationService');
      if (transferencia.denegadoPor) {
        await notificationService.enviarNotificacion(
          transferencia.denegadoPor,
          'Transferencia RESUELTA',
          'El creador resolvio la transferencia DENEGADA: ' + transferencia.nombreUsuario + ' - ' + String.fromCharCode(36) + transferencia.valor,
          { transferenciaId: transferencia._id.toString(), tipo: 'TRANSFERENCIA_RESUELTA', url: '/RevisionResoluciones' },
          'TRANSFERENCIA_RESUELTA'
        );
      }
    } catch (e) { console.error('Error push admin/jefe:', e.message); }
    res.json({ success: true, message: 'Resolucion guardada. Esperando aprobacion.', data: transferencia });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.aprobarResolucion = async (req, res) => {
  try {
    const { id } = req.params;
    const { notaAprobacion } = req.body;
    const Transferencia = require('../models/Transferencia');
    const transferencia = await Transferencia.findById(id);
    if (!transferencia) return res.status(404).json({ success: false, message: 'Transferencia no encontrada' });
    if (transferencia.estado !== 'DENEGADA') return res.status(400).json({ success: false, message: 'La transferencia no esta DENEGADA' });

    // Verificar si el numeroDocumento ya existe en otra transferencia activa
    const duplicado = await Transferencia.findOne({
      _id: { $ne: transferencia._id },
      numeroDocumento: transferencia.numeroDocumento,
      estado: { $in: ['SUBIDA', 'CONFIRMADA', 'INGRESADA', 'EN_REVISION'] },
    });
    if (duplicado) {
      // La transferencia vieja (duplicado) es la que se elimina.
      // La nueva (esta que se esta aprobando) se mantiene y pasa a SUBIDA.
      console.log('Duplicado detectado. Eliminando la transferencia vieja:', duplicado._id, '-', duplicado.nombreUsuario);
      await Transferencia.findByIdAndDelete(duplicado._id);
      console.log('Transferencia vieja eliminada. La nueva (modificada) se mantiene.');
    }

    transferencia.estado = 'SUBIDA';
    transferencia.resolucion = {
      ...transferencia.resolucion,
      estado: 'SUBIDA',
      aprobadoPor: req.user._id,
      aprobadoPorNombre: req.user.nombre || req.user.email,
      fechaAprobacion: new Date(),
      notaAprobacion: notaAprobacion || '',
    };
    await transferencia.save();
    try {
      const notificationService = require('../services/notificationService');
      if (transferencia.responsableId) {
        await notificationService.enviarNotificacion(
          transferencia.responsableId,
          'Transferencia APROBADA',
          'Tu transferencia DENEGADA fue APROBADA: ' + transferencia.nombreUsuario + ' - ' + String.fromCharCode(36) + transferencia.valor,
          { transferenciaId: transferencia._id.toString(), tipo: 'TRANSFERENCIA_APROBADA', url: '/TransferenciasDenegadas' },
          'TRANSFERENCIA_APROBADA'
        );
      }
    } catch (e) { console.error('Error push creador:', e.message); }
    res.json({ success: true, message: 'Resolucion aprobada.', data: transferencia });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.rechazarResolucion = async (req, res) => {
  try {
    const { id } = req.params;
    const { notaRechazo } = req.body;
    const Transferencia = require('../models/Transferencia');
    const transferencia = await Transferencia.findById(id);
    if (!transferencia) return res.status(404).json({ success: false, message: 'Transferencia no encontrada' });
    if (transferencia.estado !== 'DENEGADA') return res.status(400).json({ success: false, message: 'La transferencia no esta DENEGADA' });
    transferencia.resolucion = {
      ...transferencia.resolucion,
      estado: 'denegada',
      rechazadoPor: req.user._id,
      rechazadoPorNombre: req.user.nombre || req.user.email,
      fechaRechazo: new Date(),
      notaRechazo: notaRechazo || '',
    };
    await transferencia.save();
    try {
      const notificationService = require('../services/notificationService');
      if (transferencia.responsableId) {
        await notificationService.enviarNotificacion(
          transferencia.responsableId,
          'Transferencia RECHAZADA',
          'Tu resolucion fue RECHAZADA. Motivo: ' + (notaRechazo || 'Sin nota'),
          { transferenciaId: transferencia._id.toString(), tipo: 'TRANSFERENCIA_RECHAZADA', url: '/TransferenciasDenegadas' },
          'TRANSFERENCIA_RECHAZADA'
        );
      }
    } catch (e) { console.error('Error push creador:', e.message); }
    res.json({ success: true, message: 'Resolucion rechazada. Las alertas continuan.', data: transferencia });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.verificarAlertasTransferenciasDenegadas = async () => {
  try {
    const ahora = new Date();
    const Transferencia = require('../models/Transferencia');
    const notificationService = require('../services/notificationService');
    const transferencias = await Transferencia.find({
      estado: 'DENEGADA',
      'resolucion.estado': 'denegada',
    }).lean();
    let alertasEnviadas = 0;
    for (const t of transferencias) {
      const ultimaAlerta = t.resolucion && t.resolucion.ultimaAlerta ? new Date(t.resolucion.ultimaAlerta) : null;
      if (ultimaAlerta) {
        const msDesdeUltima = ahora.getTime() - ultimaAlerta.getTime();
        if (msDesdeUltima < 60 * 60 * 1000) continue;
      }
      const destinatariosSet = new Set();
      if (t.responsableId) destinatariosSet.add(t.responsableId.toString());
      if (t.denegadoPor) destinatariosSet.add(t.denegadoPor.toString());
      const destinatarios = Array.from(destinatariosSet);
      const mensaje = 'Transferencia DENEGADA pendiente de resolver: ' + t.nombreUsuario + ' - ' + String.fromCharCode(36) + t.valor;
      for (const destId of destinatarios) {
        try {
          await notificationService.enviarNotificacion(
            destId,
            'Transferencia DENEGADA',
            mensaje,
            { transferenciaId: t._id.toString(), tipo: 'TRANSFERENCIA_DENEGADA', url: '/TransferenciasDenegadas' },
            'TRANSFERENCIA_DENEGADA'
          );
        } catch (e) { console.error('Error push ' + destId + ':', e.message); }
      }
      const incKey = String.fromCharCode(36) + 'inc';
      const updateData = {};
      updateData['resolucion.ultimaAlerta'] = ahora;
      updateData[incKey] = { 'resolucion.alertasEnviadas': 1 };
      await Transferencia.findByIdAndUpdate(t._id, updateData);
      alertasEnviadas++;
    }
    console.log('Transferencias denegadas: ' + alertasEnviadas + ' alertas de ' + transferencias.length + ' pendientes');
    return { total: transferencias.length, alertasEnviadas };
  } catch (error) {
    console.error('Error en verificarAlertasTransferenciasDenegadas:', error);
    return { error: error.message };
  }
};


// DELETE /api/transferencias/:id (Admin/Jefe)
exports.eliminarTransferencia = async (req, res) => {
  try {
    const { id } = req.params;
    const Transferencia = require('../models/Transferencia');

    const transferencia = await Transferencia.findById(id);
    if (!transferencia) {
      return res.status(404).json({ success: false, message: 'Transferencia no encontrada' });
    }

    if (transferencia.estado === 'INGRESADA') {
      return res.status(400).json({
        success: false,
        message: 'No se puede eliminar una transferencia ya INGRESADA',
      });
    }

    await Transferencia.findByIdAndDelete(id);

    console.log('Transferencia eliminada:', id, '-', transferencia.nombreUsuario, '-', transferencia.numeroDocumento);

    res.json({
      success: true,
      message: 'Transferencia eliminada definitivamente',
      data: { _id: id, nombreUsuario: transferencia.nombreUsuario, numeroDocumento: transferencia.numeroDocumento },
    });
  } catch (error) {
    console.error('Error eliminarTransferencia:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};


// ============================================
// CONTEO DE DENEGADAS PENDIENTES DEL CREADOR
// ============================================
exports.getMisDenegadasCount = async (req, res) => {
  try {
    const Transferencia = require('../models/Transferencia');
    const total = await Transferencia.countDocuments({
      responsableId: req.user._id,
      estado: 'DENEGADA',
      'resolucion.estado': 'denegada',
      $or: [
        { 'resolucion.descripcion': { $exists: false } },
        { 'resolucion.descripcion': '' },
      ],
    });
    res.json({ success: true, total });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


// ============================================
// CONTEO DE DENEGADAS PENDIENTES POR CREADOR
// ============================================
exports.getDenegadasPorCreador = async (req, res) => {
  try {
    const Transferencia = require('../models/Transferencia');
    const User = require('../models/User');

    // Agrupar por responsableId las DENEGADAS pendientes
    const grupos = await Transferencia.aggregate([
      {
        $match: {
          estado: 'DENEGADA',
          'resolucion.estado': 'denegada',
          $or: [
            { 'resolucion.descripcion': { $exists: false } },
            { 'resolucion.descripcion': '' },
          ],
        },
      },
      {
        $group: {
          _id: '$responsableId',
          total: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]);

    // Obtener nombres de los creadores
    const ids = grupos.map(g => g._id).filter(Boolean);
    let usuarios = [];
    if (ids.length > 0) {
      usuarios = await User.find({ _id: { $in: ids } }, 'nombre email').lean();
    }
    const usuarioMap = {};
    usuarios.forEach(u => { usuarioMap[String(u._id)] = u; });

    const data = grupos.map(g => ({
      creadorId: g._id ? String(g._id) : null,
      creadorNombre: g._id && usuarioMap[String(g._id)]
        ? usuarioMap[String(g._id)].nombre
        : (g._id ? 'Desconocido' : 'Sin creador'),
      total: g.total,
    }));

    const totalGeneral = data.reduce((acc, d) => acc + d.total, 0);

    res.json({ success: true, data, totalGeneral });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

console.log('✅ Controlador de transferencias cargado correctamente');