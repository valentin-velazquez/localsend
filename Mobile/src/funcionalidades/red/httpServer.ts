import TcpSocket from "react-native-tcp-socket";

const PORT = 53317;

let server: any = null;

export function iniciarServidor() {
  if (server) return;

  server = TcpSocket.createServer((socket) => {

    console.log("Cliente conectado");

    socket.on("data", (data) => {
      const request = data.toString();

      console.log("===== REQUEST =====");
      console.log(request);

      const lineas = request.split("\r\n");
      const requestLine = lineas[0];

      const [method, path, version] = requestLine.split(" ");

      console.log("Método:", method);
      console.log("Ruta:", path);
      console.log("Versión:", version);

      const body = JSON.stringify({
        ok: true,
        mensaje: "Hola desde Android"
      });

      socket.write(
        "HTTP/1.1 200 OK\r\n" +
        "Content-Type: application/json\r\n" +
        `Content-Length: ${body.length}\r\n` +
        "Connection: close\r\n" +
        "\r\n" +
        body
      );

      socket.destroy();
    });

    socket.on("close", () => {
      console.log("Cliente desconectado");
    });

    socket.on("error", (err) => {
      console.log(err);
    });

  });

  server.listen(
    {
      host: "0.0.0.0",
      port: PORT,
    },
    () => {
      console.log(`Servidor HTTP escuchando en ${PORT}`);
    }
  );
}