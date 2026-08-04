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
}

// ─── Icons ───────────────────────────────────────────────────
const IconPC = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2" y="3" width="20" height="14" rx="2"/>
    <path d="M8 21h8M12 17v4"/>
  </svg>
);

const IconPhone = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="5" y="2" width="14" height="20" rx="2"/>
    <circle cx="12" cy="18" r="1" fill="currentColor"/>
  </svg>
);

const IconLaptop = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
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

const IconSettings = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>
);

// ─── Device Icon selector ─────────────────────────────────────
function DeviceIcon({ alias }: { alias: string }) {
  const a = alias.toLowerCase();
  if (a.includes("phone") || a.includes("android") || a.includes("iphone") || a.includes("samsung") || a.includes("pixel"))
    return <IconPhone />;
  if (a.includes("laptop") || a.includes("macbook") || a.includes("notebook"))
    return <IconLaptop />;
  return <IconPC />;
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
  const [mostrarIPde, setMostrarIPde] = useState<string | null>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const [mostrarAgregarIP, setMostrarAgregarIP] = useState(false);
  const [ipInput, setIpInput] = useState("");
  const [aliasIPInput, setAliasIPInput] = useState("");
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
  console.log("ruta:", rutaArchivo);
  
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
    }]);

    try {
      await window.api.enviarArchivo(rutaArchivo, dispositivoSeleccionado);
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

  return (
    <div style={styles.root}>
      {/* ── Sidebar ── */}
      <aside style={styles.sidebar}>
        <div style={styles.logo}>
          <div style={styles.logoIcon}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4D9EFF" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/>
              <path d="M2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
          </div>
          <span style={styles.logoText}>Droply</span>
        </div>

        <div style={styles.statusCard}>
          <div style={styles.statusRow}>
            <div style={{ ...styles.led, background: servidorActivo ? "#22C55E" : "#EF4444", boxShadow: servidorActivo ? "0 0 8px #22C55E" : "0 0 8px #EF4444" }} />
            <span style={styles.statusLabel}>{servidorActivo ? "Escuchando" : "Inactivo"}</span>
          </div>
          <div style={styles.aliasRow}>
            <span style={styles.aliasText}>{alias}</span>
          </div>
        </div>

        <div style={styles.sidebarSection}>
          <span style={styles.sectionLabel}>DISPOSITIVOS</span>
          {dispositivos.length === 0 ? (
            <div style={styles.emptyDevices}>
              <div style={styles.radarDot} />
              <span style={styles.emptyText}>Buscando en la red...</span>
            </div>
          ) : (
            dispositivos.map((d) => (
              <div
                key={d.ip}
                style={{
                  ...styles.deviceCard,
                  ...(dispositivoSeleccionado?.ip === d.ip ? styles.deviceCardActive : {}),
                }}
                onClick={() => setDispositivoSeleccionado(d)}
                onMouseEnter={() => setMostrarIPde(d.ip)}
                onMouseLeave={() => setMostrarIPde(null)}
              >
                <div style={styles.deviceIcon}>
                  <DeviceIcon alias={d.alias} />
                </div>
                <div style={styles.deviceInfo}>
                  <span style={styles.deviceAlias}>{d.alias}</span>
                  {mostrarIPde === d.ip && (
                    <span style={styles.deviceIP}>{d.ip}</span>
                  )}
                </div>
                {dispositivoSeleccionado?.ip === d.ip && (
                  <div style={styles.deviceSelected} />
                )}
              </div>
            ))
          )}
        </div>
<button
  style={styles.agregarIPBtn}
  onClick={() => setMostrarAgregarIP(true)}
>
  + IP manual
</button>
        <div style={styles.sidebarBottom}>
          <button style={styles.configBtn} onClick={() => setMostrarConfig(true)}>
            <IconSettings />
            <span>Configuración</span>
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

        {/* Transferencias */}
        {transferencias.length > 0 && (
          <div style={styles.transferList}>
            <span style={styles.sectionLabel}>TRANSFERENCIAS</span>
            {transferencias.map((t) => (
              <div key={t.id} style={styles.transferCard}>
                <div style={styles.transferHeader}>
                  <span style={styles.transferName}>{t.nombre}</span>
                  <span style={styles.transferSpeed}>{t.velocidad}</span>
                </div>
                <div style={styles.progressBar}>
                  <div style={{ ...styles.progressFill, width: `${t.progreso}%` }} />
                </div>
                <div style={styles.transferFooter}>
                  <span style={styles.transferPct}>{t.progreso}%</span>
                  <span style={styles.transferTipo}>{t.tipo === "recibiendo" ? "↓ Recibiendo" : "↑ Enviando"}</span>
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
    width: 240,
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
  statusCard: {
    margin: "16px 12px",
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
  aliasRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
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
    background: "#4D9EFF",
    boxShadow: "0 0 0 0 rgba(77, 158, 255, 0.4)",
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
    borderRadius: 8,
    cursor: "pointer",
    marginBottom: 4,
    transition: "background 0.15s",
    position: "relative" as const,
    border: "1px solid transparent",
  },
  deviceCardActive: {
    background: "#0F1117",
    border: "1px solid #4D9EFF33",
  },
  deviceIcon: {
    color: "#4D9EFF",
    flexShrink: 0,
  },
  deviceInfo: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    gap: 2,
  },
  deviceAlias: {
    fontSize: 13,
    fontWeight: 500,
    color: "#E8EAF0",
  },
  deviceIP: {
    fontSize: 11,
    color: "#6B7280",
    fontFamily: "'JetBrains Mono', monospace",
  },
  deviceSelected: {
    width: 6,
    height: 6,
    borderRadius: "50%",
    background: "#4D9EFF",
  },
  sidebarBottom: {
    padding: "12px",
    borderTop: "1px solid #252836",
  },
  configBtn: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    background: "transparent",
    border: "none",
    color: "#6B7280",
    cursor: "pointer",
    padding: "8px 10px",
    borderRadius: 8,
    fontSize: 13,
    transition: "all 0.15s",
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
    borderColor: "#4D9EFF44",
    background: "#1A1D2F",
  },
  dropZoneActive: {
    borderColor: "#4D9EFF",
    background: "#0D1929",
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
    borderColor: "#4D9EFF",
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
    color: "#4D9EFF",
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
  transferSpeed: {
    fontSize: 12,
    color: "#4D9EFF",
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
    background: "linear-gradient(90deg, #4D9EFF, #818CF8)",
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
    background: "#4D9EFF",
    border: "none",
    borderRadius: 8,
    padding: "8px 16px",
    color: "#fff",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
};