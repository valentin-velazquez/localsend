const dgram = require("dgram");
const os = require("os");

const PUERTO = 53317;
const TTL_MS = 12000; // si no se escucha a alguien en 12s (2-3 anuncios seguidos perdidos), se considera desconectado
const CHEQUEO_MS = 3000;

let socket = null;
let intervalos = [];

function obtenerIP() {
  const interfaces = os.networkInterfaces();
  for (const nombre in interfaces) {
    for (const iface of interfaces[nombre]) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return "127.0.0.1";
}

function iniciarUDP(alias, onDispositivoEncontrado, onDispositivoPerdido) {
  socket = dgram.createSocket("udp4");

  // Última vez que se escuchó un anuncio de cada IP
  const vistos = new Map();

  function marcarVisto(ip) {
    vistos.set(ip, Date.now());
  }

  socket.on("error", (err) => {
    console.error("UDP error:", err);
    socket.close();
  });

  socket.on("message", (msg, info) => {
    if (info.address === obtenerIP()) return;
    console.log("UDP de", info.address, ":", msg.toString());
    try {
      const datos = JSON.parse(msg.toString());

      if (datos.tipo === "anuncio") {
        marcarVisto(info.address);
        onDispositivoEncontrado({
          alias: datos.alias,
          ip: info.address,
          puerto: PUERTO,
        });
        const respuesta = Buffer.from(JSON.stringify({ tipo: "anuncio", alias }));
        socket.send(respuesta, info.port, info.address);
        return;
      }

      if (datos.alias && datos.deviceType) {
        marcarVisto(info.address);
        onDispositivoEncontrado({
          alias: datos.alias,
          ip: info.address,
          puerto: datos.wsPort || datos.port || PUERTO,
        });
        return;
      }

    } catch (e) {
      // mensaje no válido, ignorar
    }
  });
//53317
  socket.bind(PUERTO, () => {
    socket.setBroadcast(true);
    console.log(`UDP escuchando en ${obtenerIP()}:${PUERTO}`);
    anunciar(alias);

    const idAnuncio = setInterval(() => anunciar(alias), 5000);

    // Revisa periódicamente quién dejó de anunciarse y avisa que se perdió
    const idChequeo = setInterval(() => {
      const ahora = Date.now();
      for (const [ip, ultimaVez] of vistos.entries()) {
        if (ahora - ultimaVez > TTL_MS) {
          vistos.delete(ip);
          console.log("UDP: dispositivo perdido:", ip);
          if (onDispositivoPerdido) onDispositivoPerdido(ip);
        }
      }
    }, CHEQUEO_MS);

    intervalos.push(idAnuncio, idChequeo);
  });
}

function anunciar(alias) {
  if (!socket) return;
  const mensaje = Buffer.from(JSON.stringify({
    alias: alias,
    version: "2.0",
    deviceModel: "PC",
    deviceType: "desktop",
    fingerprint: "desktop-fingerprint-123",
    port: PUERTO,
    protocol: "http",
    download: true,
  }));
  socket.send(mensaje, PUERTO, "255.255.255.255", (err) => {
    if (err) console.error("Error al anunciar:", err);
  });
}

function cerrarUDP() {
  intervalos.forEach(clearInterval);
  intervalos = [];
  if (socket) {
    socket.close();
    socket = null;
  }
}

module.exports = { iniciarUDP, cerrarUDP };