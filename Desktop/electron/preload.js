const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("api", {
  ping: () => ipcRenderer.invoke("ping"),
  obtenerAlias: () => ipcRenderer.invoke("obtenerAlias"),
  guardarAlias: (alias) => ipcRenderer.invoke("guardarAlias", alias),
  obtenerDispositivos: () => ipcRenderer.invoke("obtenerDispositivos"),
  obtenerCarpeta: () => ipcRenderer.invoke("obtenerCarpeta"),
  guardarCarpeta: (ruta) => ipcRenderer.invoke("guardarCarpeta", ruta),
  agregarDispositivo: (dispositivo) => ipcRenderer.invoke("agregarDispositivo", dispositivo),
  getFilePath: (file) => webUtils.getPathForFile(file),
  enviarArchivo: (rutaArchivo, dispositivo, transferenciaId) =>
    ipcRenderer.invoke("enviarArchivo", rutaArchivo, dispositivo, transferenciaId),
  onProgresoEnvio: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on("progreso-envio", listener);
    return () => ipcRenderer.removeListener("progreso-envio", listener);
  },
  onArchivoRecibido: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on("archivo-recibido", listener);
    return () => ipcRenderer.removeListener("archivo-recibido", listener);
  },
});