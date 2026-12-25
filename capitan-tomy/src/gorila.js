"use strict";
// =====================================================================
//  Jefe de la Isla Selva: el Gorila Capitán
//  Cae desde los árboles y persigue lento a Tomy. AVISA golpeándose el pecho (brilla en rojo y marca en el
//  suelo hasta dónde va a llegar), salta, golpea el suelo y salen ondas. Después queda cansado.
//  Tomy se salva saliendo del círculo marcado. Cada dos golpes llama a un mono que lanza cocos,
//  pero nunca hay un coco en el aire durante el golpe: un solo peligro a la vez.
//  Para probarlo directo: http://localhost:8722/?isla=selva&jefe=1
// =====================================================================

const AJUSTES_GORILA = {
  alto: 265,            // alto en pantalla
  vida: 120,             // rayos que aguanta (el Capitán Cangrejo aguanta 90)
  velocidadPaseo: 60,   // persigue a Tomy, lento (Tomy anda a 170)
  zona: { x0: 420, x1: 940, y0: 470, y1: 580 },  // hasta dónde lo persigue: sin llegar a los bordes, para no encerrarlo
  cerca: 250,           // cuando lo tiene así de cerca, se detiene a atacar
  tiempoAviso: 2.8,     // segundos golpeándose el pecho (tiempo de sobra para alejarse)
  tiempoSalto: 0.45,
  tiempoOnda: 0.9,      // segundos que tardan las ondas en llegar al borde del círculo
  radioOnda: 270,       // hasta dónde llegan las ondas (el rayo de Tomy llega más lejos)
  cadaCuantoLlama: 2,   // llama al mono después del 1.er golpe, del 3.º, del 5.º... (solo si no hay otro)
  tiempoCansado: 3.2,   // segundos quieto y cansado: ¡momento para atacarlo!
};

