export interface Dispositivo {
  alias: string;
  ip: string;
  port: number;
  version: string;
  protocol: string;
  deviceType: string;
  deviceModel: string;
  fingerprint: string;
  download: boolean;
}