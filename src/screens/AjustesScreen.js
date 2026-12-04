// ra2p-nuevo/src/screens/AjustesScreen.js
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView,
  RefreshControl, ActivityIndicator, Alert, Modal, TextInput, FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { ajustesService } from '../services/ajustesService';
import api from '../services/api';

const AjustesScreen = ({ navigation }) => {
  const { user } = useAuth();
  const esAdminOJefe = ['Admin', 'Jefe'].includes(user?.rol);

  const [tab, setTab] = useState('subir'); // subir | subidos | denegados | revision | aprobar
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [ajustes, setAjustes] = useState([]);

  // Form subir
  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [cliente, setCliente] = useState(null);
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [resultadosBusqueda, setResultadosBusqueda] = useState([]);
  const [buscandoResultados, setBuscandoResultados] = useState(false);
  const [timerBusqueda, setTimerBusqueda] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [adminAsignadoId, setAdminAsignadoId] = useState(null);
  const [mostrarAdminModal, setMostrarAdminModal] = useState(false);
  const [valorAjuste, setValorAjuste] = useState('');
  const [motivoAjuste, setMotivoAjuste] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Revision
  const [busquedaRev, setBusquedaRev] = useState('');
  const [filtroEstadoRev, setFiltroEstadoRev] = useState('');
  const [ajustesRev, setAjustesRev] = useState([]);
  const [buscandoRev, setBuscandoRev] = useState(false);

  // Modal nota (aprobar/denegar)
  const [modalNota, setModalNota] = useState({ visible: false, tipo: null, ajuste: null, nota: '' });
  const [procesandoNota, setProcesandoNota] = useState(false);

  const tabs = [
    { key: 'subir', label: 'Subir', visible: true },
    { key: 'subidos', label: 'Subidos', visible: true },
    { key: 'denegados', label: 'Denegados', visible: true },
    { key: 'revision', label: 'Revision', visible: true },
    { key: 'aprobar', label: 'Aprobar', visible: esAdminOJefe },
  ].filter(t => t.visible);

  // ============================
  // Cargar datos segun tab
  // ============================
  const cargarLista = useCallback(async (estado) => {
    try {
      setLoading(true);
      const res = await ajustesService.listar(estado ? { estado } : {});
      setAjustes(res.data.data || []);
    } catch (e) {
      console.error('Error cargando ajustes:', e);
      Alert.alert('Error', e.response?.data?.message || 'No se pudieron cargar los ajustes');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (tab === 'subidos') cargarLista('SUBIDO');
      if (tab === 'denegados') cargarLista('DENEGADO');
      if (tab === 'aprobar') cargarLista('SUBIDO');
    }, [tab, cargarLista])
  );

  useEffect(() => {
    if (tab === 'subir') cargarAdmins();
  }, [tab]);

  const cargarAdmins = async () => {
    try {
      const res = await ajustesService.adminsDisponibles();
      setAdmins(res.data.data || []);
    } catch (e) {
      console.error('Error admins:', e);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (tab === 'subidos') cargarLista('SUBIDO');
    else if (tab === 'denegados') cargarLista('DENEGADO');
    else if (tab === 'aprobar') cargarLista('SUBIDO');
    else if (tab === 'revision') buscarRevision();
    setRefreshing(false);
  };

  // ============================
  // SUBIR AJUSTE
  // ============================
  const buscarClientes = async () => {
    const texto = busquedaCliente;
    setCliente(null);
    setResultadosBusqueda([]);
    if (!texto.trim() || texto.trim().length < 2) {
      Alert.alert('Escribe al menos 2 caracteres');
      return;
    }
    try {
      setBuscandoResultados(true);
      const url = '/clientes/buscar?termino=' + encodeURIComponent(texto.trim());
      const res = await api.get(url);
      setResultadosBusqueda(res.data.data || []);
      if ((res.data.data || []).length === 0) {
        Alert.alert('Sin resultados', 'No se encontraron clientes con ese criterio');
      }
    } catch (e) {
      console.error('Error busqueda clientes:', e);
      Alert.alert('Error', e.response?.data?.message || e.message || 'Error en busqueda');
    } finally {
      setBuscandoResultados(false);
    }
  };

  const seleccionarCliente = async (c) => {
    try {
      const res = await ajustesService.buscarCliente(c.codigo);
      setCliente(res.data.data);
    } catch (e) {
      setCliente({
        numeroDocumento: c.codigo,
        nombre: c.nombre,
        barrio: '',
        direccion: c.direccion || '',
        telefono: c.telefono || '',
      });
    }
    setResultadosBusqueda([]);
    setBusquedaCliente(c.nombre);
  };

  const guardarAjuste = async () => {
    if (!cliente) return Alert.alert('Falta', 'Busca y selecciona un cliente');
    if (!adminAsignadoId) return Alert.alert('Falta', 'Selecciona un Admin/Jefe');
    const valor = parseFloat(valorAjuste);
    if (!valor || valor <= 0) return Alert.alert('Falta', 'Valor debe ser positivo');
    if (!motivoAjuste.trim()) return Alert.alert('Falta', 'Motivo es obligatorio');

    try {
      setGuardando(true);
      await ajustesService.crear({
        cliente: {
          numeroDocumento: cliente.numeroDocumento,
          nombre: cliente.nombre,
          barrio: cliente.barrio,
          direccion: cliente.direccion,
          telefono: cliente.telefono,
        },
        valorAjuste: valor,
        motivoAjuste: motivoAjuste.trim(),
        adminAsignadoId,
      });
      Alert.alert('Listo', 'Ajuste subido. El admin asignado recibira notificacion.');
      setBusquedaCliente(''); setCliente(null); setAdminAsignadoId(null);
      setValorAjuste(''); setMotivoAjuste('');
      setTab('subidos');
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo guardar');
    } finally {
      setGuardando(false);
    }
  };

  // ============================
  // REVISION
  // ============================
  const buscarRevision = async () => {
    try {
      setBuscandoRev(true);
      const res = await ajustesService.listar({
        q: busquedaRev.trim() || undefined,
        estado: filtroEstadoRev || undefined,
      });
      setAjustesRev(res.data.data || []);
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'Error en busqueda');
    } finally {
      setBuscandoRev(false);
    }
  };

  // ============================
  // APROBAR / DENEGAR
  // ============================
  const abrirModalNota = (tipo, ajuste) => {
    setModalNota({ visible: true, tipo, ajuste, nota: '' });
  };

  const confirmarNota = async () => {
    if (!modalNota.nota.trim()) return Alert.alert('Falta', 'La nota es obligatoria');
    try {
      setProcesandoNota(true);
      if (modalNota.tipo === 'aprobar') {
        await ajustesService.aprobar(modalNota.ajuste._id, modalNota.nota.trim());
      } else {
        await ajustesService.denegar(modalNota.ajuste._id, modalNota.nota.trim());
      }
      setModalNota({ visible: false, tipo: null, ajuste: null, nota: '' });
      Alert.alert('Listo', `Ajuste ${modalNota.tipo === 'aprobar' ? 'aprobado' : 'denegado'}`);
      cargarLista('SUBIDO');
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo procesar');
    } finally {
      setProcesandoNota(false);
    }
  };

  // ============================
  // RENDER
  // ============================
  const renderCard = (item, conAcciones = false) => (
    <View key={item._id} style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardNombre}>{item.cliente.nombre}</Text>
        <View style={[styles.badge, badgeColor(item.estado)]}>
          <Text style={styles.badgeText}>{item.estado}</Text>
        </View>
      </View>
      <Text style={styles.cardDoc}>Doc: {item.cliente.numeroDocumento}</Text>
      {item.cliente.barrio ? <Text style={styles.cardDoc}>Barrio: {item.cliente.barrio}</Text> : null}
      <Text style={styles.cardValor}>Valor: ${Number(item.valorAjuste).toLocaleString('es-CO')}</Text>
      <Text style={styles.cardMotivo}>Motivo: {item.motivoAjuste}</Text>
      <Text style={styles.cardMeta}>
        Subido por: {item.creadoPor?.nombre || '-'} | Asignado a: {item.adminAsignado?.nombre || '-'}
      </Text>
      {item.estado === 'APROBADO' && (
        <Text style={styles.cardNota}>Aprobado - Nota: {item.notaAprobacion}</Text>
      )}
      {item.estado === 'DENEGADO' && (
        <Text style={styles.cardNota}>Denegado - Nota: {item.notaDenegacion}</Text>
      )}
      {item.revisadoPor?.nombre ? (
        <Text style={styles.cardMeta}>Revisado por: {item.revisadoPor.nombre}</Text>
      ) : null}

      {conAcciones && item.estado === 'SUBIDO' && (
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={[styles.btnAction, styles.btnAprobar]}
            onPress={() => abrirModalNota('aprobar', item)}
          >
            <Ionicons name="checkmark-circle" size={18} color="#fff" />
            <Text style={styles.btnActionText}>Aprobar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btnAction, styles.btnDenegar]}
            onPress={() => abrirModalNota('denegar', item)}
          >
            <Ionicons name="close-circle" size={18} color="#fff" />
            <Text style={styles.btnActionText}>Denegar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const badgeColor = (estado) => {
    if (estado === 'APROBADO') return { backgroundColor: '#22c55e' };
    if (estado === 'DENEGADO') return { backgroundColor: '#ef4444' };
    return { backgroundColor: '#f59e0b' };
  };

  const renderSubir = () => (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.sectionTitle}>Buscar cliente</Text>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="Buscar por nombre o documento"
          value={busquedaCliente}
          onChangeText={setBusquedaCliente}
          autoCapitalize="none"
        />
        <TouchableOpacity style={styles.btnBuscar} onPress={buscarClientes}>
          {buscandoResultados ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Ionicons name="search" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
      {buscandoResultados && <ActivityIndicator size="small" color="#3b82f6" style={{ marginTop: 6 }} />}
      {resultadosBusqueda.length > 0 && (
        <View style={styles.resultadosBox}>
          <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
            {resultadosBusqueda.map((c, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.resultadoItem}
                onPress={() => seleccionarCliente(c)}
              >
                <Text style={styles.resultadoNombre}>{c.nombre}</Text>
                <Text style={styles.resultadoInfo}>Doc: {c.codigo}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {cliente && (
        <View style={styles.clienteBox}>
          <Text style={styles.clienteNombre}>{cliente.nombre}</Text>
          <Text style={styles.clienteInfo}>Doc: {cliente.numeroDocumento}</Text>
          {cliente.barrio ? <Text style={styles.clienteInfo}>Barrio: {cliente.barrio}</Text> : null}
          {cliente.direccion ? <Text style={styles.clienteInfo}>Dir: {cliente.direccion}</Text> : null}
          {cliente.telefono ? <Text style={styles.clienteInfo}>Tel: {cliente.telefono}</Text> : null}
        </View>
      )}

      <Text style={styles.sectionTitle}>Asignar a Admin/Jefe *</Text>
      <TouchableOpacity style={styles.select} onPress={() => setMostrarAdminModal(true)}>
        <Text style={styles.selectText}>
          {adminAsignadoId
            ? admins.find(a => a._id === adminAsignadoId)?.nombre + ' (' + admins.find(a => a._id === adminAsignadoId)?.rol + ')'
            : 'Seleccionar...'}
        </Text>
        <Ionicons name="chevron-down" size={20} color="#666" />
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Valor del ajuste *</Text>
      <TextInput
        style={styles.input}
        placeholder="Ej: 50000"
        keyboardType="numeric"
        value={valorAjuste}
        onChangeText={setValorAjuste}
      />

      <Text style={styles.sectionTitle}>Motivo del ajuste *</Text>
      <TextInput
        style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
        placeholder="Explica el motivo..."
        multiline
        value={motivoAjuste}
        onChangeText={setMotivoAjuste}
      />

      <View style={styles.rowButtons}>
        <TouchableOpacity style={[styles.btn, styles.btnCancel]} onPress={() => {
          setBusquedaCliente(''); setCliente(null); setAdminAsignadoId(null);
          setValorAjuste(''); setMotivoAjuste('');
        }}>
          <Text style={styles.btnCancelText}>Cancelar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnGuardar]} onPress={guardarAjuste} disabled={guardando}>
          {guardando ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnGuardarText}>Guardar</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderLista = (data, vacio, conAcciones = false) => (
    <ScrollView
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {loading && <ActivityIndicator size="large" color="#3b82f6" style={{ marginTop: 20 }} />}
      {!loading && data.length === 0 && <Text style={styles.vacio}>{vacio}</Text>}
      {data.map(item => renderCard(item, conAcciones))}
    </ScrollView>
  );

  const renderRevision = () => (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.sectionTitle}>Buscar por cliente</Text>
      <TextInput
        style={styles.input}
        placeholder="Nombre o documento"
        value={busquedaRev}
        onChangeText={setBusquedaRev}
      />
      <Text style={styles.sectionTitle}>Filtrar por estado</Text>
      <View style={styles.rowChips}>
        {['', 'SUBIDO', 'APROBADO', 'DENEGADO'].map(e => (
          <TouchableOpacity
            key={e || 'todos'}
            style={[styles.chip, filtroEstadoRev === e && styles.chipActive]}
            onPress={() => setFiltroEstadoRev(e)}
          >
            <Text style={[styles.chipText, filtroEstadoRev === e && styles.chipTextActive]}>
              {e || 'Todos'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity style={styles.btnBuscarGrande} onPress={buscarRevision} disabled={buscandoRev}>
        {buscandoRev ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnGuardarText}>Buscar</Text>}
      </TouchableOpacity>

      {ajustesRev.length === 0 && !buscandoRev && <Text style={styles.vacio}>Sin resultados</Text>}
      {ajustesRev.map(item => renderCard(item, false))}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll}>
        {tabs.map(t => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tab, tab === t.key && styles.tabActive]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Contenido */}
      {tab === 'subir' && renderSubir()}
      {tab === 'subidos' && renderLista(ajustes, 'No hay ajustes subidos')}
      {tab === 'denegados' && renderLista(ajustes, 'No hay ajustes denegados')}
      {tab === 'revision' && renderRevision()}
      {tab === 'aprobar' && renderLista(ajustes, 'No hay ajustes pendientes', true)}

      {/* Modal Admin picker */}
      <Modal visible={mostrarAdminModal} transparent animationType="slide" onRequestClose={() => setMostrarAdminModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Seleccionar Admin/Jefe</Text>
            <FlatList
              data={admins}
              keyExtractor={a => a._id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => { setAdminAsignadoId(item._id); setMostrarAdminModal(false); }}
                >
                  <Text style={styles.modalItemText}>{item.nombre} ({item.rol})</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={{ textAlign: 'center', padding: 20 }}>Sin admins</Text>}
            />
            <TouchableOpacity style={styles.modalCerrar} onPress={() => setMostrarAdminModal(false)}>
              <Text style={styles.modalCerrarText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal nota aprobar/denegar */}
      <Modal visible={modalNota.visible} transparent animationType="fade" onRequestClose={() => setModalNota({ ...modalNota, visible: false })}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              {modalNota.tipo === 'aprobar' ? 'Aprobar ajuste' : 'Denegar ajuste'}
            </Text>
            <Text style={{ marginBottom: 10, color: '#555' }}>
              {modalNota.ajuste?.cliente?.nombre} - ${Number(modalNota.ajuste?.valorAjuste || 0).toLocaleString('es-CO')}
            </Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Nota obligatoria..."
              multiline
              value={modalNota.nota}
              onChangeText={n => setModalNota({ ...modalNota, nota: n })}
            />
            <View style={styles.rowButtons}>
              <TouchableOpacity
                style={[styles.btn, styles.btnCancel]}
                onPress={() => setModalNota({ visible: false, tipo: null, ajuste: null, nota: '' })}
              >
                <Text style={styles.btnCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, modalNota.tipo === 'aprobar' ? styles.btnGuardar : styles.btnDenegar]}
                onPress={confirmarNota}
                disabled={procesandoNota}
              >
                {procesandoNota ? <ActivityIndicator color="#fff" /> : (
                  <Text style={styles.btnGuardarText}>
                    {modalNota.tipo === 'aprobar' ? 'Aprobar' : 'Denegar'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  tabsScroll: { maxHeight: 50, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  tab: { paddingHorizontal: 16, paddingVertical: 12 },
  tabActive: { borderBottomWidth: 3, borderBottomColor: '#3b82f6' },
  tabText: { fontSize: 14, color: '#6b7280', fontWeight: '600' },
  tabTextActive: { color: '#3b82f6' },
  scroll: { padding: 16 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#374151', marginTop: 14, marginBottom: 6 },
  input: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827',
  },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  rowChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#d1d5db' },
  chipActive: { backgroundColor: '#3b82f6', borderColor: '#3b82f6' },
  chipText: { color: '#374151', fontSize: 13 },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  btnBuscar: { backgroundColor: '#3b82f6', padding: 12, borderRadius: 8, marginLeft: 8 },
  btnBuscarGrande: { backgroundColor: '#3b82f6', padding: 14, borderRadius: 8, marginTop: 14, alignItems: 'center' },
  clienteBox: { backgroundColor: '#eff6ff', padding: 12, borderRadius: 8, marginTop: 12, borderWidth: 1, borderColor: '#bfdbfe' },
  clienteNombre: { fontSize: 16, fontWeight: '700', color: '#1e40af' },
  clienteInfo: { fontSize: 13, color: '#1e3a8a', marginTop: 2 },
  select: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  selectText: { fontSize: 14, color: '#111827' },
  rowButtons: { flexDirection: 'row', gap: 10, marginTop: 20 },
  btn: { flex: 1, paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  btnGuardar: { backgroundColor: '#22c55e' },
  btnCancel: { backgroundColor: '#e5e7eb' },
  btnDenegar: { backgroundColor: '#ef4444' },
  btnGuardarText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  btnCancelText: { color: '#374151', fontWeight: '700', fontSize: 15 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardNombre: { fontSize: 15, fontWeight: '700', color: '#111827', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  cardDoc: { fontSize: 13, color: '#6b7280' },
  cardValor: { fontSize: 15, fontWeight: '700', color: '#16a34a', marginTop: 6 },
  cardMotivo: { fontSize: 13, color: '#374151', marginTop: 4 },
  cardMeta: { fontSize: 12, color: '#9ca3af', marginTop: 4 },
  cardNota: { fontSize: 13, color: '#374151', marginTop: 6, fontStyle: 'italic' },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btnAction: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 10, borderRadius: 8, gap: 6 },
  btnAprobar: { backgroundColor: '#22c55e' },
  btnActionText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  vacio: { textAlign: 'center', color: '#9ca3af', marginTop: 30, fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalBox: { backgroundColor: '#fff', borderRadius: 12, padding: 20, maxHeight: '80%' },
  modalTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12, color: '#111827' },
  modalItem: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  modalItemText: { fontSize: 14, color: '#111827' },
  modalCerrar: { marginTop: 14, paddingVertical: 12, backgroundColor: '#e5e7eb', borderRadius: 8, alignItems: 'center' },
  modalCerrarText: { color: '#374151', fontWeight: '700' },
  resultadosBox: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db',
    borderRadius: 8, marginTop: 6, maxHeight: 260,
  },
  resultadoItem: {
    paddingVertical: 10, paddingHorizontal: 12,
    borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  resultadoNombre: { fontSize: 14, fontWeight: '600', color: '#111827' },
  resultadoInfo: { fontSize: 12, color: '#6b7280', marginTop: 2 },
});

export default AjustesScreen;