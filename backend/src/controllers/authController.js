const User = require('../models/User');
const jwt = require('jsonwebtoken');
const logger = require('../config/logger');

// ============================================
// ðŸ“‹ REGISTRAR USUARIO (SOLO ADMIN) - TEXTO PLANO
// ============================================
exports.register = async (req, res) => {
  try {
    const { nombre, email, password, rol, telefono, especialidad } = req.body;

    logger.info('Intento de creaciÃ³n de usuario', { 
      email, 
      rol, 
      admin: req.user?.email 
    });

    const userExists = await User.findOne({ email });
    if (userExists) {
      logger.warn('CreaciÃ³n fallida - email ya existe', { email });
      return res.status(400).json({
        success: false,
        message: 'El usuario ya existe'
      });
    }

    // âœ… TODAS LAS CONTRASEÃ‘AS EN TEXTO PLANO
    console.log(`âœ… Guardando contraseÃ±a en texto plano para ${email}`);

    const user = await User.create({
      nombre,
      email,
      password: password, // TEXTO PLANO
      rol: rol || 'Tecnico',
      telefono: telefono || '',
      especialidad: especialidad || '',
      activo: true,
    });

    console.log(`âœ… Usuario creado: ${email} (${user._id})`);

    logger.audit('USUARIO_CREADO', req.user, {
      usuarioCreado: email,
      rolCreado: rol || 'Tecnico',
      admin: req.user?.email
    });

    res.status(201).json({
      success: true,
      message: 'Usuario creado correctamente',
      data: {
        id: user._id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol,
      },
    });
  } catch (error) {
    logger.errorWithContext('Error en register', error, {
      email: req.body.email
    });
    console.error('âŒ Error en register:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// ðŸ“‹ LOGIN - SOLO TEXTO PLANO (SIN HASH)
// ============================================
exports.login = async (req, res) => {
  try {
    const { email, password, rol } = req.body;

    logger.info('Intento de login', { email, rol, ip: req.ip });

    const user = await User.findOne({ email });
    if (!user) {
      logger.warn('Login fallido - usuario no encontrado', { email });
      return res.status(401).json({
        success: false,
        message: 'Credenciales invÃ¡lidas'
      });
    }

    if (rol && user.rol !== rol) {
      logger.warn('Login fallido - rol incorrecto', { 
        email, 
        rolEsperado: rol, 
        rolReal: user.rol 
      });
      return res.status(401).json({
        success: false,
        message: 'Rol incorrecto'
      });
    }

    if (user.activo === false) {
      logger.warn('Login fallido - usuario inactivo', { 
        email, 
        userId: user._id 
      });
      return res.status(401).json({
        success: false,
        message: 'Usuario desactivado'
      });
    }

    // âœ… COMPARACIÃ“N EN TEXTO PLANO (SIN bcrypt)
    if (user.password !== password) {
      logger.warn('Login fallido - contraseÃ±a incorrecta', { 
        email, 
        userId: user._id 
      });
      return res.status(401).json({
        success: false,
        message: 'Credenciales invÃ¡lidas'
      });
    }

    console.log(`âœ… [Auth] Login exitoso: ${email} (${user.rol})`);

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );

    logger.audit('LOGIN_EXITOSO', user, {
      ip: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol,
        telefono: user.telefono || '',
        especialidad: user.especialidad || '',
        activo: user.activo,
        expoPushToken: user.expoPushToken || null,
      },
    });
  } catch (error) {
    logger.errorWithContext('Error en login', error, {
      email: req.body.email
    });
    console.error('âŒ Error en login:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// ðŸ“‹ OBTENER TODOS LOS USUARIOS
// ============================================
exports.getUsuarios = async (req, res) => {
  try {
    const usuarios = await User.find().select('-password');
    res.json({
      success: true,
      count: usuarios.length,
      data: usuarios,
    });
  } catch (error) {
    logger.errorWithContext('Error en getUsuarios', error);
    console.error('âŒ Error en getUsuarios:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// ðŸ“‹ OBTENER UN USUARIO
// ============================================
exports.getUsuario = async (req, res) => {
  try {
    const usuario = await User.findById(req.params.id).select('-password');
    if (!usuario) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }
    res.json({
      success: true,
      data: usuario,
    });
  } catch (error) {
    logger.errorWithContext('Error en getUsuario', error, {
      usuarioId: req.params.id
    });
    console.error('âŒ Error en getUsuario:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// ðŸ“‹ ACTUALIZAR USUARIO (SOLO ADMIN)
// ============================================
exports.updateUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, telefono, especialidad, rol, activo } = req.body;

    const usuario = await User.findById(id);
    if (!usuario) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'No puedes modificarte a ti mismo'
      });
    }

    if (nombre) usuario.nombre = nombre;
    if (telefono !== undefined) usuario.telefono = telefono;
    if (especialidad !== undefined) usuario.especialidad = especialidad;
    if (rol) usuario.rol = rol;
    if (activo !== undefined) usuario.activo = activo;

    await usuario.save();

    logger.audit('USUARIO_ACTUALIZADO', req.user, {
      usuarioActualizado: usuario.email,
      cambios: { nombre, telefono, especialidad, rol, activo }
    });

    res.json({
      success: true,
      message: 'Usuario actualizado correctamente',
      data: usuario,
    });
  } catch (error) {
    logger.errorWithContext('Error en updateUsuario', error, {
      usuarioId: req.params.id
    });
    console.error('âŒ Error en updateUsuario:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// ðŸ“‹ ELIMINAR USUARIO (SOLO ADMIN)
// ============================================
exports.deleteUsuario = async (req, res) => {
  try {
    const { id } = req.params;

    const usuario = await User.findById(id);
    if (!usuario) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'No puedes eliminarte a ti mismo'
      });
    }

    await usuario.deleteOne();

    logger.audit('USUARIO_ELIMINADO', req.user, {
      usuarioEliminado: usuario.email,
      rolEliminado: usuario.rol
    });

    res.json({
      success: true,
      message: 'Usuario eliminado correctamente',
    });
  } catch (error) {
    logger.errorWithContext('Error en deleteUsuario', error, {
      usuarioId: req.params.id
    });
    console.error('âŒ Error en deleteUsuario:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// ðŸ“‹ ACTIVAR/DESACTIVAR USUARIO (SOLO ADMIN)
// ============================================
exports.toggleUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    const usuario = await User.findById(id);
    if (!usuario) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'No puedes desactivarte a ti mismo'
      });
    }

    usuario.activo = activo;
    await usuario.save();

    logger.audit(`USUARIO_${activo ? 'ACTIVADO' : 'DESACTIVADO'}`, req.user, {
      usuario: usuario.email,
      estado: activo ? 'Activo' : 'Inactivo'
    });

    res.json({
      success: true,
      message: `Usuario ${activo ? 'activado' : 'desactivado'} correctamente`,
      data: usuario,
    });
  } catch (error) {
    logger.errorWithContext('Error en toggleUsuario', error, {
      usuarioId: req.params.id
    });
    console.error('âŒ Error en toggleUsuario:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// ðŸ“‹ CAMBIAR CONTRASEÃ‘A - TEXTO PLANO
// ============================================
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    console.log(`ðŸ”‘ Cambiando contraseÃ±a para usuario: ${userId}`);

    const usuario = await User.findById(userId);
    if (!usuario) {
      console.log('âŒ Usuario no encontrado:', userId);
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    // Verificar contraseÃ±a actual (si no es Admin)
    if (req.user.rol !== 'Admin') {
      // âœ… COMPARAR EN TEXTO PLANO
      if (usuario.password !== currentPassword) {
        console.log('âŒ ContraseÃ±a actual incorrecta');
        return res.status(401).json({
          success: false,
          message: 'ContraseÃ±a actual incorrecta'
        });
      }
    }

    // âœ… GUARDAR EN TEXTO PLANO
    usuario.password = newPassword;
    await usuario.save();

    console.log(`âœ… ContraseÃ±a cambiada a texto plano para: ${usuario.email}`);

    logger.audit('CONTRASEÃ‘A_CAMBIADA', req.user, {
      usuario: usuario.email,
      cambiadoPor: req.user.email
    });

    res.json({
      success: true,
      message: 'ContraseÃ±a actualizada correctamente'
    });

  } catch (error) {
    console.error('âŒ Error en changePassword:', error);
    logger.errorWithContext('Error en changePassword', error, {
      usuarioId: req.user?.id
    });
    res.status(500).json({
      success: false,
      message: 'Error al cambiar la contraseÃ±a'
    });
  }
};

// ============================================
// ðŸ“‹ RESTABLECER CONTRASEÃ‘A (PÃšBLICO - resetea a 123456)
// ============================================
exports.resetPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'El email es obligatorio'
      });
    }

    console.log('ðŸ”‘ Restableciendo contraseÃ±a para:', email);

    const user = await User.findOne({ email });
    if (!user) {
      console.log('âŒ Usuario no encontrado:', email);
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    // âœ… GUARDAR EN TEXTO PLANO
    user.password = '123456';
    await user.save();

    console.log('âœ… ContraseÃ±a restablecida a 123456 (texto plano)');

    logger.audit('CONTRASEÃ‘A_RESTABLECIDA', user, {
      usuario: user.email,
      metodo: 'reset-password'
    });

    res.json({
      success: true,
      message: 'ContraseÃ±a restablecida a 123456'
    });

  } catch (error) {
    console.error('âŒ Error en resetPassword:', error);
    logger.errorWithContext('Error en resetPassword', error, {
      email: req.body.email
    });
    res.status(500).json({
      success: false,
      message: 'Error al restablecer la contraseÃ±a'
    });
  }
};

// ============================================
// ðŸ“‹ REGISTRAR TOKEN PUSH
// ============================================
exports.registrarPushToken = async (req, res) => {
  try {
    const { userId, token } = req.body;

    if (!userId || !token) {
      return res.status(400).json({
        success: false,
        message: 'UserId y token son requeridos'
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    user.pushToken = token;
    await user.save();

    logger.info(`Token push registrado para ${user.email}`, {
      usuario: user.email,
      userId: user._id
    });
    console.log(`âœ… Token push registrado para ${user.email}`);

    res.json({
      success: true,
      message: 'Token push registrado correctamente',
    });
  } catch (error) {
    logger.errorWithContext('Error registrando token push', error, {
      userId: req.body.userId
    });
    console.error('âŒ Error registrando token push:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// ðŸ“‹ OBTENER JEFES (PÃšBLICO PARA SOLICITUDES)
// ============================================
exports.getJefes = async (req, res) => {
  try {
    const jefes = await User.find({
      rol: { $in: ['Admin', 'Jefe'] }
    }).select('nombre email rol');
    
    res.json({
      success: true,
      data: jefes,
    });
  } catch (error) {
    logger.errorWithContext('Error en getJefes', error);
    console.error('âŒ Error en getJefes:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};