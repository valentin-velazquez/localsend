import dgram from 'react-native-udp';

// Puerto estándar usado por LocalSend
const DISCOVERY_PORT = 53317;
const BROADCAST_ADDR = '255.255.255.255';
const ANNOUNCE_INTERVAL_MS = 5000;
const DEVICE_TIMEOUT_MS = 15000;

export interface DiscoveredDevice {
  alias: string;
  ip: string;
  port: number;
  fingerprint: string;
  deviceType?: string;
  lastSeen: number;
}

interface AnnounceMessage {
  alias: string;
  fingerprint: string;
  port: number;
  deviceType?: string;
  announce?: boolean;
}

export interface UdpDiscoveryConfig {
  alias: string;
  fingerprint: string;
  httpPort: number;
  deviceType?: string;
  onDeviceFound?: (device: DiscoveredDevice) => void;
  onDeviceLost?: (fingerprint: string) => void;
}

class UdpDiscovery {
  private socket: ReturnType<typeof dgram.createSocket> | null = null;
  private announceTimer: ReturnType<typeof setInterval> | null = null;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private devices = new Map<string, DiscoveredDevice>();
  private config: UdpDiscoveryConfig | null = null;

  get isRunning() {
    return this.socket !== null;
  }

  getDevices(): DiscoveredDevice[] {
    return Array.from(this.devices.values());
  }

  start(config: UdpDiscoveryConfig) {
    if (this.socket) {
      console.warn('[UDP] Ya está corriendo, llamá a stop() primero');
      return;
    }

    this.config = config;
    const socket = dgram.createSocket({ type: 'udp4', reusePort: true });

    socket.on('error', (err: Error) => {
      console.warn('[UDP] Error de socket:', err);
    });

    socket.on('message', (msg: Uint8Array, rinfo: { address: string }) => {
      this.handleMessage(msg, rinfo);
    });

    socket.bind(DISCOVERY_PORT, () => {
      try {
        socket.setBroadcast(true);
      } catch (err) {
        console.warn('[UDP] No se pudo habilitar broadcast:', err);
      }

      this.sendAnnounce();
      this.announceTimer = setInterval(() => this.sendAnnounce(), ANNOUNCE_INTERVAL_MS);
      this.cleanupTimer = setInterval(() => this.cleanupStaleDevices(), 5000);
    });

    this.socket = socket;
  }

  stop() {
    if (this.announceTimer) {
      clearInterval(this.announceTimer);
      this.announceTimer = null;
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.devices.clear();
    this.config = null;
  }

  private sendAnnounce() {
    if (!this.socket || !this.config) return;

    const message: AnnounceMessage = {
      alias: this.config.alias,
      fingerprint: this.config.fingerprint,
      port: this.config.httpPort,
      deviceType: this.config.deviceType ?? 'mobile',
      announce: true,
    };

    const payload = JSON.stringify(message);

    this.socket.send(
  payload,
  0,
  payload.length,
  DISCOVERY_PORT,
  BROADCAST_ADDR,
  (error?: Error) => {
    if (error) console.warn('[UDP] Error al enviar announce:', error);
  }
);
  }

  private handleMessage(msg: Uint8Array, rinfo: { address: string }) {
    if (!this.config) return;

    try {
      const data: AnnounceMessage = JSON.parse(msg.toString());

      // Ignorar nuestros propios mensajes
      if (data.fingerprint === this.config.fingerprint) return;

      const device: DiscoveredDevice = {
        alias: data.alias,
        ip: rinfo.address,
        port: data.port,
        fingerprint: data.fingerprint,
        deviceType: data.deviceType,
        lastSeen: Date.now(),
      };

      const isNew = !this.devices.has(data.fingerprint);
      this.devices.set(data.fingerprint, device);

      if (isNew) {
        this.config.onDeviceFound?.(device);
      }
    } catch {
      // mensaje no es JSON válido, lo ignoramos
    }
  }

  private cleanupStaleDevices() {
    const now = Date.now();
    for (const [fingerprint, device] of this.devices.entries()) {
      if (now - device.lastSeen > DEVICE_TIMEOUT_MS) {
        this.devices.delete(fingerprint);
        this.config?.onDeviceLost?.(fingerprint);
      }
    }
  }
}

// Instancia única para usar en toda la app
export const udpDiscovery = new UdpDiscovery();