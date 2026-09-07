const http = require("http");
const fs = require("fs");
const path = require("path");
const { dialog } = require("electron");
const configuracion = require("./configuracion");

const PUERTO = 53317;
let servidor = null;
let sesiones = {};

// Si "carpeta/nombreArchivo" ya existe, prueba "nombre (1).ext", "nombre (2).ext",
// etc. hasta encontrar uno libre, nunca pisa un archivo existente.
function resolverNombreDisponible(carpeta, nombreArchivo) {
  const ext = path.extname(nombreArchivo);
  const base = path.basename(nombreArchivo, ext);
  let candidato = nombreArchivo;
  let contador = 1;
  while (fs.existsSync(path.join(carpeta, candidato))) {
    candidato = `${base} (${contador})${ext}`;
    contador++;
  }
  return candidato;
}

function iniciarTCP(onArchivoRecibido, ventana) {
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
      req.on("end", async () => {
        try {
          const datos = JSON.parse(body);
          console.log("prepare-upload recibido:", JSON.stringify(datos, null, 2));

          const alias = datos.info?.alias ?? "Dispositivo desconocido";
          const archivos = Object.values(datos.files || {});
          const primerArchivo = archivos[0];

          if (!primerArchivo) {
            res.writeHead(400);
            res.end();
            return;
          }

          const { response } = await dialog.showMessageBox(ventana, {
            type: "question",
            buttons: ["Rechazar", "Aceptar"],
            defaultId: 1,
            cancelId: 0,
            title: "Transferencia entrante",
            message: `${alias} quiere enviarte "${primerArchivo.fileName}"`,
          });

          const aceptado = response === 1; // índice 1 = "Aceptar"

          if (!aceptado) {
            res.writeHead(403, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Transferencia rechazada" }));
            return;
          }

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
      const nombreFinal = resolverNombreDisponible(carpeta, nombreArchivo);
      const rutaFinal = path.join(carpeta, nombreFinal);

      const writeStream = fs.createWriteStream(rutaFinal);
      req.pipe(writeStream);

      writeStream.on("finish", () => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ mensaje: "ok" }));
        onArchivoRecibido({ nombre: nombreFinal, ruta: rutaFinal });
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

async function enviarArchivo(rutaArchivo, dispositivo, onProgress) {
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

    let enviados = 0;
    let ultimoPorcentaje = -1;
    readStream.on("data", (chunk) => {
      enviados += chunk.length;
      if (onProgress) {
        const porcentaje = Math.min(99, Math.floor((enviados / tamano) * 100));
        if (porcentaje !== ultimoPorcentaje) {
          ultimoPorcentaje = porcentaje;
          onProgress(porcentaje, 100);
        }
      }
    });

    readStream.pipe(req);
  });

  // Acá SÍ es la confirmación real: la promesa de arriba solo se resuelve
  // cuando llegó la respuesta completa del otro lado. Recién ahora es
  // honesto mostrar 100%.
  if (onProgress) {
    onProgress(100, 100);
  }

  return { ok: true, nombre: nombreArchivo };
}

function cerrarTCP() {
  if (servidor) {
    servidor.close();
    servidor = null;
  }
}

module.exports = { iniciarTCP, cerrarTCP, enviarArchivo };