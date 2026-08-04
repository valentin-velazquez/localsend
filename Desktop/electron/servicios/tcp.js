const http = require("http");
const fs = require("fs");
const path = require("path");
const configuracion = require("./configuracion");

const PUERTO = 53317;
let servidor = null;
let sesiones = {};

function iniciarTCP(onArchivoRecibido) {
  servidor = http.createServer((req, res) => {
    console.log(">>>", req.method, req.url);

    if (req.method === "GET" && req.url.startsWith("/api/localsend/v1/info")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        alias: configuracion.obtenerAlias(),
        version: "2.0",
        deviceModel: "PC",
        deviceType: "desktop",
        fingerprint: "desktop-fingerprint-123",
        port: PUERTO,
        protocol: "http",
        download: true,
      }));
      return;
    }

    if (req.method === "POST" && req.url.startsWith("/api/localsend/v2/prepare-upload")) {
      let body = "";
      req.on("data", (chunk) => { body += chunk.toString(); });
      req.on("end", () => {
        try {
          const datos = JSON.parse(body);
          console.log("prepare-upload recibido:", JSON.stringify(datos, null, 2));

          const files = {};
          for (const [fileId] of Object.entries(datos.files || {})) {
            files[fileId] = "token-" + fileId;
          }

          sesiones["sesion-1"] = { files: datos.files || {} };

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ sessionId: "sesion-1", files }));
        } catch (e) {
          console.error("Error parsing prepare-upload:", e);
          res.writeHead(400);
          res.end();
        }
      });
      return;
    }

    if (req.method === "POST" && req.url.startsWith("/api/localsend/v2/upload")) {
      const urlObj = new URL(req.url, `http://localhost`);
      const fileId = urlObj.searchParams.get("fileId");
      const sessionId = urlObj.searchParams.get("sessionId");

      const sesion = sesiones[sessionId];
      const nombreArchivo = sesion?.files?.[fileId]?.fileName || fileId || "archivo-recibido";

      const carpeta = configuracion.obtenerCarpeta();
      const rutaFinal = path.join(carpeta, nombreArchivo);

      const writeStream = fs.createWriteStream(rutaFinal);
      req.pipe(writeStream);

      writeStream.on("finish", () => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ mensaje: "ok" }));
        onArchivoRecibido({ nombre: nombreArchivo, ruta: rutaFinal });
        console.log("Archivo guardado:", rutaFinal);
      });

      writeStream.on("error", (err) => {
        console.error("Error al guardar archivo:", err);
        res.writeHead(500);
        res.end();
      });

      return;
    }

    res.writeHead(404);
    res.end();
  });

  servidor.listen(PUERTO, () => {
    console.log(`TCP/HTTP escuchando en puerto ${PUERTO}`);
  });
}

async function enviarArchivo(rutaArchivo, dispositivo) {
  const nombreArchivo = path.basename(rutaArchivo);
  const stat = fs.statSync(rutaArchivo);
  const tamano = stat.size;
  const fileId = "file-" + Date.now();

  const prepareBody = JSON.stringify({
    info: {
      alias: configuracion.obtenerAlias(),
      version: "2.0",
      deviceModel: "PC",
      deviceType: "desktop",
      fingerprint: "desktop-fingerprint-123",
      port: PUERTO,
      protocol: "http",
      download: true,
    },
    files: {
      [fileId]: {
        id: fileId,
        fileName: nombreArchivo,
        size: tamano,
        fileType: "application/octet-stream",
        sha256: null,
        preview: null,
      },
    },
  });

  const sessionId = await new Promise((resolve, reject) => {
    const req = http.request({
      hostname: dispositivo.ip,
      port: dispositivo.puerto,
      path: "/api/localsend/v2/prepare-upload",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(prepareBody),
      },
    }, (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          resolve(json.sessionId);
        } catch (e) {
          reject(new Error("Respuesta inválida del prepare-upload"));
        }
      });
    });
    req.on("error", reject);
    req.write(prepareBody);
    req.end();
  });

  await new Promise((resolve, reject) => {
    const req = http.request({
      hostname: dispositivo.ip,
      port: dispositivo.puerto,
      path: `/api/localsend/v2/upload?sessionId=${sessionId}&fileId=${fileId}&token=token-${fileId}`,
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": tamano,
      },
    }, (res) => {
      res.on("data", () => {});
      res.on("end", resolve);
    });
    req.on("error", reject);

    const readStream = fs.createReadStream(rutaArchivo);
    readStream.pipe(req);
  });

  return { ok: true, nombre: nombreArchivo };
}

function cerrarTCP() {
  if (servidor) {
    servidor.close();
    servidor = null;
  }
}

module.exports = { iniciarTCP, cerrarTCP, enviarArchivo };