# LocalSend

Aplicación para transferir archivos entre PC y celular de forma rápida, sin necesidad de cables ni conexión a internet. Los dispositivos se descubren automáticamente cuando están en la misma red local (WiFi).

## ¿Qué problema resuelve?

Pasar archivos entre computadora y celular suele requerir cable USB, subir el archivo a la nube, o mandarlo por alguna app de mensajería (con pérdida de calidad en el caso de imágenes/videos). LocalSend permite hacerlo directo, dentro de la misma red, sin depender de internet ni de servicios externos.

## Tecnologías

**Desktop**
- Electron
- React
- Vite

**Mobile**
- React Native (Expo SDK 54)

**Comunicación entre dispositivos**
- Descubrimiento automático de dispositivos en la red vía **UDP broadcast**
- Transferencia de archivos vía **WebSocket / HTTP**

## Cómo funciona

1. La app (desktop o mobile) escanea la red local mediante UDP broadcast para detectar otros dispositivos con LocalSend abierto.
2. Al encontrar un dispositivo, se establece una conexión directa (WebSocket/HTTP) para el envío del archivo.
3. El archivo se transfiere directamente entre los dispositivos, sin pasar por ningún servidor externo.

## Instalación y uso

### Desktop
```bash
cd Desktop
npm install
npm run dev
```

### Mobile
```bash
cd Mobile
npm install
npx expo start
```

## Estado del proyecto

Proyecto personal, desarrollado como práctica de comunicación entre dispositivos en red local y desarrollo multiplataforma (desktop + mobile).
