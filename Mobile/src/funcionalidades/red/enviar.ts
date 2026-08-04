import { File } from "expo-file-system";


export async function prepararEnvio(
  archivo: any,
  dispositivo: any,
  alias: string
) {
  const fileId = "file-" + Date.now();

  const body = {
    info: {
      alias,
      version: "2.0",
      deviceModel: "Android",
      deviceType: "mobile",
      fingerprint: "mobile-fingerprint-123",
      port: 53317,
      protocol: "http",
      download: true,
    },
    files: {
      [fileId]: {
        id: fileId,
        fileName: archivo.name,
        size: archivo.size,
        fileType: archivo.mimeType ?? "application/octet-stream",
        sha256: null,
        preview: null,
      },
    },
  };

  const respuesta = await fetch(
    `http://${dispositivo.ip}:${dispositivo.port}/api/localsend/v2/prepare-upload`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  const json = await respuesta.json();

return {
  sessionId: json.sessionId,
  fileId,
};
}

export async function subirArchivo(
  archivo: any,
  dispositivo: any,
  sessionId: string,
  fileId: string
) {
  const file = new File(archivo.uri);

  const buffer = await file.arrayBuffer();

  const respuesta = await fetch(
    `http://${dispositivo.ip}:${dispositivo.port}/api/localsend/v2/upload?sessionId=${sessionId}&fileId=${fileId}&token=token-${fileId}`,
    {
      method: "POST",
      headers: {
        "Content-Type": archivo.mimeType ?? "application/octet-stream",
        "Content-Length": buffer.byteLength.toString(),
      },
      body: buffer,
    }
  );

  if (!respuesta.ok) {
    throw new Error(`Error al subir archivo: ${respuesta.status}`);
  }

  console.log("Archivo enviado correctamente");
}