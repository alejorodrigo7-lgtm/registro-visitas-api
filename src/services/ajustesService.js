// ra2p-nuevo/src/services/ajustesService.js
import api from './api';

export const ajustesService = {
  // Listar ajustes con filtros opcionales
  listar: (params = {}) => {
    const { estado, q } = params;
    let url = '/ajustes';
    const qs = [];
    if (estado) qs.push(`estado=${encodeURIComponent(estado)}`);
    if (q) qs.push(`q=${encodeURIComponent(q)}`);
    if (qs.length) url += '?' + qs.join('&');
    return api.get(url);
  },

  // Obtener uno
  getById: (id) => api.get(`/ajustes/${id}`),

  // Crear (SUBIDO) — requiere adminAsignadoId
  crear: (data) => api.post('/ajustes', data),

  // Aprobar (Admin/Jefe) — nota obligatoria
  aprobar: (id, nota) => api.patch(`/ajustes/${id}/aprobar`, { nota }),

  // Denegar (Admin/Jefe) — nota obligatoria
  denegar: (id, nota) => api.patch(`/ajustes/${id}/denegar`, { nota }),

  // Admins/Jefes disponibles para asignar
  adminsDisponibles: () => api.get('/ajustes/admins-disponibles'),

  // Autocompletar cliente por identificador
  buscarCliente: (identificador) => api.get(`/ajustes/cliente/${encodeURIComponent(identificador)}`),
};
