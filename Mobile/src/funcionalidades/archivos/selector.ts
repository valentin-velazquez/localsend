import * as DocumentPicker from "expo-document-picker";

export async function seleccionarArchivo() {
  try {
    const resultado = await DocumentPicker.getDocumentAsync({
      multiple: false,
      copyToCacheDirectory: true,
    });

    if (resultado.canceled) {
      return null;
    }

    return resultado.assets[0];
  } catch (error) {
    console.error(error);
    return null;
  }
}