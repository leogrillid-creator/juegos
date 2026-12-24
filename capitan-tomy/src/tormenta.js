"use strict";
// =====================================================================
//  Bomba Tormenta: el poder que se gana al vencer al Gorila Capitán.
//  Reemplaza a la Bomba de Trueno: se nubla el cielo y caen rayos sobre
//  TODOS los enemigos a la vista, estén donde estén. También rompe los cocos.
//  Para probarla directo: http://localhost:8722/?isla=selva&tormenta=1
// =====================================================================

const AJUSTES_TORMENTA = {
  recarga: 10,        // segundos (la de Trueno tarda 8)
  danoJefe: 14,       // la de Trueno le quita 8
};

(() => {
  const bombaTrueno = IslaPlaya.prototype.intentarBomba;
  const recargaNormal = IslaPlaya.prototype.recargarBomba;
  const marcadorNormal = IslaPlaya.prototype.actualizarMarcador;

  Object.assign(IslaPlaya.prototype, {

    tieneTormenta() { return !!this.registry.get("tormenta"); },

    intentarBomba(t) {
      // Sin el poder, o si no se puede lanzar todavía, todo funciona como siempre
      if (!this.tieneTormenta() || this.moviendo || this.carga < 1) return bombaTrueno.call(this, t);
      this.carga = 0;
      this.lanzarTormenta();
    },

    recargarBomba(dt) {
      recargaNormal.call(this, this.tieneTormenta() ? dt * AJUSTES.recargaBomba / AJUSTES_TORMENTA.recarga : dt);
    },

    // El botón cambia de dibujo cuando Tomy tiene la tormenta
    actualizarMarcador(t) {
      if (this.tieneTormenta() && this.botonIcono.texture.key !== "iconoTormenta") {
        crearIconoTormenta(this);
        this.botonIcono.setTexture("iconoTormenta");
      }
      marcadorNormal.call(this, t);
    },

    lanzarTormenta() {
      Sonido.tormenta();
      this.cameras.main.shake(900, 0.01);
      this.tweens.add({ targets: this.tomy, scaleY: this.tomy.escalaBase * 1.12, duration: 160, yoyo: true });

      // El cielo se oscurece y aparecen nubes negras
      const sombra = this.add.rectangle(640, 360, 1280, 720, 0x0b1030).setDepth(1900).setAlpha(0);
      this.tweens.add({ targets: sombra, alpha: 0.5, duration: 250, hold: 800, yoyo: true, onComplete: () => sombra.destroy() });
      for (let i = 0; i < 11; i++) {
        const nube = this.add.image(i * 128 + Phaser.Math.Between(-30, 30), Phaser.Math.Between(90, 150), "humo")
          .setTint(0x2b2f55).setDepth(2550).setAlpha(0).setScale(Phaser.Math.FloatBetween(4.5, 6), 2.6);
        this.tweens.add({ targets: nube, alpha: 0.95, x: nube.x + 40, duration: 300, hold: 800, yoyo: true,
          onComplete: () => nube.destroy() });
      }

      // Dos descargas de rayos desde las nubes (solo dos, para que no parpadee)
      this.time.delayedCall(250, () => this.descargaTormenta(true));
      this.time.delayedCall(700, () => this.descargaTormenta(false));
    },

    descargaTormenta(dana) {
      const g = this.add.graphics().setDepth(2600).setBlendMode("ADD");
      const caer = (x, y) => {
        const puntos = rayoQuebrado(x + Phaser.Math.Between(-90, 90), 120, x, y);
        g.lineStyle(20, 0x7c4dff, 0.4).strokePoints(puntos);
        g.lineStyle(10, 0x4fc3f7, 0.7).strokePoints(puntos);
        g.lineStyle(4, 0xffffff, 1).strokePoints(puntos);
        this.chispas.explode(12, x, y);
      };
      let blancos = 0;
      for (const e of this.enemigos) {
        if (e.vida <= 0 || e.llegando) continue;
        const y = e.y - e.displayHeight * 0.45;
        caer(e.x, y);
        blancos++;
        if (dana) this.impacto(e, e.x, y, e.esJefe ? AJUSTES_TORMENTA.danoJefe : 99);
      }
      // Si hay pocos enemigos, algunos rayos caen en la arena, para que igual se vea una tormenta
      for (let i = blancos; i < 4; i++) caer(Phaser.Math.Between(180, 1100), Phaser.Math.Between(400, 650));
      // Los cocos que van volando se rompen en el aire
      if (this.cocos && this.cocos.length) {
        this.cocos.forEach(o => { caer(o.x, o.y); this.estrellas.explode(8, o.x, o.y); });
        this.quitarCocos();
      }
      this.tweens.add({ targets: g, alpha: 0, duration: 350, delay: 80, onComplete: () => g.destroy() });
    },
  });
})();

// Ícono del botón: una nube de tormenta con su rayo
function crearIconoTormenta(escena) {
  if (escena.textures.exists("iconoTormenta")) return;
  const lienzo = escena.textures.createCanvas("iconoTormenta", 100, 100), c = lienzo.getContext();
  c.fillStyle = "#b9c4ff";
  for (const [x, y, r] of [[30, 42, 18], [50, 30, 24], [72, 42, 18], [52, 46, 20]]) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = "#ffd54f"; c.strokeStyle = "#1a1a2e"; c.lineWidth = 3; c.lineJoin = "round";
  c.beginPath(); c.moveTo(54, 46); c.lineTo(38, 72); c.lineTo(49, 72); c.lineTo(43, 96); c.lineTo(66, 63);
  c.lineTo(54, 63); c.lineTo(63, 46); c.closePath(); c.stroke(); c.fill();
  lienzo.refresh();
}
