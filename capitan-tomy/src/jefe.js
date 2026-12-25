"use strict";
// =====================================================================
//  Jefe de la Isla Playa: el Capitán Cangrejo
//  Pasea lento, AVISA antes de atacar (brilla, se sacude y marca en la arena por dónde va a cargar),
//  carga en línea recta, queda mareado un rato (¡momento para atacarlo!) y a veces llama cangrejos.
// =====================================================================

const AJUSTES_JEFE = {
  alto: 230,              // alto en pantalla
  vida: 90,               // rayos que aguanta (subió de 40: al llegar al jefe Tomy ya dispara 2 rayos)
  danoBomba: 8,           // la Bomba de Trueno le quita esto
  velocidadPaseo: 60,
  velocidadCarga: 480,
  largoCarga: 430,
  tiempoAviso: 1.6,       // segundos de aviso antes de cargar (tiempo de sobra para apartarse)
  tiempoMareo: 1.8,       // segundos mareado después de cargar
  cadaCuantoLlama: 3,     // cada cuántos ataques llama cangrejos de ayuda
};

Object.assign(IslaPlaya.prototype, {

  empezarJefe() {
    this.faseJefe = "activo";
    this.enemigos.forEach(e => { e.sombra.destroy(); e.destroy(); });
    this.iconosEnemigos.forEach(ic => ic.destroy());
    this.enemigos = []; this.iconosEnemigos = [];
    if (!this.zonaCarga) this.zonaCarga = this.add.graphics().setDepth(5);
    this.crearJefe();
    // Barra de vida del jefe (arriba al centro, en vez del contador de enemigos)
    if (!this.barraJefe) {
      this.barraJefe = this.add.graphics().setDepth(5000);
      this.iconoJefe = this.add.image(372, 50, this.isla.iconoJefe || "capitan-cangrejo").setDepth(5001);
      this.iconoJefe.setScale(64 / this.iconoJefe.height);
    }
    this.barraJefe.setVisible(true); this.iconoJefe.setVisible(true);
    this.tweens.add({ targets: [this.barraJefe, this.iconoJefe], alpha: { from: 0, to: 1 }, duration: 800 });
  },

  crearJefe() {
    const j = this.add.image(900, 345, "capitan-cangrejo").setOrigin(0.5, 1).setAlpha(0);
    j.setScale(AJUSTES_JEFE.alto / j.height); j.escalaBase = j.scale;
    j.esJefe = true; j.vida = AJUSTES_JEFE.vida; j.vidaMax = AJUSTES_JEFE.vida;
    j.sx = 900; j.sy = 480; j.altura = 0; j.x0 = 900; j.objetivoY = 480;
    j.llegando = true; j.estado = "llegando"; j.ciclo = 0; j.desdeEstado = 0;
    j.sombra = this.add.ellipse(900, 345, 210, 34, 0x3c280a, 0.3).setAlpha(0);
    j.brilloAviso = this.add.image(0, 0, "escudo").setTint(0xff3b3b).setBlendMode("ADD").setVisible(false);
    this.jefe = j;
    this.enemigos.push(j);
    // Sale del mar con la pantalla temblando
    Sonido.jefeLlega();
    this.cameras.main.shake(1800, 0.006);
    this.tweens.add({ targets: [j, j.sombra], alpha: { from: 0, to: 1 }, y: 480, duration: 2000, ease: "Sine.InOut",
      onComplete: () => { j.llegando = false; this.cambiarEstadoJefe("pasear"); } });
  },

  cambiarEstadoJefe(estado) {
    const j = this.jefe;
    j.estado = estado; j.desdeEstado = this.time.now / 1000;
    j.brilloAviso.setVisible(false);
    this.zonaCarga.clear();
    if (estado === "pasear") {
      j.tiempoPaseo = Phaser.Math.FloatBetween(2.2, 3.4);
      // Elige un punto de la arena, sin acercarse demasiado a Tomy
      for (let i = 0; i < 30; i++) {
        j.destino = { x: Phaser.Math.Between(380, 980), y: Phaser.Math.Between(420, 620) };
        if (sePuedePisar(j.destino.x, j.destino.y) &&
            Math.hypot(j.destino.x - this.tomy.x, j.destino.y - this.tomy.y) > 250) break;
      }
    } else if (estado === "aviso") {
      // Apunta a donde está Tomy AHORA y marca el camino de la carga en la arena
      const dx = this.tomy.x - j.sx, dy = this.tomy.y - j.sy, d = Math.hypot(dx, dy) || 1;
      j.dir = { x: dx / d, y: dy / d };
      j.fin = this.finDeCarga(j.sx, j.sy, j.dir);
      j.brilloAviso.setVisible(true);
      Sonido.aviso();
    } else if (estado === "carga") {
      Sonido.carga();
      this.cameras.main.shake(250, 0.004);
    } else if (estado === "llamar") {
      Sonido.llamar();
      this.tweens.add({ targets: j, scaleY: j.escalaBase * 1.15, duration: 200, yoyo: true, repeat: 1 });
      this.time.delayedCall(500, () => this.jefeLlamaAyuda());
    }
  },

  // Hasta dónde llega la carga: en línea recta, sin atravesar rocas ni el mar
  finDeCarga(x, y, dir) {
    let fx = x, fy = y;
    for (let d = 0; d < AJUSTES_JEFE.largoCarga; d += 10) {
      const nx = x + dir.x * d, ny = y + dir.y * d;
      if (!sePuedePisar(nx, ny)) break;
      fx = nx; fy = ny;
    }
    return { x: fx, y: fy };
  },

  jefeLlamaAyuda() {
    if (this.faseJefe !== "activo") return;
    let creados = 0;
    for (let i = 0; i < 80 && creados < 2; i++) {
      const x = Phaser.Math.Between(360, 1000), y = Phaser.Math.Between(420, 650);
      if (!sePuedePisar(x, y) || Math.hypot(x - this.tomy.x, y - this.tomy.y) < 220) continue;
      if (Math.hypot(x - this.jefe.sx, y - this.jefe.sy) < 150) continue;
      this.crearEnemigo("cangrejo", x, y, creados ? -1 : 1, creados * 300).ayudante = true;
      creados++;
    }
  },

  moverJefe(dt, t) {
    const j = this.jefe;
    if (!j || j.vida <= 0 || j.llegando) return;
    const tiempo = t - j.desdeEstado;
    let angulo = 0, bamboleo = 0;
    if (j.estado === "pasear") {
      const dx = j.destino.x - j.sx, dy = j.destino.y - j.sy, d = Math.hypot(dx, dy);
      if (d > 5) {
        const v = Math.min(AJUSTES_JEFE.velocidadPaseo * dt, d);
        j.sx += dx / d * v; j.sy += dy / d * v;
        angulo = Math.sin(t * 6) * 3; bamboleo = Math.abs(Math.sin(t * 6)) * -4;
      }
      if (tiempo > j.tiempoPaseo) {
        j.ciclo++;
        const ayudantes = this.enemigos.filter(e => e.ayudante && e.vida > 0).length;
        this.cambiarEstadoJefe(j.ciclo % AJUSTES_JEFE.cadaCuantoLlama === 0 && ayudantes < 2 ? "llamar" : "aviso");
      }
    } else if (j.estado === "aviso") {
      // Se sacude y brilla en rojo; en la arena se ve por dónde va a pasar
      angulo = Math.sin(t * 40) * 4;
      const k = 0.35 + 0.25 * Math.sin(t * 12);
      const g = this.zonaCarga;
      g.clear();
      g.lineStyle(70, 0xff3b3b, k * 0.6).lineBetween(j.sx, j.sy - 10, j.fin.x, j.fin.y - 10);
      g.fillStyle(0xff3b3b, k).fillCircle(j.fin.x, j.fin.y - 10, 40);
      j.brilloAviso.setPosition(j.sx, j.sy - AJUSTES_JEFE.alto * 0.45).setScale(1.4 + Math.sin(t * 12) * 0.1)
        .setAlpha(k + 0.2).setDepth(j.sy - 1);
      if (tiempo > AJUSTES_JEFE.tiempoAviso) this.cambiarEstadoJefe("carga");
    } else if (j.estado === "carga") {
      const dx = j.fin.x - j.sx, dy = j.fin.y - j.sy, d = Math.hypot(dx, dy);
      const v = Math.min(AJUSTES_JEFE.velocidadCarga * dt, d);
      if (d > 2) { j.sx += dx / d * v; j.sy += dy / d * v; }
      angulo = -8 * (j.dir.x < 0 ? -1 : 1);
      this.humo.emitParticleAt(j.sx - j.dir.x * 60, j.sy - 10);
      if (d <= 2) this.cambiarEstadoJefe("descanso");
    } else if (j.estado === "descanso") {
      // Mareado: estrellitas sobre la cabeza
      angulo = Math.sin(t * 5) * 6;
      if (Math.random() < 0.15) this.estrellas.emitParticleAt(j.sx + Phaser.Math.Between(-40, 40), j.sy - AJUSTES_JEFE.alto - 10);
      if (tiempo > AJUSTES_JEFE.tiempoMareo) this.cambiarEstadoJefe("pasear");
    } else if (j.estado === "llamar") {
      angulo = Math.sin(t * 20) * 3;
      if (tiempo > 1.4) this.cambiarEstadoJefe("pasear");
    }
    if (j.estado !== "carga") j.setFlipX(this.tomy.x > j.sx);
    else j.setFlipX(j.dir.x > 0);
    j.setPosition(j.sx, j.sy + bamboleo).setAngle(angulo).setDepth(j.sy);
    j.sombra.setPosition(j.sx, j.sy - 4).setDepth(j.sy - 1);
  },

  dibujarBarraJefe() {
    if (!this.barraJefe || !this.barraJefe.visible) return;
    const j = this.jefe, g = this.barraJefe, x = 410, y = 36, w = 480, h = 28;
    const k = j ? Math.max(0, j.vida) / j.vidaMax : 0;
    g.clear();
    g.fillStyle(0x1a1a2e, 0.8).fillRoundedRect(x - 4, y - 4, w + 8, h + 8, 10);
    g.fillStyle(0x5a1010, 1).fillRoundedRect(x, y, w, h, 8);
    if (k > 0) g.fillStyle(0xe53935, 1).fillRoundedRect(x, y, Math.max(16, w * k), h, 8);
    g.fillStyle(0xffffff, 0.25).fillRoundedRect(x + 4, y + 3, Math.max(8, (w - 8) * k), 7, 4);
  },

  // Si Tomy pierde contra el jefe, vuelve DIRECTO al jefe (sin repetir las oleadas)
  reiniciarJefe() {
    this.enemigos.filter(e => e !== this.jefe).forEach(e => { e.sombra.destroy(); e.destroy(); });
    this.enemigos = [this.jefe];
    const j = this.jefe;
    j.vida = j.vidaMax; j.sx = 900; j.sy = 480; j.ciclo = 0;
    j.setAlpha(1).setScale(j.escalaBase);
    this.cambiarEstadoJefe("pasear");
  },

  derrotarJefe(j) {
    this.faseJefe = "vencido";
    this.zonaCarga.clear();
    j.brilloAviso.setVisible(false);
    // Los cangrejos de ayuda también salen volando
    this.enemigos.filter(e => e !== j && e.vida > 0).forEach(e => { e.vida = 0; this.derrotar(e); });
    // Cadena de explosiones y el jefe sale volando en estrellas
    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(i * 220, () => {
        const bx = j.x + Phaser.Math.Between(-80, 80), by = j.y - Phaser.Math.Between(40, 200);
        const boom = this.add.image(bx, by, "explosion").setScale(0.3).setDepth(3000).setBlendMode("ADD");
        this.tweens.add({ targets: boom, scale: 1.4, alpha: 0, duration: 500, onComplete: () => boom.destroy() });
        this.estrellas.explode(20, bx, by);
        Sonido.derrota();
      });
    }
    this.cameras.main.shake(1300, 0.01);
    this.tweens.add({ targets: j, y: -200, angle: 720, scale: j.escalaBase * 0.4, delay: 1300, duration: 1200, ease: "Cubic.In" });
    this.tweens.add({ targets: j.sombra, alpha: 0, delay: 1300, duration: 600 });
    this.tweens.add({ targets: [this.barraJefe, this.iconoJefe], alpha: 0, delay: 1300, duration: 600,
      onComplete: () => { this.barraJefe.setVisible(false); this.iconoJefe.setVisible(false); } });
    // Aparece la Fruta del Trueno y vuela hacia Tomy
    this.time.delayedCall(2200, () => this.aparecerFruta(j.sx, j.sy - 90));
  },

  aparecerFruta(x, y) {
    const brillo = this.add.image(x, y, "brillo").setTint(0x4fc3f7).setBlendMode("ADD").setScale(4).setDepth(3999);
    const fruta = this.add.image(x, y, this.isla.fruta || "fruta-trueno").setDepth(4000).setScale(0);
    const tam = 170 / fruta.height;   // la fruta se ve de unos 170 píxeles de alto
    Sonido.fruta();
    this.tweens.add({ targets: fruta, scale: tam, duration: 600, ease: "Back.Out" });
    // Se mece suave en el aire y suelta chispas de trueno
    this.tweens.add({ targets: fruta, angle: { from: -8, to: 8 }, duration: 450, yoyo: true, repeat: 4, ease: "Sine.InOut" });
    for (let i = 0; i < 5; i++) this.time.delayedCall(300 + i * 450, () => this.chispas.explode(10, fruta.x, fruta.y));
    this.tweens.add({ targets: brillo, scale: 6, alpha: 0.5, duration: 700, yoyo: true, repeat: 1 });
    this.tweens.add({ targets: [fruta, brillo], y: y - 20, duration: 500, yoyo: true, repeat: 1, delay: 600 });
    this.time.delayedCall(2600, () => {
      this.tweens.add({ targets: fruta, x: this.tomy.x, y: this.tomy.y - 120, scale: tam * 0.4, angle: 0, duration: 700, ease: "Cubic.In" });
      this.tweens.add({ targets: brillo, x: this.tomy.x, y: this.tomy.y - 120, scale: 2, duration: 700,
        ease: "Cubic.In", onComplete: () => {
          fruta.destroy(); brillo.destroy();
          if (this.isla.premio) this.registry.set(this.isla.premio, true);   // el poder que da esta isla
          this.estrellas.explode(40, this.tomy.x, this.tomy.y - 120);
          this.chispas.explode(40, this.tomy.x, this.tomy.y - 120);
          this.victoria();
          // Si hay otra isla después, se viaja a ella (los puntos y poderes van en registry)
          if (this.isla.siguiente) {
            this.time.delayedCall(5000, () => this.viajarA(this.isla.siguiente));
            return;
          }
          // Provisorio: hasta que existan las otras islas, la última isla vuelve a empezar
          this.time.delayedCall(8000, () => {
            this.jefe.sombra.destroy(); this.jefe.brilloAviso.destroy(); this.jefe.destroy();
            this.jefe = null; this.enemigos = [];
            this.faseJefe = null; this.oleada = 0; this.esperandoOleada = false;
            this.empezarOleada();
          });
        } });
    });
  },

  // La pantalla se oscurece suave y aparece la isla siguiente
  viajarA(clave) {
    this.cameras.main.fadeOut(900);
    this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start(clave));
  },
});
