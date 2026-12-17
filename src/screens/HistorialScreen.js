import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, FlatList, TouchableOpacity,
  ActivityIndicator, StyleSheet, ScrollView, Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';

const CATEGORIAS = [
  { key: 'servicios', titulo: 'Servicios', icono: 'construct', color: '#4A90D9' },
  { key: 'ajustes', titulo: 'Ajustes', icono: 'cash', color: '#6C5CE7' },
  { key: 'visitas', titulo: 'Visitas', icono: 'home', color: '#00B894' },
  { key: 'desconexiones', titulo: 'Desconexiones', icono: 'warning', color: '#E17055' },
  { key: 'reconexiones', titulo: 'Reconexiones', icono: 'checkmark-circle', color: '#00B894' },
  { key: 'recibos', titulo: 'Recibos', icono: 'receipt', color: '#FDCB6E' },
  { key: 'transferencias', titulo: 'Transferencias', icono: 'card', color: '#A29BFE' },
];

// Secciones del modal de detalle por categoria
// Cada seccion: { titulo, campos: [{ key, label, tipo }] }
const DETALLE = {
  servicios: [
    {
      titulo: 'Informacion principal',
      campos: [
        { key: 'cliente', label: 'Cliente' },
        { key: 'codigoIdentificador', label: 'Codigo identificador' },
        { key: 'nombreServicio', label: 'Tipo de servicio' },
        { key: 'estado', label: 'Estado' },
        { key: 'prioridad', label: 'Prioridad' },
        { key: 'slaHoras', label: 'SLA (horas)' },
        { key: 'fechaLimite', label: 'Fecha limite', tipo: 'fecha' },
        { key: 'barrio', label: 'Barrio' },
        { key: 'direccion', label: 'Direccion' },
        { key: 'telefono', label: 'Telefono' },
      ],
    },
    {
      titulo: 'Auditoria',
      campos: [
        { key: 'responsable', label: 'Creado por (responsable)' },
        { key: 'createdAt', label: 'Fecha de creacion', tipo: 'fecha' },
        { key: 'tecnico.nombre', label: 'Tecnico asignado' },
        { key: 'jefe.nombre', label: 'Jefe' },
        { key: 'origen', label: 'Origen' },
        { key: 'revisadoPorGestion', label: 'Revisado por gestion', tipo: 'bool' },
        { key: 'fechaGestion', label: 'Fecha de gestion', tipo: 'fecha' },
        { key: 'tipoGestion', label: 'Tipo de gestion' },
        { key: 'segundaObservacion', label: 'Segunda observacion' },
        { key: 'telefonoContacto', label: 'Telefono de contacto' },
        { key: 'tipoContacto', label: 'Tipo de contacto' },
        { key: 'updatedAt', label: 'Ultima actualizacion', tipo: 'fecha' },
      ],
    },
    {
      titulo: 'Ejecucion',
      campos: [
        { key: 'ejecucion.responsableEjecucion', label: 'Ejecutado por' },
        { key: 'ejecucion.fechaEjecucion', label: 'Fecha de ejecucion', tipo: 'fecha' },
        { key: 'ejecucion.observaciones', label: 'Observaciones de ejecucion' },
        { key: 'ejecucion.macEquipo', label: 'MAC equipo' },
        { key: 'ejecucion.macRepetidor', label: 'MAC repetidor' },
        { key: 'ejecucion.snReceptor', label: 'SN receptor' },
        { key: 'ejecucion.materiales', label: 'Materiales usados', tipo: 'materiales' },
      ],
    },
    {
      titulo: 'Retroalimentacion',
      campos: [
        { key: 'retroalimentacion.responsable', label: 'Responsable' },
        { key: 'retroalimentacion.fecha', label: 'Fecha', tipo: 'fecha' },
        { key: 'retroalimentacion.observaciones', label: 'Observaciones' },
      ],
    },
    {
      titulo: 'Metadatos',
      campos: [
        { key: '_id', label: 'ID del registro' },
        { key: 'activo', label: 'Activo', tipo: 'bool' },
      ],
    },
  ],
  ajustes: [
    {
      titulo: 'Informacion principal',
      campos: [
        { key: 'cliente.nombre', label: 'Cliente' },
        { key: 'cliente.numeroDocumento', label: 'Documento' },
        { key: 'cliente.barrio', label: 'Barrio' },
        { key: 'cliente.direccion', label: 'Direccion' },
        { key: 'cliente.telefono', label: 'Telefono' },
        { key: 'valorAjuste', label: 'Valor del ajuste', tipo: 'monto' },
        { key: 'motivoAjuste', label: 'Motivo' },
        { key: 'estado', label: 'Estado' },
        { key: 'notaAprobacion', label: 'Nota de aprobacion' },
        { key: 'notaDenegacion', label: 'Nota de denegacion' },
      ],
    },
    {
      titulo: 'Auditoria',
      campos: [
        { key: 'creadoPor.nombre', label: 'Creado por' },
        { key: 'creadoPor.rol', label: 'Rol del creador' },
        { key: 'createdAt', label: 'Fecha de creacion', tipo: 'fecha' },
        { key: 'adminAsignado.nombre', label: 'Admin asignado' },
        { key: 'adminAsignado.rol', label: 'Rol del admin' },
        { key: 'revisadoPor.nombre', label: 'Revisado por' },
        { key: 'revisadoPor.rol', label: 'Rol del revisor' },
        { key: 'revisadoPor.fecha', label: 'Fecha de revision', tipo: 'fecha' },
        { key: 'updatedAt', label: 'Ultima actualizacion', tipo: 'fecha' },
      ],
    },
    {
      titulo: 'Metadatos',
      campos: [{ key: '_id', label: 'ID del registro' }],
    },
  ],
  visitas: [
    {
      titulo: 'Informacion principal',
      campos: [
        { key: 'cliente', label: 'Cliente' },
        { key: 'identificador', label: 'Identificador' },
        { key: 'codigoCliente', label: 'Codigo del cliente' },
        { key: 'tipo', label: 'Tipo de visita' },
        { key: 'estado', label: 'Estado' },
        { key: 'monto', label: 'Monto', tipo: 'monto' },
        { key: 'barrio', label: 'Barrio' },
        { key: 'direccion', label: 'Direccion' },
        { key: 'telefono', label: 'Telefono' },
        { key: 'observaciones', label: 'Observaciones' },
      ],
    },
    {
      titulo: 'Auditoria',
      campos: [
        { key: 'tecnicoNombre', label: 'Tecnico' },
        { key: 'fecha', label: 'Fecha de visita', tipo: 'fecha' },
        { key: 'createdAt', label: 'Fecha de creacion', tipo: 'fecha' },
        { key: 'updatedAt', label: 'Ultima actualizacion', tipo: 'fecha' },
        { key: 'ubicacion.latitude', label: 'Latitud' },
        { key: 'ubicacion.longitude', label: 'Longitud' },
        { key: 'ubicacion.address', label: 'Direccion registrada' },
        { key: 'ubicacion.registradaEn', label: 'Ubicacion registrada en', tipo: 'fecha' },
      ],
    },
    {
      titulo: 'Metadatos',
      campos: [{ key: '_id', label: 'ID del registro' }],
    },
  ],
  desconexiones: [
    {
      titulo: 'Informacion principal',
      campos: [
        { key: 'tipo', label: 'Tipo' },
        { key: 'cliente', label: 'Cliente' },
        { key: 'codigoCliente', label: 'Codigo del cliente' },
        { key: 'fecha', label: 'Fecha', tipo: 'fecha' },
        { key: 'estado', label: 'Estado' },
        { key: 'observaciones', label: 'Observaciones' },
      ],
    },
    {
      titulo: 'Auditoria',
      campos: [
        { key: 'creadoPorNombre', label: 'Creado por' },
        { key: 'createdAt', label: 'Fecha de creacion', tipo: 'fecha' },
        { key: 'realizadoPorNombre', label: 'Realizado por' },
        { key: 'fechaRealizado', label: 'Fecha de realizacion', tipo: 'fecha' },
        { key: 'anuladoPorNombre', label: 'Anulado por' },
        { key: 'fechaAnulado', label: 'Fecha de anulacion', tipo: 'fecha' },
        { key: 'updatedAt', label: 'Ultima actualizacion', tipo: 'fecha' },
      ],
    },
    {
      titulo: 'Metadatos',
      campos: [{ key: '_id', label: 'ID del registro' }],
    },
  ],
  reconexiones: [
    {
      titulo: 'Informacion principal',
      campos: [
        { key: 'tipo', label: 'Tipo' },
        { key: 'cliente', label: 'Cliente' },
        { key: 'codigoCliente', label: 'Codigo del cliente' },
        { key: 'fecha', label: 'Fecha', tipo: 'fecha' },
        { key: 'estado', label: 'Estado' },
        { key: 'observaciones', label: 'Observaciones' },
      ],
    },
    {
      titulo: 'Auditoria',
      campos: [
        { key: 'creadoPorNombre', label: 'Creado por' },
        { key: 'createdAt', label: 'Fecha de creacion', tipo: 'fecha' },
        { key: 'realizadoPorNombre', label: 'Realizado por' },
        { key: 'fechaRealizado', label: 'Fecha de realizacion', tipo: 'fecha' },
        { key: 'anuladoPorNombre', label: 'Anulado por' },
        { key: 'fechaAnulado', label: 'Fecha de anulacion', tipo: 'fecha' },
        { key: 'updatedAt', label: 'Ultima actualizacion', tipo: 'fecha' },
      ],
    },
    {
      titulo: 'Metadatos',
      campos: [{ key: '_id', label: 'ID del registro' }],
    },
  ],
  transferencias: [
    {
      titulo: 'Informacion principal',
      campos: [
        { key: 'nombreUsuario', label: 'Cliente' },
        { key: 'codigoIdentificador', label: 'Codigo identificador' },
        { key: 'numeroDocumento', label: 'Numero de documento' },
        { key: 'valor', label: 'Valor', tipo: 'monto' },
        { key: 'fechaTransferencia', label: 'Fecha de transferencia', tipo: 'fecha' },
        { key: 'zonaSector', label: 'Zona / sector' },
        { key: 'barrio', label: 'Barrio' },
        { key: 'bancoCuenta', label: 'Banco / cuenta' },
        { key: 'soporte', label: 'Soporte' },
        { key: 'estado', label: 'Estado' },
      ],
    },
    {
      titulo: 'Auditoria',
      campos: [
        { key: 'responsable', label: 'Subido por (responsable)' },
        { key: 'createdAt', label: 'Fecha de creacion', tipo: 'fecha' },
        { key: 'confirmadoPor', label: 'Confirmado por (ID)' },
        { key: 'fechaConfirmacion', label: 'Fecha de confirmacion', tipo: 'fecha' },
        { key: 'denegadoPor', label: 'Denegado por (ID)' },
        { key: 'fechaDenegacion', label: 'Fecha de denegacion', tipo: 'fecha' },
        { key: 'notaDenegacion', label: 'Nota de denegacion' },
        { key: 'updatedAt', label: 'Ultima actualizacion', tipo: 'fecha' },
      ],
    },
    {
      titulo: 'Metadatos',
      campos: [
        { key: '_id', label: 'ID del registro' },
        { key: 'imagenComprobante', label: 'Comprobante (URL)', tipo: 'imagen' },
      ],
    },
  ],
  recibos: [
    {
      titulo: 'Informacion principal',
      campos: [
        { key: '_tipoRecibo', label: 'Tipo de recibo' },
        { key: 'numeroRC', label: 'Numero de recibo' },
        { key: 'clienteNombre', label: 'Cliente' },
        { key: 'clienteCedula', label: 'Cedula del cliente' },
        { key: 'clienteDireccion', label: 'Direccion' },
        { key: 'fecha', label: 'Fecha', tipo: 'fecha' },
        { key: 'subtotal', label: 'Subtotal', tipo: 'monto' },
        { key: 'total', label: 'Total', tipo: 'monto' },
        { key: 'formaPago', label: 'Forma de pago' },
        { key: 'estado', label: 'Estado' },
        { key: 'observaciones', label: 'Observaciones' },
      ],
    },
    {
      titulo: 'Auditoria',
      campos: [
        { key: 'digitadorNombre', label: 'Digitador' },
        { key: 'digitadorRol', label: 'Rol del digitador' },
        { key: 'createdAt', label: 'Fecha de creacion', tipo: 'fecha' },
        { key: 'solicitadoPor.nombre', label: 'Solicitado por' },
        { key: 'fechaSolicitud', label: 'Fecha de solicitud', tipo: 'fecha' },
        { key: 'aprobadoPor.nombre', label: 'Aprobado por' },
        { key: 'aprobadoPor.fecha', label: 'Fecha de aprobacion', tipo: 'fecha' },
        { key: 'denegadoPor.nombre', label: 'Denegado por' },
        { key: 'denegadoPor.fecha', label: 'Fecha de denegacion', tipo: 'fecha' },
        { key: 'motivoDenegacion', label: 'Motivo de denegacion' },
      ],
    },
    {
      titulo: 'Metadatos',
      campos: [{ key: '_id', label: 'ID del registro' }],
    },
  ],
};

