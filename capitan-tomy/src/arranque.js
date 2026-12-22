"use strict";
// ---------- Arranque ----------
window.juego = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "juego",
  width: 1280, height: 720,
  backgroundColor: "#0b2a4a",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [IslaPlaya],
});
