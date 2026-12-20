import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, SafeAreaView,
  ActivityIndicator, TextInput, Modal, Alert, ScrollView, Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';

export default function RevisionResoluciones({ navigation }) {
  const [transferencias, setTransferencias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [transferenciaSel, setTransferenciaSel] = useState(null);
  const [nota, setNota] = useState('');
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    cargarTransferencias();
    const unsubscribe = navigation.addListener('focus', cargarTransferencias);
    return unsubscribe;
  }, [navigation]);

  const cargarTransferencias = async () => {
    setLoading(true);
    try {
      const r = await api.get('/transferencias/denegadas-pendientes');
      setTransferencias(r.data.data || []);
    } catch (e) {
      console.error('Error cargando:', e);
      Alert.alert('Error', 'No se pudo cargar las transferencias');
    } finally {
      setLoading(false);
    }
  };

  const abrirModal = (t) => {
    setTransferenciaSel(t);
    setNota('');
    setModalVisible(true);
  };

  const aprobar = async () => {
    if (!nota.trim()) {
      Alert.alert('Nota requerida', 'Debes escribir una nota de aprobación');
      return;
    }
    setProcesando(true);
    try {
      await api.patch(`/transferencias/${transferenciaSel._id}/aprobar-resolucion`, {
        notaAprobacion: nota.trim(),
      });
      Alert.alert('Aprobada', 'La transferencia vuelve a SUBIDA');
      setModalVisible(false);
      cargarTransferencias();
    } catch (e) {
      const status = e.response?.status;
      const data = e.response?.data;

      if (status === 400 && data?.duplicado) {
        Alert.alert(
          'Transferencia duplicada',
          data.message,
          [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Eliminar',
              style: 'destructive',
              onPress: async () => {
                try {
                  await api.delete(`/transferencias/${transferenciaSel._id}`);
                  Alert.alert('Eliminada', 'La transferencia DENEGADA fue eliminada');
                  setModalVisible(false);
                  cargarTransferencias();
                } catch (err) {
                  Alert.alert('Error', err.response?.data?.message || 'No se pudo eliminar');
                }
              },
            },
          ]
        );
      } else {
        Alert.alert('Error', data?.message || 'No se pudo aprobar');
      }
    } finally {
      setProcesando(false);
    }
  };

  const rechazar = async () => {
    if (!nota.trim()) {
      Alert.alert('Nota requerida', 'Debes escribir una nota de rechazo');
      return;
    }
    setProcesando(true);
    try {
      await api.patch(`/transferencias/${transferenciaSel._id}/rechazar-resolucion`, {
        notaRechazo: nota.trim(),
      });
      Alert.alert('Rechazada', 'Las alertas continuarán');
      setModalVisible(false);
      cargarTransferencias();
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo rechazar');
    } finally {
      setProcesando(false);
    }
  };

  const formatFecha = (f) => {
    if (!f) return 'N/A';
    return new Date(f).toLocaleString('es-CO', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.card} onPress={() => abrirModal(item)} activeOpacity={0.7}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardCodigo}>{item.codigoIdentificador || 'N/A'}</Text>
        <View style={styles.estadoBadge}>
          <Text style={styles.estadoBadgeText}>DENEGADA</Text>
        </View>
      </View>
      <Text style={styles.cardNombre}>{item.nombreUsuario || 'N/A'}</Text>
      <Text style={styles.cardDoc}>Doc: {item.numeroDocumento || 'N/A'}</Text>
      <Text style={styles.cardValor}>${item.valor || 0}</Text>
      {item.resolucion?.descripcion ? (
        <View style={styles.resolucionBox}>
          <Text style={styles.resolucionLabel}>📝 Resolución:</Text>
          <Text style={styles.resolucionText} numberOfLines={2}>{item.resolucion.descripcion}</Text>
        </View>
      ) : (
        <Text style={styles.sinResolucion}>Sin resolución del creador</Text>
      )}
      {item.resolucion?.creadoPorNombre && (
        <Text style={styles.cardFooter}>Por: {item.resolucion.creadoPorNombre}</Text>
      )}
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#6C5CE7" style={{ marginTop: 50 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Revisión de Resoluciones</Text>
        <TouchableOpacity onPress={cargarTransferencias}>
          <Ionicons name="refresh" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={transferencias}
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={
          <Text style={styles.empty}>No hay transferencias denegadas pendientes</Text>
        }
      />

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Resolver Transferencia</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#2D3436" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 450 }}>
              {transferenciaSel && (
                <>
                  <Text style={styles.modalLabel}>Cliente:</Text>
                  <Text style={styles.modalValue}>{transferenciaSel.nombreUsuario}</Text>

                  <Text style={styles.modalLabel}>Documento:</Text>
                  <Text style={styles.modalValue}>{transferenciaSel.numeroDocumento}</Text>

                  <Text style={styles.modalLabel}>Valor:</Text>
                  <Text style={styles.modalValue}>${transferenciaSel.valor}</Text>

                  <Text style={styles.modalLabel}>Motivo de denegación:</Text>
                  <Text style={styles.modalValue}>{transferenciaSel.notaDenegacion || 'Sin nota'}</Text>

                  <Text style={styles.modalLabel}>Resolución del creador:</Text>
                  <Text style={styles.modalValue}>
                    {transferenciaSel.resolucion?.descripcion || 'Sin descripción'}
                  </Text>

                  <Text style={styles.modalLabel}>Nota de aprobación/rechazo (obligatoria):</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Escribe la nota..."
                    value={nota}
                    onChangeText={setNota}
                    multiline
                  />

                  <View style={styles.botonesRow}>
                    <TouchableOpacity
                      style={[styles.btn, styles.btnAprobar]}
                      onPress={aprobar}
                      disabled={procesando}
                    >
                      <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                      <Text style={styles.btnText}>Aprobar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.btn, styles.btnRechazar]}
                      onPress={rechazar}
                      disabled={procesando}
                    >
                      <Ionicons name="close-circle" size={20} color="#FFF" />
                      <Text style={styles.btnText}>Rechazar</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#6C5CE7', padding: 16,
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
  card: {
    backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginBottom: 10,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  cardCodigo: { fontSize: 14, fontWeight: 'bold', color: '#2D3436' },
  estadoBadge: {
    backgroundColor: '#E17055', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2,
  },
  estadoBadgeText: { color: '#FFF', fontSize: 11, fontWeight: 'bold' },
  cardNombre: { fontSize: 15, fontWeight: 'bold', color: '#2D3436' },
  cardDoc: { fontSize: 12, color: '#636E72', marginTop: 2 },
  cardValor: { fontSize: 16, fontWeight: 'bold', color: '#00B894', marginTop: 4 },
  resolucionBox: {
    backgroundColor: '#F5F6FA', padding: 8, borderRadius: 6, marginTop: 8,
  },
  resolucionLabel: { fontSize: 11, color: '#636E72', fontWeight: 'bold' },
  resolucionText: { fontSize: 12, color: '#2D3436', marginTop: 2 },
  sinResolucion: { fontSize: 12, color: '#E17055', marginTop: 8, fontStyle: 'italic' },
  cardFooter: { fontSize: 11, color: '#B2BEC3', marginTop: 6 },
  empty: { textAlign: 'center', color: '#B2BEC3', marginTop: 50, fontSize: 15 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFF', borderRadius: 16, padding: 20,
    width: '92%', maxWidth: 500,
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0F0', paddingBottom: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#2D3436' },
  modalLabel: { fontSize: 12, color: '#636E72', marginTop: 10 },
  modalValue: { fontSize: 14, color: '#2D3436', fontWeight: '500' },
  input: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 8,
    padding: 10, marginTop: 6, fontSize: 14,
  },
  botonesRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  btn: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    paddingVertical: 12, borderRadius: 8, marginHorizontal: 4,
  },
  btnAprobar: { backgroundColor: '#00B894' },
  btnRechazar: { backgroundColor: '#E17055' },
  btnText: { color: '#FFF', fontWeight: 'bold', marginLeft: 6 },
};
