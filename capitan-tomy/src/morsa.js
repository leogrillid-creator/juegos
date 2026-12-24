"use strict";
// =====================================================================
//  Jefe de la Isla de Hielo: la Morsa Capitana
//  Pasea lento y alterna dos ataques, siempre con aviso:
//   - Lluvia de carámbanos: aparecen marcas rojas donde está Tomy y después cae el hielo.
//   - Panzazo: marca el camino y se desliza de guata en línea recta.
//  Después de cada ataque queda cansada: ¡momento para atacarla!
//  Para probarlo directo: http://localhost:8722/?isla=hielo&jefe=1
// =====================================================================

const AJUSTES_MORSA = {
  alto: 260,
  vida: 90,              // rayos que aguanta (el Gorila aguanta 80)
  velocidadPaseo: 55,
  tiempoPaseo: 2.5,      // segundos paseando antes de atacar
  tiempoAviso: 1.8,      // segundos golpeando el puño antes de atacar
  carambanos: 5,         // cuántos caen en cada lluvia
  cadaCarambano: 0.6,    // segundos entre una marca y la siguiente
  caida: 1.8,            // segundos desde que aparece la marca hasta que cae (tiempo de sobra)
  radio: 62,             // tamaño de la marca (zona donde golpea)
  velocidadPanzazo: 420,
  largoPanzazo: 520,
  tiempoCansado: 3.2,
};

