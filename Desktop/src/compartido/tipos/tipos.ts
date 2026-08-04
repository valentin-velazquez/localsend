export {};

declare global {
  interface Window {
    api: {
      ping: () => Promise<string>;
      obtenerAlias: () => Promise<string>;
      guardarAlias: (alias: string) => Promise<void>;
      obtenerDispositivos: () => Promise<{ alias: string; ip: string; puerto: number }[]>;
      obtenerCarpeta: () => Promise<string>;
      guardarCarpeta: (ruta: string) => Promise<void>;
      agregarDispositivo: (dispositivo: { alias: string; ip: string; puerto: number }) => Promise<void>;
      enviarArchivo: (rutaArchivo: string, dispositivo: { alias: string; ip: string; puerto: number }) => Promise<{ ok: boolean; nombre: string }>;
      getFilePath: (file: File) => string;
    };
  }
}