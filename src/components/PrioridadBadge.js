import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

// Colores por prioridad
const COLORES = {
  VITAL:   { bg: '#E74C3C', text: '#FFFFFF' },
  URGENTE: { bg: '#E67E22', text: '#FFFFFF' },
  ALTA:    { bg: '#F1C40F', text: '#000000' },
  MEDIA:   { bg: '#3498DB', text: '#FFFFFF' },
  BAJA:    { bg: '#95A5A6', text: '#FFFFFF' },
};

const calcularTiempo = (fechaLimite) => {
  if (!fechaLimite) return null;
  const ms = new Date(fechaLimite).getTime() - Date.now();
  if (ms < 0) {
    const horas = Math.round(Math.abs(ms) / (1000 * 60 * 60));
    return { texto: 'VENCIDO hace ' + horas + 'h', color: '#E74C3C' };
  }
  const dias = Math.floor(ms / (1000 * 60 * 60 * 24));
  const horas = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutos = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  if (dias > 0) return { texto: dias + 'd ' + horas + 'h', color: '#27AE60' };
  return { texto: horas + 'h ' + minutos + 'm', color: '#27AE60' };
};

const PrioridadBadge = ({ prioridad, fechaLimite, showTiempo = true }) => {
  if (!prioridad) return null;

  const color = COLORES[prioridad] || COLORES.MEDIA;
  const tiempo = showTiempo ? calcularTiempo(fechaLimite) : null;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.badge, { backgroundColor: color.bg }]}>
        <Text style={[styles.badgeText, { color: color.text }]}>{prioridad}</Text>
      </View>
      {tiempo && (
        <Text style={[styles.tiempoText, { color: tiempo.color }]}>
          ⏱ {tiempo.texto}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  tiempoText: {
    fontSize: 11,
    fontWeight: '600',
  },
});

export default PrioridadBadge;
