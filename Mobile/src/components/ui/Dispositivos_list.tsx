import { Dispositivo } from "@/tipos/dispositivos"; 
import { Pressable, Text, StyleSheet } from "react-native"; 

interface Props {
  dispositivo: Dispositivo;
  onPress: () => void;
}

export default function DispositivoCard({
  dispositivo,
  onPress,
}: Props) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <Text style={styles.alias}>{dispositivo.alias}</Text>

      <Text style={styles.ip}>
        {dispositivo.ip}:{dispositivo.port}
      </Text>

      <Text style={styles.tipo}>
        {dispositivo.deviceModel}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#2a2a2a",
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  alias: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
  ip: {
    color: "#cccccc",
    marginTop: 5,
  },
  tipo: {
    color: "#888",
    marginTop: 3,
  },
});