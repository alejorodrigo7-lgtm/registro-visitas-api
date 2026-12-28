import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { descargarPDFRecibo } from '../services/reciboCajaPDF';

const RecibosPorDigitar = ({ navigation }) => {
  const [recibos, setRecibos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cargarRecibos();
    const unsub = navigation.addListener('focus', cargarRecibos);
    return unsub;
  }, [navigation]);

  const cargarRecibos = async () => {
    setLoading(true);
    try {
      const resp = await api.get('/recibos-caja?estado=POR_DIGITAR');
      setRecibos(resp.data.data || []);
    } catch (e) {
      Alert.alert('Error', 'No se pudieron cargar los recibos');
    } finally {
      setLoading(false);
    }
  };

  const digitar = async (recibo) => {
    Alert.alert(
      '¿Digitar recibo?',
      'El recibo ' + recibo.numeroRC + ' pasará a estado DIGITADO',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Digitar',
          onPress: async () => {
            try {
              await api.put('/recibos-caja/' + recibo._id + '/digitar');
              Alert.alert('Digitado', 'El recibo pasó a DIGITADO');
              cargarRecibos();
            } catch (e) {
              Alert.alert('Error', e.response?.data?.message || 'No se pudo digitar');
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.numero}>RC {item.numeroRC}</Text>
        <View style={styles.estadoBadge}>
          <Text style={styles.estadoBadgeText}>POR DIGITAR</Text>
        </View>
      </View>
      <Text style={styles.cliente}>{item.clienteNombre}</Text>
      <Text style={styles.cedula}>Cédula: {item.clienteCedula}</Text>
      <Text style={styles.valor}>Total: $ {item.total?.toFixed(2) || '0.00'}</Text>
      <Text style={styles.fecha}>Fecha: {new Date(item.fecha).toLocaleDateString('es-ES')}</Text>
      <View style={styles.botonesRow}>
        <TouchableOpacity style={[styles.btnDigitar, { flex: 1, marginRight: 8 }]} onPress={() => digitar(item)}>
          <Ionicons name="checkmark-circle" size={20} color="#FFF" />
          <Text style={styles.btnDigitarText}>Digitar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btnDigitar, { flex: 1, backgroundColor: '#6C5CE7' }]} onPress={() => descargarPDFRecibo(item._id)}>
          <Ionicons name="document-text" size={20} color="#FFF" />
          <Text style={styles.btnDigitarText}>PDF</Text>
        </TouchableOpacity>
      </View>
    </View>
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
        <Text style={styles.title}>Recibos por Digitar</Text>
        <TouchableOpacity onPress={cargarRecibos}>
          <Ionicons name="refresh" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>
      <FlatList
        data={recibos}
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={<Text style={styles.empty}>No hay recibos por digitar</Text>}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#6C5CE7', padding: 16,
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
  card: { backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginBottom: 10, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  numero: { fontSize: 15, fontWeight: 'bold', color: '#2D3436' },
  estadoBadge: { backgroundColor: '#FDCB6E', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  estadoBadgeText: { fontSize: 11, fontWeight: 'bold', color: '#FFF' },
  cliente: { fontSize: 14, fontWeight: '500', color: '#2D3436', marginTop: 4 },
  cedula: { fontSize: 12, color: '#636E72', marginTop: 2 },
  valor: { fontSize: 15, fontWeight: 'bold', color: '#00B894', marginTop: 4 },
  fecha: { fontSize: 12, color: '#636E72', marginTop: 2 },
  botonesRow: {
    flexDirection: 'row', marginTop: 10,
  },
  btnDigitar: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#00B894', padding: 10, borderRadius: 8, marginTop: 10,
  },
  btnDigitarText: { color: '#FFF', fontWeight: 'bold', marginLeft: 6 },
  empty: { textAlign: 'center', color: '#B2BEC3', marginTop: 50, fontSize: 15 },
});

export default RecibosPorDigitar;
