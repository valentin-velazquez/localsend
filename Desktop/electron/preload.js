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
  enviarArchivo: (rutaArchivo, dispositivo) => ipcRenderer.invoke("enviarArchivo", rutaArchivo, dispositivo),
});