export default function HistorialScreen() {
  const [query, setQuery] = useState('');
  const [clientes, setClientes] = useState([]);
  const [cliente, setCliente] = useState(null);
  const [catActiva, setCatActiva] = useState('servicios');
  const [registros, setRegistros] = useState([]);
  const [resumen, setResumen] = useState({});
  const [loading, setLoading] = useState(false);
  const [detalleVisible, setDetalleVisible] = useState(false);
  const [registroSeleccionado, setRegistroSeleccionado] = useState(null);

  useEffect(() => {
    if (query.length < 2) { setClientes([]); return; }
    const t = setTimeout(async () => {
      try {
        const r = await api.get(`/historial/clientes?q=${encodeURIComponent(query)}`);
        setClientes(r.data.data || []);
      } catch (e) { console.error(e); }
    }, 400);
    return () => clearTimeout(t);
  }, [query]);

  const seleccionarCliente = async (c) => {
    setCliente(c);
    setResumen(c.conteos || {});
    setCatActiva('servicios');
    await cargarCategoria(c.identificador, 'servicios');
  };

  const cargarCategoria = async (identificador, categoria) => {
    setLoading(true);
    try {
      const r = await api.get(`/historial/${identificador}?categoria=${categoria}&limit=100`);
      setRegistros(r.data.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const cambiarCategoria = (cat) => {
    setCatActiva(cat);
    cargarCategoria(cliente.identificador, cat);
  };

  const abrirDetalle = (registro) => {
    setRegistroSeleccionado(registro);
    setDetalleVisible(true);
  };

  const getValor = (obj, path) => {
    if (!obj) return undefined;
    return path.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj);
  };

  const formatearValor = (valor, tipo) => {
    if (valor === undefined || valor === null || valor === '') return '-';
    if (tipo === 'fecha') {
      const d = new Date(valor);
      if (isNaN(d.getTime())) return String(valor);
      return d.toLocaleString('es-CO', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      });
    }
    if (tipo === 'monto') return '$' + Number(valor).toLocaleString('es-CO');
    if (tipo === 'bool') return valor ? 'Si' : 'No';
    if (tipo === 'materiales') {
      if (!Array.isArray(valor) || valor.length === 0) return 'Sin materiales registrados';
      return valor.map((m) => `${m.nombre || 'Material'} x${m.cantidad || 1}`).join(', ');
    }
    if (tipo === 'imagen') {
      if (typeof valor === 'string' && valor.length > 0) return 'Comprobante adjunto (URL)';
      return 'Sin comprobante';
    }
    if (typeof valor === 'object') return JSON.stringify(valor);
    return String(valor);
  };

  if (!cliente) {
    return (
      <View style={styles.container}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color="#636E72" />
          <TextInput
            style={styles.input}
            placeholder="Buscar cliente por nombre, ID o telefono..."
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
          />
        </View>
        <FlatList
          data={clientes}
          keyExtractor={(c) => c._id}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.clienteItem} onPress={() => seleccionarCliente(item)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.clienteNombre}>{item.nombre}</Text>
                <Text style={styles.clienteInfo}>ID: {item.identificador} · {item.telefono || 'Sin tel'}</Text>
              </View>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.totalRegistros}</Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={query.length >= 2 ? <Text style={styles.empty}>Sin resultados</Text> : null}
          contentContainerStyle={{ padding: 16 }}
        />
      </View>
    );
  }

  const secciones = DETALLE[catActiva] || [];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { setCliente(null); setRegistros([]); }}>
          <Ionicons name="arrow-back" size={24} color="#2D3436" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>{cliente.nombre}</Text>
          <Text style={styles.headerSub}>ID: {cliente.identificador}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll}>
        {CATEGORIAS.map((cat) => (
          <TouchableOpacity
            key={cat.key}
            style={[styles.tab, catActiva === cat.key && { backgroundColor: cat.color }]}
            onPress={() => cambiarCategoria(cat.key)}
          >
            <Ionicons name={cat.icono} size={16} color={catActiva === cat.key ? '#FFF' : cat.color} />
            <Text style={[styles.tabText, catActiva === cat.key && { color: '#FFF' }]}>
              {cat.titulo}{resumen[cat.key] ? ` (${resumen[cat.key]})` : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator size="large" color="#6C5CE7" style={{ marginTop: 50 }} />
      ) : (
        <FlatList
          data={registros}
          keyExtractor={(r) => r._id}
          renderItem={({ item }) => (
            <RegistroItem item={item} categoria={catActiva} onPress={() => abrirDetalle(item)} />
          )}
          ListEmptyComponent={<Text style={styles.empty}>Sin registros en esta categoria</Text>}
          contentContainerStyle={{ padding: 16 }}
        />
      )}

      <Modal
        visible={detalleVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setDetalleVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Detalle del registro</Text>
              <TouchableOpacity onPress={() => setDetalleVisible(false)}>
                <Ionicons name="close" size={24} color="#2D3436" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 550 }}>
              {secciones.map((seccion) => (
                <View key={seccion.titulo} style={styles.seccion}>
                  <Text style={styles.seccionTitulo}>{seccion.titulo}</Text>
                  {seccion.campos.map((campo) => {
                    const valor = getValor(registroSeleccionado, campo.key);
                    const texto = formatearValor(valor, campo.tipo);
                    return (
                      <View key={campo.key} style={styles.detalleRow}>
                        <Text style={styles.detalleLabel}>{campo.label}</Text>
                        <Text style={styles.detalleValor}>{texto}</Text>
                      </View>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function RegistroItem({ item, categoria, onPress }) {
  const fecha = item.fecha || item.fechaTransferencia || item.createdAt;
  const fechaStr = fecha ? new Date(fecha).toLocaleString('es-CO', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }) : 'Sin fecha';

  let titulo = '';
  let detalle = '';

  if (categoria === 'servicios') {
    titulo = item.nombreServicio || 'Servicio';
    detalle = `Estado: ${item.estado || '-'} · Prioridad: ${item.prioridad || '-'}`;
  } else if (categoria === 'ajustes') {
    titulo = `Ajuste $${item.valorAjuste || 0}`;
    detalle = `Motivo: ${item.motivoAjuste || '-'} · Estado: ${item.estado || '-'}`;
  } else if (categoria === 'visitas') {
    titulo = item.tipo || 'Visita';
    detalle = `Tecnico: ${item.tecnicoNombre || '-'} · Estado: ${item.estado || '-'}`;
  } else if (categoria === 'desconexiones' || categoria === 'reconexiones') {
    titulo = item.tipo || categoria;
    detalle = `Estado: ${item.estado || '-'} · ${item.observaciones || ''}`;
  } else if (categoria === 'transferencias') {
    titulo = `Transferencia $${item.valor || 0}`;
    detalle = `${item.nombreUsuario || ''} · ${item.zonaSector || ''} · Estado: ${item.estado || '-'}`;
  } else if (categoria === 'recibos') {
    titulo = item._tipoRecibo === 'IMPRESION' ? 'Recibo impreso' : 'Solicitud de recibo';
    detalle = `Estado: ${item.estado || '-'}`;
  }

  return (
    <TouchableOpacity style={styles.registro} onPress={onPress} activeOpacity={0.7}>
      <View style={{ flex: 1 }}>
        <Text style={styles.registroTitulo}>{titulo}</Text>
        <Text style={styles.registroDetalle}>{detalle}</Text>
        <Text style={styles.registroFecha}>{fechaStr}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#B2BEC3" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  searchBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', margin: 16, paddingHorizontal: 12,
    borderRadius: 10, elevation: 2,
  },
  input: { flex: 1, paddingVertical: 10, marginLeft: 8, fontSize: 15 },
  clienteItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', padding: 14, borderRadius: 10,
    marginBottom: 8, elevation: 1,
  },
  clienteNombre: { fontSize: 16, fontWeight: 'bold', color: '#2D3436' },
  clienteInfo: { fontSize: 12, color: '#636E72', marginTop: 2 },
  badge: { backgroundColor: '#6C5CE7', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 16, elevation: 2 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#2D3436' },
  headerSub: { fontSize: 12, color: '#636E72' },
  tabsScroll: { paddingVertical: 10, paddingHorizontal: 12 },
  tab: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, marginRight: 8, elevation: 1,
  },
  tabText: { fontSize: 13, fontWeight: 'bold', marginLeft: 6, color: '#2D3436' },
  registro: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFF', padding: 14, borderRadius: 10,
    marginBottom: 8, elevation: 1,
  },
  registroTitulo: { fontSize: 15, fontWeight: 'bold', color: '#2D3436' },
  registroDetalle: { fontSize: 13, color: '#636E72', marginTop: 4 },
  registroFecha: { fontSize: 11, color: '#B2BEC3', marginTop: 6 },
  empty: { textAlign: 'center', color: '#B2BEC3', marginTop: 50, fontSize: 15 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFF', borderRadius: 16, padding: 20,
    width: '92%', maxWidth: 520,
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0F0', paddingBottom: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#2D3436' },
  seccion: { marginBottom: 16 },
  seccionTitulo: {
    fontSize: 13, fontWeight: 'bold', color: '#6C5CE7',
    marginBottom: 6, textTransform: 'uppercase',
  },
  detalleRow: {
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F5F6FA',
  },
  detalleLabel: { fontSize: 12, color: '#636E72', marginBottom: 2 },
  detalleValor: { fontSize: 15, color: '#2D3436', fontWeight: '500' },
});
