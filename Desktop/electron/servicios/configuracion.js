const Store = require("electron-store").default;

const store = new Store({
  defaults: {
    alias: "Mi-PC",
    carpetaDescargas: require("os").homedir() + "/Downloads",
  },
});

module.exports = {
  obtenerAlias: () => store.get("alias"),
  guardarAlias: (alias) => store.set("alias", alias),

  obtenerCarpeta: () => store.get("carpetaDescargas"),
  guardarCarpeta: (ruta) => store.set("carpetaDescargas", ruta),
};