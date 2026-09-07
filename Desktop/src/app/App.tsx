import { useEffect, useState, useRef, useCallback } from "react";


// ─── Types ───────────────────────────────────────────────────
interface Dispositivo {
  alias: string;
  ip: string;
  puerto: number;
}

interface Transferencia {
  id: string;
  nombre: string;
  tipo: "recibiendo" | "enviando";
  progreso: number;
  velocidad: string;
  estado: "activa" | "completada" | "error";
  dispositivoIp: string;
}

// ─── Icons ───────────────────────────────────────────────────
const IconPC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth="2" strokeLinecap="round">
  <circle cx="5" cy="19" r="2" fill={colors.accent} stroke="none"/>
  <path d="M4 11a9 9 0 0 1 9 9"/>
  <path d="M4 4a16 16 0 0 1 16 16"/>
</svg>
);

const IconPhone = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="5" y="2" width="14" height="20" rx="2"/>
    <circle cx="12" cy="18" r="1" fill="currentColor"/>
  </svg>
);

const IconLaptop = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10"/>
    <path d="M2 16h20v2H2z"/>
  </svg>
);

const IconFile = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
    <polyline points="14 2 14 8 20 8"/>
  </svg>
);

const IconSend = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M22 2 11 13"/>
    <path d="M22 2 15 22l-4-9-9-4z"/>
  </svg>
);

const IconSettings = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>
);

// ─── Device Icon + type label selector ────────────────────────
function tipoDispositivo(alias: string): { label: string; icon: JSX.Element } {
  const a = alias.toLowerCase();
  if (a.includes("phone") || a.includes("android") || a.includes("iphone") || a.includes("samsung") || a.includes("pixel") || a.includes("celular") || a.includes("mobile"))
    return { label: "Mobile", icon: <IconPhone /> };
  if (a.includes("laptop") || a.includes("macbook") || a.includes("notebook"))
    return { label: "Laptop", icon: <IconLaptop /> };
  return { label: "PC", icon: <IconPC /> };
}

