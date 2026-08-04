import { seleccionarArchivo } from "@/funcionalidades/archivos/selector";
import { prepararEnvio, subirArchivo } from "@/funcionalidades/red/enviar";
import { iniciarServidor } from "@/funcionalidades/red/httpServer";
import { DiscoveredDevice, udpDiscovery } from "@/funcionalidades/red/udp";
import { Dispositivo } from "@/tipos/dispositivos";
import * as Crypto from "expo-crypto";
import { useState } from "react";
import { Button, FlatList, NativeModules, Text, View } from "react-native";



export default function HomeScreen() {
const [mensaje, setMensaje] = useState("Sin conectar");
const [dispositivos, setDispositivos] = useState<Dispositivo[]>([]);
const [buscando, setBuscando] = useState(false);
const [seleccionado, setSeleccionado] = useState<Dispositivo | null>(null);
const [archivo, setArchivo] = useState<any>(null);
const [dispositivosUdp, setDispositivosUdp] = useState<DiscoveredDevice[]>([]);
const [udpActivo, setUdpActivo] = useState(false);
const {HttpServer} = NativeModules;
console.log(NativeModules.HttpServer);


   





async function probarSelector() {
  const seleccionado = await seleccionarArchivo();
  if (!seleccionado) {
    return;
  }
  setArchivo(seleccionado);
  console.log(seleccionado);
}

async function probarPrepareUpload() {

  if (!archivo) {
    console.log("Seleccioná un archivo primero");
    return;
  }

  if (!seleccionado) {
    console.log("Seleccioná un dispositivo primero");
    return;
  }

  try {
  const { sessionId, fileId } = await prepararEnvio(
    archivo,
    seleccionado,
    "Mi Celular"
  );

  console.log("Session:", sessionId);

  await subirArchivo(
    archivo,
    seleccionado,
    sessionId,
    fileId
  );

  console.log("Archivo enviado");
} catch (e) {
  console.error(e);
}
}

// --- Prueba de descubrimiento UDP con react-native-udp ---
function probarUdp() {
  if (udpActivo) {
    udpDiscovery.stop();
    setUdpActivo(false);
    setDispositivosUdp([]);
    console.log("[UDP] Detenido");
    return;
  }

  udpDiscovery.start({
    alias: "Mi Celular",
    fingerprint: Crypto.randomUUID(),
    httpPort: 53317,
    deviceType: "mobile",
    onDeviceFound: (device) => {
      console.log("[UDP] Encontrado:", device.alias, device.ip);
      setDispositivosUdp(udpDiscovery.getDevices());
    },
    onDeviceLost: (fingerprint) => {
      console.log("[UDP] Perdido:", fingerprint);
      setDispositivosUdp(udpDiscovery.getDevices());
    },
  });

  setUdpActivo(true);
  console.log("[UDP] Iniciado, escuchando en puerto 53317");
}

return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Text style={{color: "white"}}>{mensaje}</Text>


<Button
  title="Seleccionar archivo"
  onPress={probarSelector}
/>
<Button
title="probar envio"
onPress={probarPrepareUpload}
/>

<Button
  title={udpActivo ? "Detener UDP" : "Probar UDP"}
  onPress={probarUdp}
/>

<Button
title="Probar server"
onPress={iniciarServidor}
/>
<Text style={{color: "white", marginTop: 8}}>
  Dispositivos por UDP: {dispositivosUdp.length}
</Text>
<FlatList
  data={dispositivosUdp}
  keyExtractor={(item) => item.fingerprint}
  renderItem={({ item }) => (
    <Text style={{color: "white"}}>
      {item.alias} - {item.ip}:{item.port}
    </Text>
  )}
/>


    </View>
  );
}