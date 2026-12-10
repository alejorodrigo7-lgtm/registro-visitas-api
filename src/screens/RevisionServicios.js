import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import PrioridadBadge from '../components/PrioridadBadge';

const ESTADOS = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'TOMADO', label: 'Tomado' },
  { key: 'EJECUTADO', label: 'Ejecutado' },
  { key: 'PENDIENTE', label: 'Pendiente' },
  { key: 'RETROALIMENTADO', label: 'Retroalim.' },
];

const RevisionServicios = ({ navigation }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [servicios, setServicios] = useState([]);
  const [serviciosFiltrados, setServiciosFiltrados] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [servicioSeleccionado, setServicioSeleccionado] = useState(null);

  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [fechaDesde, setFechaDesde] = useState(null);
  const [fechaHasta, setFechaHasta] = useState(null);
  const [mostrarPickerDesde, setMostrarPickerDesde] = useState(false);
  const [mostrarPickerHasta, setMostrarPickerHasta] = useState(false);

  const cargarServicios = async () => {
    try {
      const response = await api.get('/servicios');
      const data = response.data.data || [];
      setServicios(data);
      setServiciosFiltrados(data);
    } catch (error) {
      console.error('Error al cargar servicios:', error);
      Alert.alert('Error', 'No se pudieron cargar los servicios');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    cargarServicios();
  }, []);

  useEffect(() => {
    let resultado = [...servicios];

    if (filtroEstado !== 'TODOS') {
      resultado = resultado.filter((s) => s.estado === filtroEstado);
    }

    const getFechaFiltro = (servicio) => {
      if (filtroEstado === 'EJECUTADO') {
        return servicio.ejecucion?.fechaEjecucion
          ? new Date(servicio.ejecucion.fechaEjecucion)
          : null;
      }
      if (filtroEstado === 'RETROALIMENTADO') {
        return servicio.retroalimentacion?.fecha
          ? new Date(servicio.retroalimentacion.fecha)
          : null;
      }
      return servicio.createdAt ? new Date(servicio.createdAt) : null;
    };

    if (fechaDesde) {
      const desde = new Date(fechaDesde);
      desde.setHours(0, 0, 0, 0);
      resultado = resultado.filter((s) => {
        const f = getFechaFiltro(s);
        return f && f >= desde;
      });
    }

    if (fechaHasta) {
      const hasta = new Date(fechaHasta);
      hasta.setHours(23, 59, 59, 999);
      resultado = resultado.filter((s) => {
        const f = getFechaFiltro(s);
        return f && f <= hasta;
      });
    }

    if (searchTerm && searchTerm.trim() !== '') {
      const term = searchTerm.toLowerCase().trim();
      resultado = resultado.filter(
        (s) =>
          (s.cliente || '').toLowerCase().includes(term) ||
          (s.codigoIdentificador || '').toLowerCase().includes(term)
      );
    }

    setServiciosFiltrados(resultado);
  }, [filtroEstado, fechaDesde, fechaHasta, searchTerm, servicios]);

  const onRefresh = () => {
    setRefreshing(true);
    cargarServicios();
  };

  const limpiarFiltros = () => {
    setFiltroEstado('TODOS');
    setFechaDesde(null);
    setFechaHasta(null);
    setSearchTerm('');
  };

  const onChangeFechaDesde = (event, selectedDate) => {
    setMostrarPickerDesde(Platform.OS === 'ios');
    if (event.type === 'set' && selectedDate) {
      setFechaDesde(selectedDate);
    }
  };

  const onChangeFechaHasta = (event, selectedDate) => {
    setMostrarPickerHasta(Platform.OS === 'ios');
    if (event.type === 'set' && selectedDate) {
      setFechaHasta(selectedDate);
    }
  };

  const getEstadoColor = (estado) => {
    const colors = {
      TOMADO: '#FDCB6E',
      EJECUTADO: '#00B894',
      PENDIENTE: '#E17055',
      RETROALIMENTADO: '#0984E3',
    };
    return colors[estado] || '#636E72';
  };

  const getEstadoLabel = (estado) => {
    const labels = {
      TOMADO: 'Tomado',
      EJECUTADO: 'Ejecutado',
      PENDIENTE: 'Pendiente',
      RETROALIMENTADO: 'Retroalimentado',
    };
    return labels[estado] || estado;
  };

  const formatFecha = (fecha) => {
    if (!fecha) return 'N/A';
    return new Date(fecha).toLocaleDateString('es-ES');
  };

  const renderServicio = (item) => {
    return (
      <TouchableOpacity
        key={item._id}
        style={[styles.servicioCard, { borderLeftColor: getEstadoColor(item.estado) }]}
        onPress={() => {
          setServicioSeleccionado(item);
          setModalVisible(true);
        }}
        activeOpacity={0.7}
      >
        <Text style={styles.clienteNombre}>{item.cliente}</Text>

        <PrioridadBadge prioridad={item.prioridad} fechaLimite={item.fechaLimite} />

        <View style={styles.separador} />

        <View style={styles.infoRow}>
          <Ionicons name="construct-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{item.nombreServicio}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{item.direccion || 'Sin dirección'}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="call-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{item.telefono || 'Sin teléfono'}</Text>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="person-outline" size={16} color="#6B7280" />
          <Text style={styles.infoText}>{item.tecnico?.nombre || item.tecnicoAsignado?.nombre || 'Sin técnico'}</Text>
        </View>

        <View style={styles.footerRow}>
          {item.imagen ? (
            <View style={styles.imagenBadge}>
              <Ionicons name="image-outline" size={14} color="#6C5CE7" />
              <Text style={styles.imagenBadgeText}>Imagen adjunta</Text>
            </View>
          ) : (
            <Text style={styles.sinImagen}>Sin imagen</Text>
          )}
          <View style={[styles.estadoBadge, { backgroundColor: getEstadoColor(item.estado) }]}>
            <Text style={styles.estadoBadgeText}>{getEstadoLabel(item.estado)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6C5CE7" />
        <Text style={styles.loadingText}>Cargando servicios...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Revision de Servicios</Text>
        <Text style={styles.subtitle}>{serviciosFiltrados.length} servicios</Text>
      </View>

      <View style={styles.tabsContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {ESTADOS.map((est) => (
            <TouchableOpacity
              key={est.key}
              style={[styles.tab, filtroEstado === est.key && styles.tabActive]}
              onPress={() => setFiltroEstado(est.key)}
            >
              <Text style={[styles.tabText, filtroEstado === est.key && styles.tabTextActive]}>
                {est.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.fechaHeaderContainer}>
        <Text style={styles.fechaHeaderText}>
          Filtrando por:{' '}
          {filtroEstado === 'EJECUTADO'
            ? 'fecha de ejecucion'
            : filtroEstado === 'RETROALIMENTADO'
            ? 'fecha de retroalimentacion'
            : 'fecha de tomado'}
        </Text>
      </View>

      <View style={styles.fechaContainer}>
        <TouchableOpacity
          style={styles.fechaButton}
          onPress={() => setMostrarPickerDesde(true)}
        >
          <Text style={styles.fechaButtonLabel}>Desde</Text>
          <Text style={styles.fechaButtonValue}>
            {fechaDesde ? fechaDesde.toLocaleDateString('es-ES') : 'Seleccionar'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.fechaButton}
          onPress={() => setMostrarPickerHasta(true)}
        >
          <Text style={styles.fechaButtonLabel}>Hasta</Text>
          <Text style={styles.fechaButtonValue}>
            {fechaHasta ? fechaHasta.toLocaleDateString('es-ES') : 'Seleccionar'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.limpiarFiltrosButton} onPress={limpiarFiltros}>
          <Text style={styles.limpiarFiltrosText}>X</Text>
        </TouchableOpacity>
      </View>

      {(mostrarPickerDesde || mostrarPickerHasta) && (
        <DateTimePicker
          value={
            mostrarPickerDesde
              ? fechaDesde || new Date()
              : fechaHasta || new Date()
          }
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={mostrarPickerDesde ? onChangeFechaDesde : onChangeFechaHasta}
        />
      )}

      <View style={styles.buscadorContainer}>
        <TextInput
          style={styles.buscadorInput}
          value={searchTerm}
          onChangeText={setSearchTerm}
          placeholder="Buscar por nombre o codigo..."
          placeholderTextColor="#999"
        />
        {searchTerm.length > 0 && (
          <TouchableOpacity
            style={styles.limpiarButton}
            onPress={() => setSearchTerm('')}
          >
            <Text style={styles.limpiarButtonText}>X</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.listaContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {serviciosFiltrados.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No hay servicios</Text>
            <Text style={styles.emptySubText}>Ajusta los filtros o la busqueda</Text>
          </View>
        ) : (
          serviciosFiltrados.map(renderServicio)
        )}
        <View style={styles.footerSpacer} />
      </ScrollView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.modalContent}>
            <Text style={styles.modalTitle}>Detalle del Servicio</Text>

            {servicioSeleccionado && (
              <View>
                <Text style={styles.modalLabel}>Cliente:</Text>
                <Text style={styles.modalValue}>{servicioSeleccionado.cliente}</Text>

                <Text style={styles.modalLabel}>Codigo:</Text>
                <Text style={styles.modalValue}>{servicioSeleccionado.codigoIdentificador}</Text>

                <Text style={styles.modalLabel}>Barrio:</Text>
                <Text style={styles.modalValue}>{servicioSeleccionado.barrio}</Text>

                <Text style={styles.modalLabel}>Direccion:</Text>
                <Text style={styles.modalValue}>{servicioSeleccionado.direccion}</Text>

                <Text style={styles.modalLabel}>Telefono:</Text>
                <Text style={styles.modalValue}>{servicioSeleccionado.telefono}</Text>

                <Text style={styles.modalLabel}>Servicio:</Text>
                <Text style={styles.modalValue}>{servicioSeleccionado.nombreServicio}</Text>

                <Text style={styles.modalLabel}>Observaciones:</Text>
                <Text style={styles.modalValue}>{servicioSeleccionado.observaciones}</Text>

                <Text style={styles.modalLabel}>Estado:</Text>
                <View style={[styles.estadoBadge, { backgroundColor: getEstadoColor(servicioSeleccionado.estado), alignSelf: 'flex-start' }]}>
                  <Text style={styles.estadoBadgeText}>{getEstadoLabel(servicioSeleccionado.estado)}</Text>
                </View>

                <Text style={styles.modalLabel}>Fecha creacion:</Text>
                <Text style={styles.modalValue}>{formatFecha(servicioSeleccionado.createdAt)}</Text>

                {servicioSeleccionado.ejecucion && servicioSeleccionado.ejecucion.observaciones && (
                  <View>
                    <Text style={styles.modalLabel}>Ejecucion:</Text>
                    <Text style={styles.modalValue}>Observaciones: {servicioSeleccionado.ejecucion.observaciones}</Text>
                    <Text style={styles.modalValue}>Responsable: {servicioSeleccionado.ejecucion.responsableEjecucion}</Text>
                    <Text style={styles.modalValue}>Fecha: {formatFecha(servicioSeleccionado.ejecucion.fechaEjecucion)}</Text>
                  </View>
                )}
              </View>
            )}

            <TouchableOpacity
              style={styles.modalCerrar}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalCerrarText}>Cerrar</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F7FA' },
  header: { padding: 20, backgroundColor: '#6C5CE7', borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#FFFFFF' },
  subtitle: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 10, color: '#636E72' },
  tabsContainer: { backgroundColor: '#FFFFFF', paddingVertical: 10, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  tab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#F5F5F5', marginRight: 8 },
  tabActive: { backgroundColor: '#6C5CE7' },
  tabText: { fontSize: 13, color: '#636E72', fontWeight: '500' },
  tabTextActive: { color: '#FFFFFF', fontWeight: 'bold' },
  fechaHeaderContainer: { backgroundColor: '#FFFFFF', paddingHorizontal: 15, paddingTop: 10 },
  fechaHeaderText: { fontSize: 12, color: '#636E72', fontWeight: '500' },
  fechaContainer: { flexDirection: 'row', padding: 10, backgroundColor: '#FFFFFF', alignItems: 'center', gap: 8 },
  fechaButton: { flex: 1, backgroundColor: '#F5F5F5', padding: 10, borderRadius: 8 },
  fechaButtonLabel: { fontSize: 11, color: '#636E72', marginBottom: 2 },
  fechaButtonValue: { fontSize: 14, color: '#2D3436', fontWeight: '500' },
  limpiarFiltrosButton: { backgroundColor: '#FF6B6B', padding: 10, borderRadius: 8, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  limpiarFiltrosText: { fontSize: 16, color: '#FFFFFF', fontWeight: 'bold' },
  buscadorContainer: { flexDirection: 'row', padding: 10, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F0F0F0', alignItems: 'center' },
  buscadorInput: { flex: 1, backgroundColor: '#F5F5F5', padding: 12, borderRadius: 10, fontSize: 16 },
  limpiarButton: { backgroundColor: '#FF6B6B', padding: 10, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginLeft: 8, width: 44, height: 44 },
  limpiarButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  listaContainer: { flex: 1, padding: 15 },
  servicioCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 15, marginBottom: 12 },
  clienteNombre: { fontSize: 16, fontWeight: '600', color: '#1A1A2E', marginBottom: 8, flexShrink: 0 },

  separador: { height: 1, backgroundColor: '#F3F4F6', marginVertical: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 8 },
  infoText: { flex: 1, fontSize: 13, color: '#4B5563', lineHeight: 18 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  imagenBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F0EBFF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  imagenBadgeText: { fontSize: 11, color: '#6C5CE7', fontWeight: '600' },
  sinImagen: { fontSize: 11, color: '#9CA3AF', fontStyle: 'italic' },  servicioHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  servicioTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  servicioCliente: { fontSize: 15, fontWeight: '700', color: '#2D3436', flex: 1, marginRight: 8 },
  estadoBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, flexShrink: 0 },
  estadoBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '500' },
  servicioInfo: { fontSize: 14, color: '#636E72', marginVertical: 2 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 50 },
  emptyText: { fontSize: 18, fontWeight: 'bold', color: '#2D3436' },
  emptySubText: { fontSize: 14, color: '#636E72', marginTop: 5 },
  footerSpacer: { height: 20 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, width: '90%', maxHeight: '80%' },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#2D3436', textAlign: 'center', marginBottom: 15 },
  modalLabel: { fontSize: 14, fontWeight: '500', color: '#636E72', marginTop: 8 },
  modalValue: { fontSize: 16, color: '#2D3436', marginBottom: 4 },
  modalCerrar: { marginTop: 15, padding: 12, backgroundColor: '#DFE6E9', borderRadius: 10, alignItems: 'center' },
  modalCerrarText: { color: '#2D3436', fontSize: 14, fontWeight: '500' },
});

export default RevisionServicios;