// ─── App ─────────────────────────────────────────────────────
export default function App() {
  const [servidorActivo, setServidorActivo] = useState(true);
  const [dispositivos, setDispositivos] = useState<Dispositivo[]>([]);
  const [transferencias, setTransferencias] = useState<Transferencia[]>([]);
  const [dragging, setDragging] = useState(false);
  const [alias, setAlias] = useState("Mi-PC");
  const [mostrarConfig, setMostrarConfig] = useState(false);
  const [aliasInput, setAliasInput] = useState("");
  const [dispositivoSeleccionado, setDispositivoSeleccionado] = useState<Dispositivo | null>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const [mostrarAgregarIP, setMostrarAgregarIP] = useState(false);
  const [ipInput, setIpInput] = useState("");
  const [aliasIPInput, setAliasIPInput] = useState("");
  const [notificacion, setNotificacion] = useState<string | null>(null);

  // Cargar alias y polling de dispositivos
  useEffect(() => {
    window.api.obtenerAlias().then((a) => {
      setAlias(a);
      setAliasInput(a);
    });

    const interval = setInterval(() => {
      window.api.obtenerDispositivos().then(setDispositivos);
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  // Escuchar el progreso real de los envíos
  useEffect(() => {
    const unsubscribe = window.api.onProgresoEnvio(({ transferenciaId, enviados, total }) => {
      const porcentaje = Math.min(100, Math.round((enviados / total) * 100));
      setTransferencias(prev =>
        prev.map(t => t.id === transferenciaId ? { ...t, progreso: porcentaje } : t)
      );
    });
    return unsubscribe;
  }, []);

  // Mostrar un aviso cuando termina de guardarse un archivo recibido
  useEffect(() => {
    const unsubscribe = window.api.onArchivoRecibido((archivo: { nombre: string; ruta: string }) => {
      setNotificacion(`Guardado en: ${archivo.ruta}`);
      setTimeout(() => setNotificacion(null), 5000);
    });
    return unsubscribe;
  }, []);

  // Drag & Drop handlers
  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const onDragLeave = useCallback(() => {
    setDragging(false);
  }, []);

  const onDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    if (!dispositivoSeleccionado) {
      alert("Seleccioná un dispositivo primero");
      return;
    }

    for (const file of files) {
      const rutaArchivo = window.api.getFilePath(file);
      if (!rutaArchivo) {
        console.error("No se pudo obtener la ruta del archivo");
        continue;
      }

      const id = "t-" + Date.now() + Math.random();
      setTransferencias(prev => [...prev, {
        id,
        nombre: file.name,
        tipo: "enviando",
        progreso: 0,
        velocidad: "...",
        estado: "activa",
        dispositivoIp: dispositivoSeleccionado.ip,
      }]);

      try {
        await window.api.enviarArchivo(rutaArchivo, dispositivoSeleccionado, id);
        setTransferencias(prev =>
          prev.map(t => t.id === id ? { ...t, progreso: 100, estado: "completada", velocidad: "✓" } : t)
        );
      } catch (err) {
        console.error("Error enviando:", err);
        setTransferencias(prev =>
          prev.map(t => t.id === id ? { ...t, estado: "error", velocidad: "✗ Error" } : t)
        );
      }
    }
  }, [dispositivoSeleccionado]);

  const guardarAlias = async () => {
    await window.api.guardarAlias(aliasInput);
    setAlias(aliasInput);
    setMostrarConfig(false);
  };

  const agregarIPManual = async () => {
    if (!ipInput.trim()) return;
    await window.api.agregarDispositivo({
      alias: aliasIPInput.trim() || ipInput.trim(),
      ip: ipInput.trim(),
      puerto: 53317,
    });
    setIpInput("");
    setAliasIPInput("");
    setMostrarAgregarIP(false);
  };

  const transferenciasDelDispositivo = transferencias.filter(
    (t) => t.dispositivoIp === dispositivoSeleccionado?.ip
  );

  return (
    <div style={styles.root}>
      {notificacion && (
        <div style={styles.toast}>
          <span style={styles.toastDot} />
          {notificacion}
        </div>
      )}
      {/* ── Sidebar (nav estilo LocalSend) ── */}
      <aside style={styles.sidebar}>
        <div style={styles.logo}>
          <div style={styles.logoIcon}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/>
              <path d="M2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
          </div>
          <span style={styles.logoText}>Local-VAPALEPEN</span>
        </div>

        {/* Nav estilo lista, como Receive/Send/Settings del original */}
        <nav style={styles.nav}>
          <div style={styles.navItemActive}>
            <IconSend />
            <span>Enviar</span>
          </div>
          <button style={styles.navItem} onClick={() => setMostrarConfig(true)}>
            <IconSettings />
            <span>Configuración</span>
          </button>
        </nav>

        <div style={styles.statusCard}>
          <div style={styles.statusRow}>
            <div style={{ ...styles.led, background: servidorActivo ? colors.accent : "#EF4444", boxShadow: servidorActivo ? `0 0 8px ${colors.accent}` : "0 0 8px #EF4444" }} />
            <span style={styles.statusLabel}>{servidorActivo ? "Escuchando" : "Inactivo"}</span>
          </div>
          <span style={styles.aliasText}>{alias}</span>
        </div>

        <div style={styles.sidebarSection}>
          <span style={styles.sectionLabel}>DISPOSITIVOS CERCANOS</span>
          {dispositivos.length === 0 ? (
            <div style={styles.emptyDevices}>
              <div style={styles.radarDot} />
              <span style={styles.emptyText}>Buscando en la red...</span>
            </div>
          ) : (
            dispositivos.map((d) => {
              const tipo = tipoDispositivo(d.alias);
              const activo = dispositivoSeleccionado?.ip === d.ip;
              return (
                <div
                  key={d.ip}
                  style={{ ...styles.deviceCard, ...(activo ? styles.deviceCardActive : {}) }}
                  onClick={() => setDispositivoSeleccionado(d)}
                >
                  <div style={styles.deviceIcon}>{tipo.icon}</div>
                  <div style={styles.deviceInfo}>
                    <span style={styles.deviceAlias}>{d.alias}</span>
                    <div style={styles.badgeRow}>
                      <span style={styles.badge}>{tipo.label}</span>
                      <span style={styles.badgeMuted}>{d.ip}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <button style={styles.agregarIPBtn} onClick={() => setMostrarAgregarIP(true)}>
            + IP manual
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main style={styles.main}>
        <div style={styles.mainHeader}>
          <h1 style={styles.mainTitle}>
            {dispositivoSeleccionado
              ? `Enviar a ${dispositivoSeleccionado.alias}`
              : "Arrastrá archivos aquí"}
          </h1>
          <p style={styles.mainSub}>
            {dispositivoSeleccionado
              ? `${dispositivoSeleccionado.ip}`
              : "Seleccioná un dispositivo en el panel izquierdo"}
          </p>
        </div>

        {/* Drop Zone */}
        <div
          ref={dropRef}
          style={{
            ...styles.dropZone,
            ...(dragging ? styles.dropZoneActive : {}),
            ...(dispositivoSeleccionado ? styles.dropZoneReady : {}),
          }}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <div style={{ ...styles.dropRing, ...(dragging ? styles.dropRingActive : {}) }} />
          <div style={styles.dropContent}>
            <div style={{ ...styles.dropIconWrap, ...(dragging ? styles.dropIconActive : {}) }}>
              <IconFile />
            </div>
            <span style={styles.dropLabel}>
              {dragging ? "Soltá para enviar" : "Arrastrá archivos"}
            </span>
            {!dispositivoSeleccionado && (
              <span style={styles.dropHint}>← Seleccioná un dispositivo primero</span>
            )}
          </div>
        </div>

        {/* Transferencias (solo las del dispositivo seleccionado) */}
        {transferenciasDelDispositivo.length > 0 && (
          <div style={styles.transferList}>
            <span style={styles.sectionLabel}>TRANSFERENCIAS</span>
            {transferenciasDelDispositivo.map((t) => (
              <div key={t.id} style={styles.transferCard}>
                <div style={styles.transferHeader}>
                  <div style={styles.transferNameRow}>
                    <div
                      style={{
                        ...styles.transferDirIcon,
                        background: t.tipo === "recibiendo" ? "#22C55E22" : `${colors.accent}22`,
                        color: t.tipo === "recibiendo" ? "#22C55E" : colors.accent,
                      }}
                    >
                      {t.tipo === "recibiendo" ? "↓" : "↑"}
                    </div>
                    <span style={styles.transferName}>{t.nombre}</span>
                  </div>
                  <span style={styles.transferSpeed}>{t.velocidad}</span>
                </div>
                <div style={styles.progressBar}>
                  <div style={{ ...styles.progressFill, width: `${t.progreso}%` }} />
                </div>
                <div style={styles.transferFooter}>
                  <span style={styles.transferPct}>{t.progreso}%</span>
                  <span style={styles.transferTipo}>
                    {t.tipo === "recibiendo"
                      ? (t.estado === "completada" ? "✓ Recibido" : t.estado === "error" ? "✗ Error" : "↓ Recibiendo")
                      : (t.estado === "completada" ? "✓ Enviado" : t.estado === "error" ? "✗ Error" : "↑ Enviando")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* ── Modal Configuración ── */}
      {mostrarConfig && (
        <div style={styles.modalOverlay} onClick={() => setMostrarConfig(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h2 style={styles.modalTitle}>Configuración</h2>
            <div style={styles.formGroup}>
              <label style={styles.formLabel}>Alias del dispositivo</label>
              <input
                style={styles.input}
                value={aliasInput}
                onChange={(e) => setAliasInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && guardarAlias()}
                autoFocus
              />
            </div>
            <div style={styles.modalButtons}>
              <button style={styles.btnSecondary} onClick={() => setMostrarConfig(false)}>Cancelar</button>
              <button style={styles.btnPrimary} onClick={guardarAlias}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {mostrarAgregarIP && (
        <div style={styles.modalOverlay} onClick={() => setMostrarAgregarIP(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h2 style={styles.modalTitle}>Agregar dispositivo</h2>
            <div style={styles.formGroup}>
              <label style={styles.formLabel}>Alias</label>
              <input
                style={styles.input}
                value={aliasIPInput}
                onChange={(e) => setAliasIPInput(e.target.value)}
                placeholder="ej: PC de trabajo"
              />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.formLabel}>Dirección IP</label>
              <input
                style={styles.input}
                value={ipInput}
                onChange={(e) => setIpInput(e.target.value)}
                placeholder="ej: 192.168.0.50"
                onKeyDown={(e) => e.key === "Enter" && agregarIPManual()}
              />
            </div>
            <div style={styles.modalButtons}>
              <button style={styles.btnSecondary} onClick={() => setMostrarAgregarIP(false)}>Cancelar</button>
              <button style={styles.btnPrimary} onClick={agregarIPManual}>Agregar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Paleta (teal, como el LocalSend real) ────────────────────
const colors = {
  accent: "#2563EB",
};

// ─── Styles ──────────────────────────────────────────────────
const styles: Record<string, React.CSSProperties> = {
  root: {
    display: "flex",
    height: "100vh",
    background: "#0F1117",
    color: "#E8EAF0",
    fontFamily: "'Inter', system-ui, sans-serif",
    overflow: "hidden",
  },

  // Sidebar
  sidebar: {
    width: 260,
    background: "#1A1D27",
    borderRight: "1px solid #252836",
    display: "flex",
    flexDirection: "column",
    padding: "20px 0",
    flexShrink: 0,
  },
  logo: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "0 20px 20px",
    borderBottom: "1px solid #252836",
  },
  logoIcon: {
    width: 36,
    height: 36,
    background: "#0F1117",
    borderRadius: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontSize: 18,
    fontWeight: 600,
    letterSpacing: "-0.5px",
    color: "#E8EAF0",
  },
  nav: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 2,
    padding: "12px",
    borderBottom: "1px solid #252836",
  },
  navItemActive: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 12px",
    borderRadius: 8,
    background: `${colors.accent}22`,
    color: colors.accent,
    fontSize: 13,
    fontWeight: 600,
  },
  navItem: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 12px",
    borderRadius: 8,
    background: "transparent",
    border: "none",
    color: "#6B7280",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    textAlign: "left" as const,
  },
  statusCard: {
    margin: "12px 12px 0",
    background: "#0F1117",
    borderRadius: 10,
    padding: "12px 14px",
    border: "1px solid #252836",
  },
  statusRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  led: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    transition: "all 0.3s",
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: 500,
    color: "#6B7280",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  aliasText: {
    fontSize: 14,
    fontWeight: 600,
    color: "#E8EAF0",
  },
  sidebarSection: {
    flex: 1,
    padding: "16px 12px",
    overflowY: "auto" as const,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: 600,
    color: "#4B5563",
    letterSpacing: "0.1em",
    display: "block",
    marginBottom: 10,
  },
  emptyDevices: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: 10,
    padding: "24px 0",
  },
  radarDot: {
    width: 10,
    height: 10,
    borderRadius: "50%",
    background: colors.accent,
    boxShadow: `0 0 0 0 ${colors.accent}66`,
    animation: "pulse 2s infinite",
  },
  emptyText: {
    fontSize: 12,
    color: "#4B5563",
    textAlign: "center" as const,
  },
  agregarIPBtn: {
    width: "100%",
    background: "transparent",
    border: "1px dashed #252836",
    borderRadius: 8,
    color: "#4B5563",
    fontSize: 12,
    padding: "7px 0",
    cursor: "pointer",
    marginTop: 8,
  },
  deviceCard: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 10px",
    borderRadius: 10,
    cursor: "pointer",
    marginBottom: 6,
    transition: "background 0.15s",
    border: "1px solid transparent",
    background: "#20232F",
  },
  deviceCardActive: {
    background: `${colors.accent}18`,
    border: `1px solid ${colors.accent}55`,
  },
  deviceIcon: {
    color: colors.accent,
    flexShrink: 0,
    width: 32,
    height: 32,
    borderRadius: 8,
    background: "#0F1117",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  deviceInfo: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    gap: 4,
  },
  deviceAlias: {
    fontSize: 13,
    fontWeight: 600,
    color: "#E8EAF0",
  },
  badgeRow: {
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  badge: {
    fontSize: 10,
    fontWeight: 700,
    color: colors.accent,
    background: `${colors.accent}22`,
    borderRadius: 5,
    padding: "2px 6px",
  },
  badgeMuted: {
    fontSize: 10,
    color: "#6B7280",
    fontFamily: "'JetBrains Mono', monospace",
  },

  // Main
  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    padding: "32px",
    gap: 24,
    overflowY: "auto" as const,
  },
  mainHeader: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 4,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: 600,
    color: "#E8EAF0",
    margin: 0,
    letterSpacing: "-0.5px",
  },
  mainSub: {
    fontSize: 13,
    color: "#6B7280",
    margin: 0,
    fontFamily: "'JetBrains Mono', monospace",
  },
  dropZone: {
    flex: 1,
    minHeight: 280,
    border: "2px dashed #252836",
    borderRadius: 16,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    position: "relative" as const,
    transition: "all 0.2s",
    background: "#1A1D27",
    overflow: "hidden",
  },
  dropZoneReady: {
    borderColor: `${colors.accent}44`,
    background: "#151E1D",
  },
  dropZoneActive: {
    borderColor: colors.accent,
    background: "#0D1F1C",
    transform: "scale(1.005)",
  },
  dropRing: {
    position: "absolute" as const,
    width: 200,
    height: 200,
    borderRadius: "50%",
    border: "1px solid #252836",
    transition: "all 0.3s",
    opacity: 0.4,
  },
  dropRingActive: {
    borderColor: colors.accent,
    width: 280,
    height: 280,
    opacity: 0.2,
  },
  dropContent: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: 12,
    zIndex: 1,
  },
  dropIconWrap: {
    color: "#4B5563",
    transition: "all 0.2s",
  },
  dropIconActive: {
    color: colors.accent,
    transform: "scale(1.15)",
  },
  dropLabel: {
    fontSize: 16,
    fontWeight: 500,
    color: "#6B7280",
  },
  dropHint: {
    fontSize: 12,
    color: "#4B5563",
  },

  // Transferencias
  transferList: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 8,
  },
  transferCard: {
    background: "#1A1D27",
    border: "1px solid #252836",
    borderRadius: 10,
    padding: "14px 16px",
  },
  transferHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  transferName: {
    fontSize: 13,
    fontWeight: 500,
    color: "#E8EAF0",
  },
  transferNameRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  transferDirIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 12,
    fontWeight: 700,
    flexShrink: 0,
  },
  transferSpeed: {
    fontSize: 12,
    color: colors.accent,
    fontFamily: "'JetBrains Mono', monospace",
  },
  progressBar: {
    height: 4,
    background: "#252836",
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressFill: {
    height: "100%",
    background: `linear-gradient(90deg, ${colors.accent}, #5EEAD4)`,
    borderRadius: 2,
    transition: "width 0.3s",
  },
  transferFooter: {
    display: "flex",
    justifyContent: "space-between",
  },
  transferPct: {
    fontSize: 11,
    color: "#6B7280",
    fontFamily: "'JetBrains Mono', monospace",
  },
  transferTipo: {
    fontSize: 11,
    color: "#6B7280",
  },

  // Modal
  modalOverlay: {
    position: "fixed" as const,
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  modal: {
    background: "#1A1D27",
    border: "1px solid #252836",
    borderRadius: 14,
    padding: 28,
    width: 360,
    display: "flex",
    flexDirection: "column" as const,
    gap: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 600,
    color: "#E8EAF0",
    margin: 0,
  },
  formGroup: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 8,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: 500,
    color: "#6B7280",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  input: {
    background: "#0F1117",
    border: "1px solid #252836",
    borderRadius: 8,
    padding: "10px 12px",
    color: "#E8EAF0",
    fontSize: 14,
    outline: "none",
  },
  modalButtons: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
  },
  btnSecondary: {
    background: "transparent",
    border: "1px solid #252836",
    borderRadius: 8,
    padding: "8px 16px",
    color: "#6B7280",
    fontSize: 13,
    cursor: "pointer",
  },
  btnPrimary: {
    background: colors.accent,
    border: "none",
    borderRadius: 8,
    padding: "8px 16px",
    color: "#fff",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  toast: {
    position: "fixed" as const,
    top: 20,
    right: 20,
    zIndex: 200,
    background: "#1A1D27",
    border: "1px solid #252836",
    borderLeft: `3px solid ${colors.accent}`,
    borderRadius: 10,
    padding: "12px 16px",
    fontSize: 13,
    color: "#E8EAF0",
    display: "flex",
    alignItems: "center",
    gap: 8,
    maxWidth: 380,
    boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
    wordBreak: "break-all" as const,
  },
  toastDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    background: colors.accent,
    flexShrink: 0,
  },
};