Object.assign(IslaSelva.prototype, {

  empezarJefe() {
    this.quitarCocos();
    IslaPlaya.prototype.empezarJefe.call(this);   // limpia la oleada, crea al jefe y muestra su barra de vida
  },

  crearJefe() {
    const A = AJUSTES_GORILA;
    const j = this.add.image(860, -40, "gorila").setOrigin(0.5, 1);
    j.setScale(A.alto / j.height); j.escalaBase = j.scale;
    j.esJefe = true; j.vida = A.vida; j.vidaMax = A.vida; j.ataques = 0;
    j.sx = 860; j.sy = 520; j.altura = 0;
    j.llegando = true; j.estado = "llegando"; j.desdeEstado = 0;
    j.sombra = this.add.ellipse(860, 516, 200, 36, 0x0a2008, 0.35).setAlpha(0).setDepth(j.sy - 1);
    j.brilloAviso = this.add.image(0, 0, "escudo").setTint(0xff3b3b).setBlendMode("ADD").setVisible(false);
    j.setDepth(j.sy);
    this.jefe = j;
    this.enemigos.push(j);
    // Salta desde los árboles: primero se ve su sombra y después cae con un temblor
    Sonido.mono();
    this.tweens.add({ targets: j.sombra, alpha: 1, duration: 1200 });
    this.tweens.add({ targets: j, y: j.sy, delay: 900, duration: 700, ease: "Quad.In", onComplete: () => {
      Sonido.jefeLlega();
      this.cameras.main.shake(600, 0.012);
      this.humo.emitParticleAt(j.sx - 90, j.sy - 10, 6);
      this.humo.emitParticleAt(j.sx + 90, j.sy - 10, 6);
      this.tweens.add({ targets: j, scaleY: j.escalaBase * 0.85, duration: 150, yoyo: true,
        onComplete: () => { j.llegando = false; this.cambiarEstadoJefe("pasear"); } });
    } });
  },

  cambiarEstadoJefe(estado) {
    const j = this.jefe;
    j.estado = estado; j.desdeEstado = this.time.now / 1000;
    j.brilloAviso.setVisible(false);
    j.setScale(j.escalaBase);
    this.zonaCarga.clear();
    if (estado === "aviso") {
      j.golpesPecho = 0; j.quiereAtacar = false; j.ataques++;
      j.brilloAviso.setVisible(true);
    } else if (estado === "llamar") {
      Sonido.llamar();
      this.time.delayedCall(600, () => this.gorilaLlamaMono());
    } else if (estado === "onda") {
      j.yaGolpeo = false;
      Sonido.golpeSuelo();
      this.cameras.main.shake(400, 0.012);
      this.humo.emitParticleAt(j.sx - 110, j.sy - 10, 8);
      this.humo.emitParticleAt(j.sx + 110, j.sy - 10, 8);
    }
  },

  moverJefe(dt, t) {
    const j = this.jefe, A = AJUSTES_GORILA;
    if (!j || j.vida <= 0 || j.llegando) return;
    const tiempo = t - j.desdeEstado;
    let angulo = 0, bamboleo = 0;
    if (j.estado === "pasear") {
      // Persigue a Tomy, donde sea que esté (sin salirse de su zona ni echársele encima)
      const z = A.zona;
      const dx = Phaser.Math.Clamp(this.tomy.x, z.x0, z.x1) - j.sx;
      const dy = Phaser.Math.Clamp(this.tomy.y, z.y0, z.y1) - j.sy, d = Math.hypot(dx, dy);
      const lejos = Math.hypot(this.tomy.x - j.sx, (this.tomy.y - j.sy) / APLASTE);
      if (d > 5 && lejos > 190) {
        const v = Math.min(A.velocidadPaseo * dt, d);
        j.sx += dx / d * v; j.sy += dy / d * v;
        angulo = Math.sin(t * 5) * 4; bamboleo = Math.abs(Math.sin(t * 5)) * -8;
      }
      // Ataca cuando lo alcanza; si Tomy se le escapa mucho rato, ataca igual
      if ((tiempo > 2.5 && lejos < A.cerca) || tiempo > 7) {
        // Si hay un coco en camino, espera a que caiga antes de golpear (y el mono ya no lanza otro)
        j.quiereAtacar = true;
        if (!this.cocos.length && !this.enemigos.some(e => e.vida > 0 && e.avisoCoco)) this.cambiarEstadoJefe("aviso");
      }
    } else if (j.estado === "aviso") {
      // Tambor en el pecho, brillo rojo y el círculo hasta donde llegarán las ondas
      if (tiempo > j.golpesPecho * 0.36) { j.golpesPecho++; Sonido.pecho(); }
      const k = 0.5 + 0.5 * Math.sin(t * 12);
      angulo = Math.sin(t * 18) * 6;
      j.setScale(j.escalaBase * (1 + k * 0.05), j.escalaBase * (1 + k * 0.02));
      this.dibujarZonaOnda(t);
      j.brilloAviso.setPosition(j.sx, j.sy - A.alto * 0.5).setScale(1.4 + k * 0.15)
        .setAlpha(0.45 + k * 0.3).setDepth(j.sy - 1);
      if (tiempo > A.tiempoAviso) this.cambiarEstadoJefe("salto");
    } else if (j.estado === "salto") {
      this.dibujarZonaOnda(t);
      bamboleo = -Math.sin(Math.min(1, tiempo / A.tiempoSalto) * Math.PI) * 110;
      if (tiempo > A.tiempoSalto) this.cambiarEstadoJefe("onda");
    } else if (j.estado === "onda") {
      const k = Math.min(1, tiempo / A.tiempoOnda), frente = A.radioOnda * k;
      j.setScale(j.escalaBase * 1.08, j.escalaBase * 0.9);      // agachado tras el golpe
      this.dibujarZonaOnda(t);
      const g = this.zonaCarga;
      for (let i = 0; i < 3; i++) {
        const r = frente - i * 55;
        if (r <= 0) continue;
        g.lineStyle(16 - i * 4, 0xb5793a, 0.9 - i * 0.22).strokeEllipse(j.sx, j.sy, r * 2, r * 2 * APLASTE);
        g.lineStyle(5 - i, 0xffffff, 0.8 - i * 0.2).strokeEllipse(j.sx, j.sy, r * 2 - 12, r * 2 * APLASTE - 8);
      }
      // La onda alcanza a Tomy solo si sigue dentro del círculo cuando llega a él
      const d = Math.hypot(this.tomy.x - j.sx, (this.tomy.y - j.sy) / APLASTE);
      if (!j.yaGolpeo && d <= frente && t >= this.protegidoHasta) { j.yaGolpeo = true; this.recibirGolpe(j, t); }
      if (k >= 1) this.cambiarEstadoJefe("cansado");
    } else if (j.estado === "cansado") {
      // Respira agitado, con estrellitas sobre la cabeza
      const k = Math.sin(t * 7) * 0.025;
      j.setScale(j.escalaBase * (1.03 - k), j.escalaBase * (0.93 + k));
      angulo = Math.sin(t * 3) * 3;
      if (Math.random() < 0.15) this.estrellas.emitParticleAt(j.sx + Phaser.Math.Between(-50, 50), j.sy - A.alto - 5);
      if (tiempo > A.tiempoCansado) {
        const toca = j.ataques % A.cadaCuantoLlama === 1 && !this.enemigos.some(e => e.ayudante && e.vida > 0);
        this.cambiarEstadoJefe(toca ? "llamar" : "pasear");
      }
    } else if (j.estado === "llamar") {
      // Echa la cabeza atrás y chilla llamando ayuda
      angulo = Math.sin(t * 20) * 5;
      j.setScale(j.escalaBase * 0.97, j.escalaBase * 1.07);
      if (tiempo > 1.4) this.cambiarEstadoJefe("pasear");
    }
    j.setFlipX(this.tomy.x > j.sx);
    j.setPosition(j.sx, j.sy + bamboleo).setAngle(angulo).setDepth(j.sy);
    j.sombra.setPosition(j.sx, j.sy - 4).setDepth(j.sy - 1);
  },

  // Mientras el gorila golpea (o está por hacerlo), el mono no lanza cocos
  gorilaAtacando() {
    const j = this.jefe;
    return !!j && this.faseJefe === "activo" && (j.quiereAtacar || ["aviso", "salto", "onda"].includes(j.estado));
  },

  gorilaLlamaMono() {
    if (this.faseJefe !== "activo" || this.reintento) return;
    for (let i = 0; i < 80; i++) {
      const x = Phaser.Math.Between(200, 1080), y = Phaser.Math.Between(430, 600);
      if (!sePuedePisar(x, y) || Math.hypot(x - this.tomy.x, y - this.tomy.y) < 260) continue;
      if (Math.hypot(x - this.jefe.sx, y - this.jefe.sy) < 220) continue;
      const mono = this.crearEnemigo("mono", x, y, x < 640 ? 1 : -1, 0);
      mono.ayudante = true;
      mono.proximoCoco = this.time.now / 1000 + 3;
      Sonido.mono();
      return;
    }
  },

  // Al vencerlo no quedan cocos en el aire
  derrotarJefe(j) {
    this.quitarCocos();
    IslaPlaya.prototype.derrotarJefe.call(this, j);
  },

  // Círculo rojo en el suelo: todo lo que quede afuera está a salvo
  dibujarZonaOnda(t) {
    const g = this.zonaCarga, j = this.jefe, R = AJUSTES_GORILA.radioOnda;
    g.clear();
    g.fillStyle(0xff3b3b, 0.16 + 0.05 * Math.sin(t * 8)).fillEllipse(j.sx, j.sy, R * 2, R * 2 * APLASTE);
    g.lineStyle(6, 0xff3b3b, 0.7).strokeEllipse(j.sx, j.sy, R * 2, R * 2 * APLASTE);
  },

  // Si Tomy pierde, vuelve directo al gorila
  reiniciarJefe() {
    this.quitarCocos();
    IslaPlaya.prototype.reiniciarJefe.call(this);
    this.jefe.sx = 860; this.jefe.sy = 520;
    this.jefe.ataques = 0; this.jefe.quiereAtacar = false;
  },
});
