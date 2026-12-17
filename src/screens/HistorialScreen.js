import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, FlatList, TouchableOpacity,
  ActivityIndicator, StyleSheet, ScrollView,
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

export default function HistorialScreen() {
  const [query, setQuery] = useState('');
  const [clientes, setClientes] = useState([]);
  const [cliente, setCliente] = useState(null);
  const [catActiva, setCatActiva] = useState('servicios');
  const [registros, setRegistros] = useState([]);
  const [resumen, setResumen] = useState({});
  const [loading, setLoading] = useState(false);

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
          renderItem={({ item }) => <RegistroItem item={item} categoria={catActiva} />}
          ListEmptyComponent={<Text style={styles.empty}>Sin registros en esta categoria</Text>}
          contentContainerStyle={{ padding: 16 }}
        />
      )}
    </View>
  );
}

function RegistroItem({ item, categoria }) {
  const fecha = item.fecha || item.fechaTransferencia || item.createdAt;
  const fechaStr = fecha ? new Date(fecha).toLocaleString('es-CO', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }) : 'Sin fecha';

  let titulo = '';
  let detalle = '';

  if (categoria === 'servicios') {
    titulo = item.tipoServicio || 'Servicio';
    detalle = `Estado: ${item.estado || '-'} · Prioridad: ${item.prioridad || '-'}`;
  } else if (categoria === 'ajustes') {
    titulo = `Ajuste $${item.valorAjuste || 0}`;
    detalle = `Motivo: ${item.motivoAjuste || '-'} · Estado: ${item.estado || '-'}`;
  } else if (categoria === 'visitas') {
    titulo = 'Visita';
    detalle = `Tecnico: ${item.tecnicoNombre || '-'}`;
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
    <View style={styles.registro}>
      <Text style={styles.registroTitulo}>{titulo}</Text>
      <Text style={styles.registroDetalle}>{detalle}</Text>
      <Text style={styles.registroFecha}>{fechaStr}</Text>
    </View>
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
  registro: { backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginBottom: 8, elevation: 1 },
  registroTitulo: { fontSize: 15, fontWeight: 'bold', color: '#2D3436' },
  registroDetalle: { fontSize: 13, color: '#636E72', marginTop: 4 },
  registroFecha: { fontSize: 11, color: '#B2BEC3', marginTop: 6 },
  empty: { textAlign: 'center', color: '#B2BEC3', marginTop: 50, fontSize: 15 },
});
