import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

const RecibosCajaMenu = ({ navigation }) => {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'Admin';
  const isJefe = user?.rol === 'Jefe';
  const isCoordinador = user?.rol === 'Coordinador';

  const menuItems = [
    {
      id: 'IngresoRecibo',
      label: 'Ingresar Recibo',
      icon: 'create-outline',
      show: isAdmin || isJefe || isCoordinador,
    },
    {
      id: 'RecibosPorDigitar',
      label: 'Recibos por Digitar',
      icon: 'time-outline',
      show: isAdmin || isJefe,
    },
    {
      id: 'RecibosDigitados',
      label: 'Digitados',
      icon: 'checkmark-done-outline',
      show: isAdmin || isJefe,
    },
    {
      id: 'RecepcionRecaudo',
      label: 'Recepción de Recaudo',
      icon: 'download-outline',
      show: isAdmin || isJefe,
    },
    {
      id: 'RecaudoInformacion',
      label: 'Recaudo Información',
      icon: 'cash-outline',
      show: isAdmin || isJefe || isCoordinador,
    },
    {
      id: 'RevisionRecibos',
      label: 'Revisión de Recibos',
      icon: 'document-text-outline',
      show: isAdmin || isJefe || isCoordinador,
    },
  ];

  const visibleItems = menuItems.filter(item => item.show);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Recibos de Caja</Text>
        <Text style={styles.subtitle}>Facturación y digitación</Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {visibleItems.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.menuItem}
            onPress={() => navigation.navigate(item.id)}
            activeOpacity={0.7}
          >
            <View style={styles.menuItemLeft}>
              <View style={styles.iconContainer}>
                <Ionicons name={item.icon} size={24} color="#6C5CE7" />
              </View>
              <Text style={styles.menuItemText}>{item.label}</Text>
            </View>
            <Ionicons name="chevron-forward-outline" size={20} color="#B2BEC3" />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  header: {
    padding: 20,
    paddingTop: 40,
    backgroundColor: '#6C5CE7',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  title: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF' },
  subtitle: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  scrollView: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
    elevation: 2,
  },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    backgroundColor: '#6C5CE715',
  },
  menuItemText: { fontSize: 16, fontWeight: '500', color: '#2D3436' },
});

export default RecibosCajaMenu;
