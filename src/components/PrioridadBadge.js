import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const COLORES = {
  VITAL:   { bg: '#E74C3C', text: '#FFFFFF', light: '#FDEDEC' },
  URGENTE: { bg: '#E67E22', text: '#FFFFFF', light: '#FEF5E7' },
  ALTA:    { bg: '#F1C40F', text: '#000000', light: '#FEF9E7' },
  MEDIA:   { bg: '#3498DB', text: '#FFFFFF', light: '#EBF5FB' },
  BAJA:    { bg: '#95A5A6', text: '#FFFFFF', light: '#F2F3F4' },
};

const calcularTiempo = (fechaLimite) => {
  if (!fechaLimite) return null;
  const ms = new Date(fechaLimite).getTime() - Date.now();
  if (ms < 0) {
    const horas = Math.round(Math.abs(ms) / (1000 * 60 * 60));
    return { texto: 'VENCIDO hace ' + horas + 'h', color: '#E74C3C', bg: '#FDEDEC' };
  }
  const dias = Math.floor(ms / (1000 * 60 * 60 * 24));
  const horas = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutos = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));

  if (dias > 0) {
    return { texto: dias + 'd ' + horas + 'h restantes', color: '#27AE60', bg: '#EAFAF1' };
  }
  if (horas > 0) {
    return { texto: horas + 'h ' + minutos + 'm restantes', color: '#27AE60', bg: '#EAFAF1' };
  }
  return { texto: minutos + 'm restantes', color: '#E67E22', bg: '#FEF5E7' };
};

const PrioridadBadge = ({ prioridad, fechaLimite, showTiempo = true }) => {
  if (!prioridad) return null;

  const color = COLORES[prioridad] || COLORES.MEDIA;
  const tiempo = showTiempo ? calcularTiempo(fechaLimite) : null;

  return (
    <View style={styles.row}>
      <View style={[styles.badge, { backgroundColor: color.bg }]}>
        <Text style={[styles.badgeText, { color: color.text }]}>
          {'⚡ ' + prioridad}
        </Text>
      </View>
      {tiempo && (
        <View style={[styles.tiempoBadge, { backgroundColor: tiempo.bg }]}>
          <Text style={[styles.tiempoText, { color: tiempo.color }]}>
            {'⏱ ' + tiempo.texto}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    marginBottom: 4,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  tiempoBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tiempoText: {
    fontSize: 11,
    fontWeight: '600',
  },
});

export default PrioridadBadge;
