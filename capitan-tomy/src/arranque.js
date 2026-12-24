"use strict";
// ---------- Arranque ----------
// En el PC de pruebas se puede entrar directo a la selva con ?isla=selva
const enPruebas = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const directoSelva = enPruebas && new URLSearchParams(location.search).get("isla") === "selva";
const directoGorila = directoSelva && new URLSearchParams(location.search).get("jefe") === "1";
const directoHielo = enPruebas && new URLSearchParams(location.search).get("isla") === "hielo";
const directoMorsa = directoHielo && new URLSearchParams(location.search).get("jefe") === "1";
const conTormenta = enPruebas && new URLSearchParams(location.search).get("tormenta") === "1";
// Si hay avance guardado, se parte en la isla donde iba
const avance = Guardado.leer();
let islas = directoHielo ? [IslaHielo, IslaPlaya, IslaSelva]
  : directoSelva ? [IslaSelva, IslaPlaya, IslaHielo] : [IslaPlaya, IslaSelva, IslaHielo];
if (avance) {
  const actual = { IslaPlaya, IslaSelva, IslaHielo }[avance.isla];
  islas = [actual, ...islas.filter(i => i !== actual)];
}
window.juego = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "juego",
  width: 1280, height: 720,
  backgroundColor: "#0b2a4a",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: islas,
});
if (avance) {
  juego.registry.set("puntos", avance.puntos || 0);
  juego.registry.set("tormenta", !!avance.tormenta);
  juego.registry.set("oleadaGuardada", avance.oleada || 0);
}
