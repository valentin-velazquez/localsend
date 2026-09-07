import { Buffer } from "buffer";
import TcpSocket from "react-native-tcp-socket";
import { Alert } from "react-native";
import { File, Paths } from "expo-file-system";

const PORT = 53317;

let server: any = null;

// Estado de cada sesión de transferencia mientras dura el handshake
interface PendingSession {
  fileName: string;
  fileId: string;
  size: number;
  fromAlias: string;
  accepted: boolean | null; // null = esperando que el usuario responda
}

const sessions = new Map<string, PendingSession>();

function generarSessionId() {
  return "sesion-" + Date.now();
}

// Si ya existe un archivo con ese nombre en Paths.document, prueba
// "nombre (1).ext", "nombre (2).ext", etc. hasta encontrar uno libre.
function resolverNombreDisponible(nombreArchivo: string): string {
  const punto = nombreArchivo.lastIndexOf(".");
  const base = punto > 0 ? nombreArchivo.slice(0, punto) : nombreArchivo;
  const ext = punto > 0 ? nombreArchivo.slice(punto) : "";

  let candidato = nombreArchivo;
  let contador = 1;
  while (new File(Paths.document, candidato).exists) {
    candidato = `${base} (${contador})${ext}`;
    contador++;
  }
  return candidato;
}

function enviarJson(socket: any, status: number, data: any) {
  const body = JSON.stringify(data);
  const respuesta =
    `HTTP/1.1 ${status} ${status === 200 ? "OK" : "Error"}\r\n` +
    "Content-Type: application/json\r\n" +
    `Content-Length: ${body.length}\r\n` +
    "Connection: close\r\n\r\n" +
    body;

  // 
  socket.end(respuesta);
}

async function manejarPrepareUpload(socket: any, body: Buffer) {
  let json: any;
  try {
    json = JSON.parse(body.toString("utf8"));
  } catch (err) {
    console.error(
      "JSON inválido en prepare-upload. Primeros 200 caracteres recibidos:",
      body.toString("utf8").slice(0, 200)
    );
    enviarJson(socket, 400, { error: "JSON inválido" });
    return;
  }

  const alias = json.info?.alias ?? "Dispositivo desconocido";
  const archivos = Object.values(json.files ?? {}) as any[];
  const primerArchivo = archivos[0];

  if (!primerArchivo) {
    enviarJson(socket, 400, { error: "Sin archivos" });
    return;
  }

  const sessionId = generarSessionId();
  sessions.set(sessionId, {
    fileName: primerArchivo.fileName,
    fileId: primerArchivo.id,
    size: primerArchivo.size,
    fromAlias: alias,
    accepted: null,
  });

  // La conexión queda "colgada" hasta que el usuario responda el Alert.
  Alert.alert(
    "Transferencia entrante",
    `${alias} quiere enviarte "${primerArchivo.fileName}"`,
    [
      {
        text: "Rechazar",
        style: "cancel",
        onPress: () => {
          const s = sessions.get(sessionId);
          if (s) s.accepted = false;
          enviarJson(socket, 403, { error: "Transferencia rechazada" });
        },
      },
      {
        text: "Aceptar",
        onPress: () => {
          const s = sessions.get(sessionId);
          if (s) s.accepted = true;
          enviarJson(socket, 200, { sessionId });
        },
      },
    ],
    { cancelable: false }
  );
}

