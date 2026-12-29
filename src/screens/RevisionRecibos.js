import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator, Alert, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { descargarPDFRecibo } from '../services/reciboCajaPDF';

const RevisionRecibos = ({ navigation }) => {
  const [recibos, setRecibos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');

  useEffect(() => {
    cargarRecibos();
    const unsub = navigation.addListener('focus', cargarRecibos);
    return unsub;
  }, [navigation]);

  const cargarRecibos = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (fechaInicio.trim()) params.fechaInicio = fechaInicio.trim();
      if (fechaFin.trim()) params.fechaFin = fechaFin.trim();
      const queryString = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&');
      const url = '/recibos-caja' + (queryString ? '?' + queryString : '');
      const resp = await api.get(url);
      setRecibos(resp.data.data || []);
    } catch (e) {
      Alert.alert('Error', 'No se pudieron cargar los recibos');
    } finally {
      setLoading(false);
    }
  };

  const limpiarFiltros = () => {
    setSearch('');
    setFechaInicio('');
    setFechaFin('');
    cargarRecibos();
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.numero}>RC {item.numeroRC}</Text>
        <View style={[styles.estadoBadge, { backgroundColor: item.estado === 'DIGITADO' ? '#00B894' : '#FDCB6E' }]}>
          <Text style={styles.estadoBadgeText}>{item.estado === 'DIGITADO' ? 'DIGITADO' : 'POR DIGITAR'}</Text>
        </View>
      </View>
      <Text style={styles.cliente}>{item.clienteNombre}</Text>
      <Text style={styles.cedula}>Cédula: {item.clienteCedula}</Text>
      <Text style={styles.valor}>Total: $ {item.total?.toFixed(2) || '0.00'}</Text>
      <Text style={styles.fecha}>Fecha: {new Date(item.fecha).toLocaleDateString('es-ES')}</Text>
      {item.digitadoPorNombre && (
        <Text style={styles.digitadoPor}>Digitado por: {item.digitadoPorNombre}</Text>
      )}
      <TouchableOpacity style={styles.btnPDF} onPress={() => descargarPDFRecibo(item._id)}>
        <Ionicons name="document-text" size={20} color="#FFF" />
        <Text style={styles.btnDigitarText}>Descargar PDF</Text>
      </TouchableOpacity>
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
        <Text style={styles.title}>Revisión de Recibos</Text>
        <TouchableOpacity onPress={cargarRecibos}>
          <Ionicons name="refresh" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.filtrosContainer}>
        <TextInput
          style={styles.input}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por nombre, cédula o RC..."
          placeholderTextColor="#B2BEC3"
        />
        <View style={styles.fechasRow}>
          <TextInput
            style={[styles.input, { flex: 1, marginRight: 8 }]}
            value={fechaInicio}
            onChangeText={setFechaInicio}
            placeholder="Desde (YYYY-MM-DD)"
            placeholderTextColor="#B2BEC3"
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={fechaFin}
            onChangeText={setFechaFin}
            placeholder="Hasta (YYYY-MM-DD)"
            placeholderTextColor="#B2BEC3"
          />
        </View>
        <View style={styles.botonesRow}>
          <TouchableOpacity style={styles.btnBuscar} onPress={cargarRecibos}>
            <Ionicons name="search" size={18} color="#FFF" />
            <Text style={styles.btnText}>Buscar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnLimpiar} onPress={limpiarFiltros}>
            <Ionicons name="close-circle" size={18} color="#FFF" />
            <Text style={styles.btnText}>Limpiar</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={recibos}
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={<Text style={styles.empty}>No hay recibos</Text>}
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
  filtrosContainer: {
    backgroundColor: '#FFF', padding: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  input: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 8, padding: 10,
    fontSize: 14, backgroundColor: '#F5F6FA', marginBottom: 8,
  },
  fechasRow: { flexDirection: 'row' },
  botonesRow: { flexDirection: 'row', marginTop: 4 },
  btnBuscar: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#00B894', padding: 10, borderRadius: 8, marginRight: 8,
  },
  btnLimpiar: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#E17055', padding: 10, borderRadius: 8,
  },
  btnText: { color: '#FFF', fontWeight: 'bold', marginLeft: 6 },
  card: { backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginBottom: 10, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  numero: { fontSize: 15, fontWeight: 'bold', color: '#2D3436' },
  estadoBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  estadoBadgeText: { fontSize: 11, fontWeight: 'bold', color: '#FFF' },
  cliente: { fontSize: 14, fontWeight: '500', color: '#2D3436', marginTop: 4 },
  cedula: { fontSize: 12, color: '#636E72', marginTop: 2 },
  valor: { fontSize: 15, fontWeight: 'bold', color: '#00B894', marginTop: 4 },
  fecha: { fontSize: 12, color: '#636E72', marginTop: 2 },
  btnPDF: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#6C5CE7', padding: 10, borderRadius: 8, marginTop: 10,
  },
  digitadoPor: { fontSize: 12, color: '#6C5CE7', marginTop: 4, fontStyle: 'italic' },
  empty: { textAlign: 'center', color: '#B2BEC3', marginTop: 50, fontSize: 15 },
});

export default RevisionRecibos;
