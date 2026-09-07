import { seleccionarArchivo } from "@/funcionalidades/archivos/selector";
import { prepararEnvio, subirArchivo } from "@/funcionalidades/red/enviar";
import { iniciarServidor } from "@/funcionalidades/red/httpServer";
import { DiscoveredDevice, udpDiscovery } from "@/funcionalidades/red/udp";
import * as Crypto from "expo-crypto";
import { Directory, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// ─── Paleta (misma que el desktop: teal, como el LocalSend real) ──
const colors = {
  bg: "#0F1117",
  card: "#1A1D27",
  cardSoft: "#20232F",
  border: "#252836",
  accent: "#14B8A6",
  accentSoft: "#14B8A622",
  text: "#E8EAF0",
  textDim: "#6B7280",
  textFaint: "#4B5563",
  green: "#22C55E",
  red: "#EF4444",
};

function formatearTamano(bytes: number) {
  if (!bytes) return "0 KB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

function tipoDispositivo(alias: string): string {
  const a = alias.toLowerCase();
  if (a.includes("phone") || a.includes("android") || a.includes("iphone") || a.includes("celular") || a.includes("mobile"))
    return "Mobile";
  if (a.includes("laptop") || a.includes("macbook") || a.includes("notebook"))
    return "Laptop";
  return "PC";
}

export default function HomeScreen() {
  const [dispositivosUdp, setDispositivosUdp] = useState<DiscoveredDevice[]>([]);
  const [udpActivo, setUdpActivo] = useState(false);
  const [servidorActivo, setServidorActivo] = useState(false);
  const [seleccionado, setSeleccionado] = useState<DiscoveredDevice | null>(null);
  const [archivo, setArchivo] = useState<any>(null);
  const [enviando, setEnviando] = useState(false);
  const [archivosRecibidos, setArchivosRecibidos] = useState<any[]>([]);

  // ── Activar el dispositivo (arranca servidor TCP + descubrimiento UDP juntos) ──
  function activarDispositivo() {
    if (!servidorActivo) {
      iniciarServidor();
      setServidorActivo(true);
    }

    if (udpActivo) {
      udpDiscovery.stop();
      setUdpActivo(false);
      setDispositivosUdp([]);
      return;
    }

    udpDiscovery.start({
      alias: "Mi Celular",
      fingerprint: Crypto.randomUUID(),
      httpPort: 53317,
      deviceType: "mobile",
      onDeviceFound: () => setDispositivosUdp(udpDiscovery.getDevices()),
      onDeviceLost: () => setDispositivosUdp(udpDiscovery.getDevices()),
    });
    setUdpActivo(true);
  }

  async function elegirArchivo() {
    const elegido = await seleccionarArchivo();
    if (!elegido) return;
    setArchivo(elegido);
  }

  async function enviar() {
    if (!archivo || !seleccionado || enviando) return;
    setEnviando(true);
    try {
      const { sessionId, fileId } = await prepararEnvio(archivo, seleccionado, "Mi Celular");
      await subirArchivo(archivo, seleccionado, sessionId, fileId);
      setArchivo(null);
    } catch (e) {
      console.error("Error enviando:", e);
    } finally {
      setEnviando(false);
    }
  }

  function actualizarRecibidos() {
    const carpeta = new Directory(Paths.document);
    const items = carpeta.list().filter((item: any) => "size" in item);
    setArchivosRecibidos(items);
  }

  async function abrirArchivo(archivoRecibido: any) {
    const disponible = await Sharing.isAvailableAsync();
    if (!disponible) return;
    await Sharing.shareAsync(archivoRecibido.uri);
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.logoRow}>
            <View style={styles.logoDot} />
            <Text style={styles.logoText}>LocalSend</Text>
          </View>
          <TouchableOpacity
            style={[styles.statusPill, servidorActivo && styles.statusPillActive]}
            onPress={activarDispositivo}
          >
            <View
              style={[
                styles.led,
                { backgroundColor: servidorActivo ? colors.accent : colors.red },
              ]}
            />
            <Text style={styles.statusText}>
              {servidorActivo ? "Escuchando" : "Toca para activar"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Dispositivos ── */}
        <Text style={styles.sectionLabel}>DISPOSITIVOS CERCANOS</Text>
        {dispositivosUdp.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              {servidorActivo ? "Buscando en la red..." : "Activá el dispositivo para buscar"}
            </Text>
          </View>
        ) : (
          <View style={styles.card}>
            {dispositivosUdp.map((item) => (
              <TouchableOpacity
                key={item.fingerprint}
                onPress={() => setSeleccionado(item)}
                style={[
                  styles.deviceRow,
                  seleccionado?.fingerprint === item.fingerprint && styles.deviceRowActive,
                ]}
              >
                <View style={styles.deviceIconWrap}>
                  <Text style={styles.deviceIconText}>💻</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.deviceAlias}>{item.alias}</Text>
                  <View style={styles.badgeRow}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{tipoDispositivo(item.alias)}</Text>
                    </View>
                    <Text style={styles.badgeMuted}>
                      {item.ip}:{item.port}
                    </Text>
                  </View>
                </View>
                {seleccionado?.fingerprint === item.fingerprint && (
                  <View style={styles.selectedDot} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ── Enviar archivo ── */}
        <Text style={styles.sectionLabel}>ENVIAR</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={elegirArchivo}>
            <Text style={styles.secondaryBtnText}>
              {archivo ? "Cambiar archivo" : "Seleccionar archivo"}
            </Text>
          </TouchableOpacity>

          {archivo && (
            <View style={styles.filePreview}>
              <Text style={styles.fileName} numberOfLines={1}>
                {archivo.name}
              </Text>
              {!!archivo.size && (
                <Text style={styles.fileSize}>{formatearTamano(archivo.size)}</Text>
              )}
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.primaryBtn,
              (!archivo || !seleccionado || enviando) && styles.primaryBtnDisabled,
            ]}
            onPress={enviar}
            disabled={!archivo || !seleccionado || enviando}
          >
            {enviando ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {seleccionado ? `Enviar a ${seleccionado.alias}` : "Seleccioná un dispositivo"}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Archivos recibidos ── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>RECIBIDOS</Text>
          <TouchableOpacity onPress={actualizarRecibidos}>
            <Text style={styles.refreshText}>↻ Actualizar</Text>
          </TouchableOpacity>
        </View>

        {archivosRecibidos.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Todavía no llegó nada</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <FlatList
              data={archivosRecibidos}
              keyExtractor={(item) => item.uri}
              scrollEnabled={false}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.receivedRow} onPress={() => abrirArchivo(item)}>
                  <Text style={styles.fileName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.fileSize}>{formatearTamano(item.size)}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    padding: 20,
    paddingTop: 50,
    gap: 4,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logoDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
  },
  logoText: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "700",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusPillActive: {
    borderColor: colors.accent + "55",
  },
  led: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    color: colors.textDim,
    fontSize: 12,
    fontWeight: "600",
  },
  sectionLabel: {
    color: colors.textFaint,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginTop: 20,
    marginBottom: 8,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  refreshText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "600",
  },
  emptyBox: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    color: colors.textFaint,
    fontSize: 13,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  deviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  deviceRowActive: {
    backgroundColor: colors.accentSoft,
  },
  deviceIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  deviceIconText: {
    fontSize: 16,
  },
  deviceAlias: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  badge: {
    backgroundColor: colors.accentSoft,
    borderRadius: 5,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  badgeText: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: "700",
  },
  badgeMuted: {
    color: colors.textDim,
    fontSize: 10,
  },
  selectedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    borderRadius: 10,
    padding: 14,
    margin: 14,
    marginBottom: 0,
    alignItems: "center",
  },
  secondaryBtnText: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: "600",
  },
  filePreview: {
    marginHorizontal: 14,
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: colors.bg,
  },
  fileName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "500",
  },
  fileSize: {
    color: colors.textDim,
    fontSize: 11,
    marginTop: 2,
  },
  primaryBtn: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    padding: 14,
    margin: 14,
    alignItems: "center",
  },
  primaryBtnDisabled: {
    backgroundColor: colors.border,
  },
  primaryBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  receivedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});