export function iniciarServidor() {
  if (server) return;

  server = TcpSocket.createServer((socket) => {
    // Estado del parser por conexión
    let estado: "headers" | "body-buffered" | "body-streaming" = "headers";
    let chunksHeader: Buffer[] = [];
    let method = "";
    let path = "";
    let headers: Record<string, string> = {};
    let contentLength = 0;

    // Solo se usa para requests chicos (JSON, como prepare-upload)
    let bodyBuffer: Buffer[] = [];

    // Solo se usa para el streaming del /upload
    let fileHandle: any = null;
    let sessionIdActual = "";
    let bytesRecibidos = 0;

    function cerrarHandleSiHaceFalta() {
      if (fileHandle) {
        try {
          fileHandle.close();
        } catch (e) {
          console.log("Error cerrando file handle:", e);
        }
        fileHandle = null;
      }
    }

    function procesarChunkStreaming(chunk: Buffer) {
      if (chunk.length === 0) return;

      const faltan = contentLength - bytesRecibidos;
      const aEscribir = chunk.length > faltan ? chunk.slice(0, faltan) : chunk;

      try {
        fileHandle.writeBytes(new Uint8Array(aEscribir));
      } catch (err) {
        console.error("Error escribiendo chunk al disco:", err);
        cerrarHandleSiHaceFalta();
        sessions.delete(sessionIdActual);
        enviarJson(socket, 500, { error: "No se pudo guardar el archivo" });
        return;
      }

      bytesRecibidos += aEscribir.length;

      if (bytesRecibidos >= contentLength) {
        cerrarHandleSiHaceFalta();
        sessions.delete(sessionIdActual);
        console.log("Archivo guardado por streaming, bytes:", bytesRecibidos);
        enviarJson(socket, 200, { ok: true });
      }
    }

    function manejarRequestChico(metodoReq: string, pathReq: string, body: Buffer) {
      console.log("Request:", metodoReq, pathReq);

      if (pathReq.startsWith("/api/localsend/v2/prepare-upload") && metodoReq === "POST") {
        manejarPrepareUpload(socket, body);
        return;
      }

      enviarJson(socket, 404, { error: "Ruta no encontrada" });
    }

    function chequearBodyBufferCompleto() {
      const total = Buffer.concat(bodyBuffer);
      if (total.length >= contentLength) {
        const body = total.slice(0, contentLength);
        const metodoActual = method;
        const pathActual = path;

        // Reset ANTES de despachar: si esta conexión recibe otro request más
        // adelante (keep-alive), tiene que arrancar de cero parseando headers,
        // no seguir apilando bytes en este mismo bodyBuffer para siempre.
        estado = "headers";
        chunksHeader = [];
        bodyBuffer = [];
        contentLength = 0;

        manejarRequestChico(metodoActual, pathActual, body);
      }
    }

    function comenzarUploadStreaming(sessionId: string, restoDelChunk: Buffer) {
      const session = sessions.get(sessionId);

      if (!session || session.accepted !== true) {
        enviarJson(socket, 403, { error: "Sesión no aceptada o inexistente" });
        return;
      }

      try {
        const nombreFinal = resolverNombreDisponible(session.fileName);
        const destino = new File(Paths.document, nombreFinal);
        destino.create();
        fileHandle = destino.open();
      } catch (err) {
        console.error("No se pudo abrir el archivo para escritura:", err);
        enviarJson(socket, 500, { error: "No se pudo guardar el archivo" });
        return;
      }

      sessionIdActual = sessionId;
      estado = "body-streaming";
      bytesRecibidos = 0;

      if (restoDelChunk.length > 0) {
        procesarChunkStreaming(restoDelChunk);
      }
    }

    socket.on("data", (data: string | Buffer) => {
      const chunk = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data as any);

      if (estado === "headers") {
        chunksHeader.push(chunk);
        const total = Buffer.concat(chunksHeader);
        const headerEnd = total.indexOf("\r\n\r\n");
        if (headerEnd === -1) return; // headers todavía incompletos

        const headerText = total.toString("utf8", 0, headerEnd);
        const lineas = headerText.split("\r\n");
        const [m, p] = lineas[0].split(" ");
        method = m;
        path = p;

        headers = {};
        for (let i = 1; i < lineas.length; i++) {
          const idx = lineas[i].indexOf(":");
          if (idx === -1) continue;
          const key = lineas[i].slice(0, idx).trim().toLowerCase();
          const value = lineas[i].slice(idx + 1).trim();
          headers[key] = value;
        }

        contentLength = parseInt(headers["content-length"] ?? "0", 10) || 0;
        const restoDelChunk = total.slice(headerEnd + 4);
        chunksHeader = [];

        if (path.startsWith("/api/localsend/v2/upload") && method === "POST") {
          const url = new URL(path, "http://localhost");
          const sessionId = url.searchParams.get("sessionId") ?? "";
          comenzarUploadStreaming(sessionId, restoDelChunk);
          return;
        }

        // Rutas chicas: seguimos bufferizando en memoria (JSON, no hay riesgo de RAM)
        estado = "body-buffered";
        bodyBuffer = [];
        if (restoDelChunk.length > 0) {
          bodyBuffer.push(restoDelChunk);
          chequearBodyBufferCompleto();
        }
        return;
      }

      if (estado === "body-streaming") {
        procesarChunkStreaming(chunk);
        return;
      }

      if (estado === "body-buffered") {
        bodyBuffer.push(chunk);
        chequearBodyBufferCompleto();
        return;
      }
    });

    socket.on("close", () => {
      cerrarHandleSiHaceFalta();
      console.log("Cliente desconectado");
    });

    socket.on("error", (err: any) => {
      cerrarHandleSiHaceFalta();
      console.log(err);
    });
  });

  server.listen({ host: "0.0.0.0", port: PORT }, () => {
    console.log(`Servidor HTTP escuchando en ${PORT}`);
  });
}