Object.assign(IslaHielo.prototype, {

  empezarJefe() {
    this.limpiarHielo();
    IslaPlaya.prototype.empezarJefe.call(this);   // limpia la oleada, crea al jefe y muestra su barra de vida
  },

  crearJefe() {
    const A = AJUSTES_MORSA;
    const j = this.add.image(820, 345, "morsa").setOrigin(0.5, 1).setAlpha(0);
    j.setScale(A.alto / j.height); j.escalaBase = j.scale;
    j.esJefe = true; j.vida = A.vida; j.vidaMax = A.vida; j.ataques = 0;
    j.sx = 820; j.sy = 500; j.altura = 0; j.x0 = 820; j.objetivoY = 500;
    j.llegando = true; j.estado = "llegando"; j.desdeEstado = 0;
    j.sombra = this.add.ellipse(820, 345, 220, 36, 0x35507a, 0.3).setAlpha(0);
    j.brilloAviso = this.add.image(0, 0, "escudo").setTint(0xff3b3b).setBlendMode("ADD").setVisible(false);
    this.jefe = j;
    this.enemigos.push(j);
    Sonido.jefeLlega();
    this.cameras.main.shake(1800, 0.006);
    this.tweens.add({ targets: [j, j.sombra], alpha: { from: 0, to: 1 }, y: j.sy, duration: 2000, ease: "Sine.InOut",
      onComplete: () => { j.llegando = false; this.cambiarEstadoJefe("pasear"); } });
  },

  cambiarEstadoJefe(estado) {
    const j = this.jefe;
    j.estado = estado; j.desdeEstado = this.time.now / 1000;
    j.brilloAviso.setVisible(false);
    j.setScale(j.escalaBase);
    if (estado === "aviso") {
      j.ataques++;
      j.ataque = j.ataques % 2 ? "lluvia" : "panzazo";
      if (j.ataque === "panzazo") {
        // Apunta a donde está Tomy AHORA
        const dx = this.tomy.x - j.sx, dy = this.tomy.y - j.sy, d = Math.hypot(dx, dy) || 1;
        j.dir = { x: dx / d, y: dy / d };
        j.fin = { x: j.sx, y: j.sy };
        for (let l = 10; l <= AJUSTES_MORSA.largoPanzazo; l += 10) {
          const nx = j.sx + j.dir.x * l, ny = j.sy + j.dir.y * l;
          if (!sePuedePisar(nx, ny)) break;
          j.fin = { x: nx, y: ny };
        }
      }
      j.brilloAviso.setVisible(true);
      Sonido.aviso();
    } else if (estado === "lluvia") {
      j.lanzados = 0;
    } else if (estado === "panzazo") {
      Sonido.carga();
      this.cameras.main.shake(300, 0.006);
    }
  },

  moverJefe(dt, t) {
    const j = this.jefe, A = AJUSTES_MORSA;
    if (!j || j.vida <= 0 || j.llegando) return;
    const tiempo = t - j.desdeEstado;
    let angulo = 0, bamboleo = 0;
    if (j.estado === "pasear") {
      // Se acerca despacio, sin salir del centro de la nieve ni echarse encima
      const dx = Phaser.Math.Clamp(this.tomy.x, 400, 940) - j.sx;
      const dy = Phaser.Math.Clamp(this.tomy.y, 470, 590) - j.sy, d = Math.hypot(dx, dy);
      if (d > 5 && Math.hypot(this.tomy.x - j.sx, this.tomy.y - j.sy) > 260) {
        const v = Math.min(A.velocidadPaseo * dt, d);
        j.sx += dx / d * v; j.sy += dy / d * v;
        angulo = Math.sin(t * 5) * 4; bamboleo = Math.abs(Math.sin(t * 5)) * -6;
      }
      if (tiempo > A.tiempoPaseo) this.cambiarEstadoJefe("aviso");
    } else if (j.estado === "aviso") {
      const k = 0.5 + 0.5 * Math.sin(t * 12);
      angulo = Math.sin(t * 22) * 5;
      j.setScale(j.escalaBase * (1 + k * 0.04));
      j.brilloAviso.setPosition(j.sx, j.sy - A.alto * 0.5).setScale(1.4 + k * 0.15)
        .setAlpha(0.45 + k * 0.3).setDepth(j.sy - 1);
      if (j.ataque === "panzazo") this.dibujarCamino(j.sx, j.sy, j.fin.x, j.fin.y, 140, t);
      if (tiempo > A.tiempoAviso) this.cambiarEstadoJefe(j.ataque);
    } else if (j.estado === "lluvia") {
      // Una marca tras otra, siempre donde está Tomy en ese momento: basta con no quedarse quieto
      angulo = Math.sin(t * 9) * 6;
      if (j.lanzados < A.carambanos && tiempo >= j.lanzados * A.cadaCarambano) {
        this.nuevoCarambano(t);
        j.lanzados++;
      }
      if (j.lanzados >= A.carambanos && !this.carambanos.length) this.cambiarEstadoJefe("cansado");
    } else if (j.estado === "panzazo") {
      this.dibujarCamino(j.sx, j.sy, j.fin.x, j.fin.y, 140, t);
      const dx = j.fin.x - j.sx, dy = j.fin.y - j.sy, d = Math.hypot(dx, dy);
      const v = Math.min(A.velocidadPanzazo * dt, d);
      if (d > 2) { j.sx += dx / d * v; j.sy += dy / d * v; }
      angulo = (j.dir.x < 0 ? -1 : 1) * 24;
      this.humo.emitParticleAt(j.sx - j.dir.x * 70, j.sy - 10);
      if (d <= 2) this.cambiarEstadoJefe("cansado");
    } else if (j.estado === "cansado") {
      const k = Math.sin(t * 7) * 0.025;
      j.setScale(j.escalaBase * (1.03 - k), j.escalaBase * (0.93 + k));
      angulo = Math.sin(t * 3) * 3;
      if (Math.random() < 0.15) this.estrellas.emitParticleAt(j.sx + Phaser.Math.Between(-50, 50), j.sy - A.alto - 5);
      if (tiempo > A.tiempoCansado) this.cambiarEstadoJefe("pasear");
    }
    this.moverCarambanos(t);
    if (this.reintento) return;
    j.setFlipX(j.estado === "panzazo" ? j.dir.x > 0 : this.tomy.x > j.sx);
    j.setPosition(j.sx, j.sy + bamboleo).setAngle(angulo).setDepth(j.sy);
    j.sombra.setPosition(j.sx, j.sy - 4).setDepth(j.sy - 1);
  },

  // ---------- Carámbanos ----------
  nuevoCarambano(t) {
    const x = this.tomy.x, y = this.tomy.y - 12;
    const hielo = this.add.image(x, -80, "carambano").setDepth(3500);
    Object.assign(hielo, { fx: x, fy: y, inicio: t });
    this.carambanos.push(hielo);
    Sonido.lanzar();
  },

  moverCarambanos(t) {
    const g = this.lineasHielo, A = AJUSTES_MORSA, R = A.radio;
    for (let i = this.carambanos.length - 1; i >= 0; i--) {
      const c = this.carambanos[i], k = Math.min(1, (t - c.inicio) / A.caida);
      // La marca se llena a medida que el hielo se acerca; cae al final, rápido
      g.fillStyle(0xff3b3b, 0.18).fillEllipse(c.fx, c.fy, R * 2, R * 2 * APLASTE);
      g.lineStyle(5, 0xff3b3b, 0.9).strokeEllipse(c.fx, c.fy, R * 2, R * 2 * APLASTE);
      g.fillStyle(0xff3b3b, 0.35).fillEllipse(c.fx, c.fy, R * 2 * k, R * 2 * k * APLASTE);
      c.setPosition(c.fx, -80 + (c.fy - 40 + 80) * k * k * k);
      if (k < 1) continue;
      this.carambanos.splice(i, 1);
      c.destroy();
      Sonido.coco();
      this.humo.emitParticleAt(c.fx, c.fy - 8, 6);
      this.estrellas.explode(8, c.fx, c.fy - 20);
      this.cameras.main.shake(120, 0.005);
      const d = Math.hypot(this.tomy.x - c.fx, (this.tomy.y - 12 - c.fy) / APLASTE);
      if (d < R + 10 && t >= this.protegidoHasta) {
        this.recibirGolpe({ sx: c.fx, sy: c.fy }, t);
        if (this.reintento) return;
      }
    }
  },

  quitarCarambanos() {
    this.carambanos.forEach(c => c.destroy());
    this.carambanos = [];
  },

  // Si Tomy pierde, vuelve directo a la morsa
  reiniciarJefe() {
    this.limpiarHielo();
    IslaPlaya.prototype.reiniciarJefe.call(this);
    this.jefe.sx = 820; this.jefe.sy = 500; this.jefe.ataques = 0;
  },

  derrotarJefe(j) {
    this.limpiarHielo();
    IslaPlaya.prototype.derrotarJefe.call(this, j);
  },

  // PROVISORIO: todavía no tiene premio propio. Celebra y la isla vuelve a empezar.
  aparecerFruta() {
    this.victoria();
    this.time.delayedCall(8000, () => {
      this.jefe.sombra.destroy(); this.jefe.brilloAviso.destroy(); this.jefe.destroy();
      this.jefe = null; this.enemigos = [];
      this.faseJefe = null; this.oleada = 0; this.esperandoOleada = false;
      this.empezarOleada();
    });
  },
});
