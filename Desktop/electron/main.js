const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const configuracion = require("./servicios/configuracion");
const { iniciarUDP, cerrarUDP } = require("./servicios/udp");
const { iniciarTCP, cerrarTCP, enviarArchivo } = require("./servicios/tcp");

let dispositivos = [];
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadURL("http://localhost:5173");
}

app.whenReady().then(() => {
  createWindow();

  const alias = configuracion.obtenerAlias();

  iniciarUDP(
    alias,
    (dispositivo) => {
      const existe = dispositivos.find(d => d.ip === dispositivo.ip);
      if (!existe) {
        dispositivos.push(dispositivo);
        console.log("Dispositivo encontrado:", dispositivo);
      }
    },
    (ip) => {
      dispositivos = dispositivos.filter(d => d.ip !== ip);
      console.log("Dispositivo perdido:", ip);
    }
  );

  iniciarTCP((archivo) => {
    console.log("Archivo recibido:", archivo);
    if (mainWindow) {
      mainWindow.webContents.send("archivo-recibido", archivo);
    }
  }, mainWindow);
});

app.on("will-quit", () => {
  cerrarUDP();
  cerrarTCP();
});

ipcMain.handle("ping", () => "pong desde Main");
ipcMain.handle("obtenerAlias", () => configuracion.obtenerAlias());
ipcMain.handle("guardarAlias", (_, alias) => configuracion.guardarAlias(alias));
ipcMain.handle("obtenerCarpeta", () => configuracion.obtenerCarpeta());
ipcMain.handle("guardarCarpeta", (_, ruta) => configuracion.guardarCarpeta(ruta));
ipcMain.handle("obtenerDispositivos", () => dispositivos);
ipcMain.handle("agregarDispositivo", (_, dispositivo) => {
  const existe = dispositivos.find(d => d.ip === dispositivo.ip);
  if (!existe) {
    dispositivos.push(dispositivo);
  }
});
ipcMain.handle("enviarArchivo", async (_, rutaArchivo, dispositivo, transferenciaId) => {
  return await enviarArchivo(rutaArchivo, dispositivo, (enviados, total) => {
    if (mainWindow) {
      mainWindow.webContents.send("progreso-envio", { transferenciaId, enviados, total });
    }
  });
});