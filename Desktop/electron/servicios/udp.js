const dgram = require("dgram");
const os = require("os");

const PUERTO = 53317;
let socket = null;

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

function iniciarUDP(alias, onDispositivoEncontrado) {
  socket = dgram.createSocket("udp4");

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

  socket.bind(PUERTO, () => {
    socket.setBroadcast(true);
    console.log(`UDP escuchando en ${obtenerIP()}:${PUERTO}`);
    anunciar(alias);
    setInterval(() => anunciar(alias), 5000);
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
  if (socket) {
    socket.close();
    socket = null;
  }
}

module.exports = { iniciarUDP, cerrarUDP };