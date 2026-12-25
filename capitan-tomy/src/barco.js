"use strict";
// =====================================================================
//  Isla del Barco Fantasma (etapa 4).
//  Enemigos: fantasmita (aparece y desaparece), barril saltarín (marca dónde va a caer)
//  y murciélago (vuela en círculos). Jefe: el Capitán Esqueleto.
//  Para probarla directo: http://localhost:8722/?isla=barco   (jefe: &jefe=1)
// =====================================================================

TIPOS.fantasma = { alto: 120, vida: 12, velocidad: 34, mov: "flota", puntos: 20, golpePropio: true };
const AJUSTES_FANTASMA = {
  visible: 4,         // segundos que se ve (se le puede disparar y puede tocar a Tomy)
  oculto: 2,          // segundos casi invisible (no daña ni recibe rayos)
  trasGolpe: 3,
};

TIPOS.barril = { alto: 115, vida: 16, velocidad: 0, mov: "salta", puntos: 20, golpePropio: true };
const AJUSTES_BARRIL = {
  espera: 3,          // segundos quieto (momento para dispararle)
  aviso: 1.6,         // segundos que se ve la marca antes de saltar
  salto: 1.0,
  radio: 80,          // zona donde golpea al caer
};

TIPOS.murcielago = { alto: 85, vida: 6, velocidad: 0.7, mov: "circulo", puntos: 15, altura: 110, radio: 170 };

const AJUSTES_ESQUELETO = {
  alto: 255,
  vida: 160,
  velocidadPaseo: 55,
  tiempoPaseo: 2.5,
  tiempoAviso: 1.8,
  balas: 4,           // balas de cañón por andanada
  cadaBala: 0.7,
  caida: 1.9,         // segundos desde la marca hasta que cae
  radio: 62,
  velocidadSombrero: 330,
  tiempoCansado: 3.2,
  cadaCuantoLlama: 3, // cada cuántos ataques llama un murciélago
};

const ISLA_BARCO = {
  fondo: "fondo-barco",
  iconoJefe: "esqueleto",
  siguiente: "IslaVolcan",
  oleadas: oleadasProgresivas("fantasma", "barril", "murcielago"),
  // Cubierta de tablas (el resto son barandas, mástiles, barriles y el cofre)
  sePuedePisar(x, y) {
    if (x < 150 || x > 1130 || y < 415 || y > 680) return false;
    if (x < 300 && y < 470) return false;    // mástil y sogas de la izquierda
    if (x > 950 && y < 495) return false;    // mástil, escalera y rejilla de la derecha
    if (x < 470 && y > 590) return false;    // baranda de abajo a la izquierda
    if (x > 810 && y > 590) return false;    // baranda de abajo a la derecha
    return true;
  },
};

class IslaBarco extends IslaPlaya {
  constructor() { super("IslaBarco", ISLA_BARCO); }

  preload() {
    super.preload();
    this.cargarImagen("fondo-barco", "arte/fondos/barco-fantasma.jpg");
    this.cargarImagen("fantasma", "arte/propio/fantasma.png");
    this.cargarImagen("barril", "arte/propio/barril.png");
    this.cargarImagen("murcielago", "arte/propio/murcielago.png");
    this.cargarImagen("esqueleto", "arte/propio/esqueleto.png");
  }

  create() {
    this.balas = [];
    this.sombrero = null;
    this.avisos = this.add.graphics().setDepth(4);
    crearTexturasBarco(this);
    super.create();
    if (conTormenta) this.registry.set("tormenta", true);
    if (directoEsqueleto) {   // solo en pruebas: ir directo al jefe
      this.puntos = 400; this.registry.set("puntos", 400); this.nivel = this.calcularNivel();
      this.oleada = this.isla.oleadas.length;
    }
  }

  limpiarBarco() {
    this.balas.forEach(b => b.destroy());
    this.balas = [];
    if (this.sombrero) { this.sombrero.destroy(); this.sombrero = null; }
    this.avisos.clear();
  }

  empezarOleada() {
    this.limpiarBarco();
    super.empezarOleada();
    const t = this.time.now / 1000;
    let barriles = 0, fantasmas = 0;
    for (const e of this.enemigos) {
      if (e.tipo?.mov === "salta") { e.fase = "espera"; e.desdeFase = t + 2 * barriles++; }
      if (e.tipo?.mov === "flota") e.reloj = -1.5 * fantasmas++;
    }
  }

  moverEnemigos(dt, t) {
    this.avisos.clear();
    super.moverEnemigos(dt, t);
  }

  moverEspecial(c, dt, t) {
    if (c.tipo.mov === "flota") return this.moverFantasma(c, dt, t);
    return this.moverBarril(c, dt, t);
  }

  // ---------- Fantasmita ----------
  moverFantasma(c, dt, t) {
    const F = AJUSTES_FANTASMA;
    c.reloj += dt;
    const ciclo = Math.max(0, c.reloj) % (F.visible + F.oculto);
    c.oculto = ciclo > F.visible;
    c.setAlpha(c.oculto ? 0.22 : 0.95);
    c.setFlipX(this.tomy.x > c.sx);
    if (t >= (c.quietoHasta || 0)) {
      const dx = this.tomy.x - c.sx, dy = this.tomy.y - c.sy, d = Math.hypot(dx, dy) || 1;
      const nx = c.sx + dx / d * c.tipo.velocidad * dt, ny = c.sy + dy / d * c.tipo.velocidad * dt;
      if (sePuedePisar(nx, ny)) { c.sx = nx; c.sy = ny; }
      if (!c.oculto && t >= this.protegidoHasta && Math.abs(c.sx - this.tomy.x) < 75 &&
          Math.abs(c.sy - this.tomy.y) < 45) {
        c.quietoHasta = t + F.trasGolpe;
        this.recibirGolpe(c, t);
      }
    }
    return { angulo: Math.sin(t * 2 + c.x0) * 6, bamboleo: -14 + Math.sin(t * 3 + c.x0) * 9 };
  }

  // Mientras está oculto no se le apunta ni lo dañan los rayos
  enemigosEnAlcance() { return super.enemigosEnAlcance().filter(e => !e.oculto); }

  impacto(enemigo, x, y, dano) {
    if (enemigo.oculto && dano < 8) return;   // las bombas sí lo alcanzan
    return super.impacto(enemigo, x, y, dano);
  }

  // ---------- Barril saltarín ----------
  moverBarril(c, dt, t) {
    const B = AJUSTES_BARRIL, tiempo = t - c.desdeFase;
    const pasar = (fase) => { c.fase = fase; c.desdeFase = t; };
    const marca = (k) => {
      const g = this.avisos, R = B.radio;
      g.fillStyle(0xff3b3b, 0.25).fillEllipse(c.fx, c.fy, R * 2, R * 2 * APLASTE);
      g.lineStyle(5, 0xff3b3b, 0.95).strokeEllipse(c.fx, c.fy, R * 2, R * 2 * APLASTE);
      g.fillStyle(0xff3b3b, 0.35).fillEllipse(c.fx, c.fy, R * 2 * k, R * 2 * k * APLASTE);
    };
    if (c.fase === "espera") {
      c.setFlipX(this.tomy.x > c.sx);
      const otro = this.enemigos.some(e => e !== c && e.vida > 0 && (e.fase === "aviso" || e.fase === "salta"));
      if (tiempo > B.espera && !otro) {
        c.fx = this.tomy.x; c.fy = this.tomy.y;    // caerá donde está Tomy AHORA
        Sonido.aviso();
        pasar("aviso");
      }
      return { angulo: Math.sin(t * 3 + c.x0) * 3, bamboleo: 0 };
    }
    if (c.fase === "aviso") {
      marca(Math.min(1, tiempo / (B.aviso + B.salto)));
      if (tiempo > B.aviso) { c.ox = c.sx; c.oy = c.sy; Sonido.lanzar(); pasar("salta"); }
      return { angulo: Math.sin(t * 30) * 8, bamboleo: 0 };
    }
    const k = Math.min(1, tiempo / B.salto);
    marca(Math.min(1, (B.aviso + tiempo) / (B.aviso + B.salto)));
    c.sx = c.ox + (c.fx - c.ox) * k; c.sy = c.oy + (c.fy - c.oy) * k;
    if (k >= 1) {
      Sonido.coco();
      this.cameras.main.shake(180, 0.007);
      this.humo.emitParticleAt(c.sx - 40, c.sy - 6, 4);
      this.humo.emitParticleAt(c.sx + 40, c.sy - 6, 4);
      pasar("espera");
      const d = Math.hypot(this.tomy.x - c.fx, (this.tomy.y - c.fy) / APLASTE);
      if (d < B.radio + 15 && t >= this.protegidoHasta) this.recibirGolpe(c, t);
    }
    return { angulo: k * 360 * (c.fx > c.ox ? 1 : -1), bamboleo: -Math.sin(k * Math.PI) * 150 };
  }

  // El Capitán Esqueleto no daña al tocarlo: su peligro son las balas y el sombrero
  revisarGolpes(t) {
    const j = this.jefe;
    if (!j || j.llegando) return super.revisarGolpes(t);
    j.llegando = true;
    super.revisarGolpes(t);
    j.llegando = false;
  }

  recibirGolpe(c, t) {
    super.recibirGolpe(c, t);
    if (this.reintento) this.limpiarBarco();   // perdió: se limpian las balas y los avisos
  }

  descargaTormenta(dana) {
    super.descargaTormenta(dana);
    this.balas.forEach(b => b.destroy());
    this.balas = [];
  }

  // =====================================================================
  //  Jefe: el Capitán Esqueleto
  //  Alterna cañonazos (marcas donde está Tomy) y el sombrero bumerán (va y vuelve).
  // =====================================================================
  empezarJefe() {
    this.limpiarBarco();
    super.empezarJefe();
  }

  crearJefe() {
    const A = AJUSTES_ESQUELETO;
    const j = this.add.image(800, 500, "esqueleto").setOrigin(0.5, 1).setAlpha(0);
    j.setScale(A.alto / j.height); j.escalaBase = j.scale;
    j.esJefe = true; j.vida = A.vida; j.vidaMax = A.vida; j.ataques = 0;
    j.sx = 800; j.sy = 500; j.altura = 0; j.x0 = 800; j.objetivoY = 500;
    j.llegando = true; j.estado = "llegando"; j.desdeEstado = 0;
    j.sombra = this.add.ellipse(800, 496, 190, 34, 0x000000, 0.35).setAlpha(0);
    j.brilloAviso = this.add.image(0, 0, "escudo").setTint(0xff3b3b).setBlendMode("ADD").setVisible(false);
    this.jefe = j;
    this.enemigos.push(j);
    Sonido.jefeLlega();
    this.cameras.main.shake(1500, 0.006);
    this.tweens.add({ targets: [j, j.sombra], alpha: { from: 0, to: 1 }, duration: 2000,
      onComplete: () => { j.llegando = false; this.cambiarEstadoJefe("pasear"); } });
  }

  cambiarEstadoJefe(estado) {
    const j = this.jefe, A = AJUSTES_ESQUELETO;
    j.estado = estado; j.desdeEstado = this.time.now / 1000;
    j.brilloAviso.setVisible(false);
    j.setScale(j.escalaBase);
    if (estado === "aviso") {
      j.ataques++;
      j.ataque = j.ataques % 2 ? "canones" : "sombrero";
      if (j.ataque === "sombrero") {
        const dx = this.tomy.x - j.sx, dy = this.tomy.y - j.sy, d = Math.hypot(dx, dy) || 1;
        const largo = Math.min(560, d + 140);        // pasa un poco más allá de Tomy
        j.fin = { x: j.sx + dx / d * largo, y: j.sy + dy / d * largo };
      }
      j.brilloAviso.setVisible(true);
      Sonido.aviso();
    } else if (estado === "canones") {
      j.lanzadas = 0;
    } else if (estado === "sombrero") {
      this.sombrero = this.add.image(j.sx, j.sy - 60, "sombrero");
      this.sombrero.sx = j.sx; this.sombrero.sy = j.sy; this.sombrero.vuelve = false;
      Sonido.lanzar();
    } else if (estado === "cansado") {
      if (j.ataques % A.cadaCuantoLlama === 0) this.esqueletoLlama();
    }
  }

  esqueletoLlama() {
    if (this.enemigos.some(e => e.ayudante && e.vida > 0)) return;
    const x = this.tomy.x < 640 ? 840 : 440;
    this.crearEnemigo("murcielago", x, 540, x < 640 ? 1 : -1, 0).ayudante = true;
    Sonido.llamar();
  }

  moverJefe(dt, t) {
    const j = this.jefe, A = AJUSTES_ESQUELETO;
    if (!j || j.vida <= 0 || j.llegando) return;
    const tiempo = t - j.desdeEstado;
    let angulo = 0, bamboleo = 0;
    if (j.estado === "pasear") {
      const dx = Phaser.Math.Clamp(this.tomy.x, 420, 860) - j.sx;
      const dy = Phaser.Math.Clamp(this.tomy.y, 470, 580) - j.sy, d = Math.hypot(dx, dy);
      if (d > 5 && Math.hypot(this.tomy.x - j.sx, this.tomy.y - j.sy) > 260) {
        const v = Math.min(A.velocidadPaseo * dt, d);
        j.sx += dx / d * v; j.sy += dy / d * v;
        angulo = Math.sin(t * 6) * 4; bamboleo = Math.abs(Math.sin(t * 6)) * -6;
      }
      if (tiempo > A.tiempoPaseo) this.cambiarEstadoJefe("aviso");
    } else if (j.estado === "aviso") {
      const k = 0.5 + 0.5 * Math.sin(t * 12);
      angulo = Math.sin(t * 24) * 5;
      j.brilloAviso.setPosition(j.sx, j.sy - A.alto * 0.5).setScale(1.4 + k * 0.15)
        .setAlpha(0.45 + k * 0.3).setDepth(j.sy - 1);
      if (j.ataque === "sombrero") this.dibujarRuta(j.sx, j.sy, j.fin, t);
      if (tiempo > A.tiempoAviso) this.cambiarEstadoJefe(j.ataque);
    } else if (j.estado === "canones") {
      angulo = Math.sin(t * 9) * 5;
      if (j.lanzadas < A.balas && tiempo >= j.lanzadas * A.cadaBala) { this.nuevaBala(t); j.lanzadas++; }
      if (j.lanzadas >= A.balas && !this.balas.length) this.cambiarEstadoJefe("cansado");
    } else if (j.estado === "sombrero") {
      this.moverSombrero(dt, t);
      if (this.reintento) return;
      if (!this.sombrero) this.cambiarEstadoJefe("cansado");
    } else if (j.estado === "cansado") {
      const k = Math.sin(t * 7) * 0.025;
      j.setScale(j.escalaBase * (1.03 - k), j.escalaBase * (0.93 + k));
      angulo = Math.sin(t * 3) * 4;
      if (Math.random() < 0.15) this.estrellas.emitParticleAt(j.sx + Phaser.Math.Between(-50, 50), j.sy - A.alto - 5);
      if (tiempo > A.tiempoCansado) this.cambiarEstadoJefe("pasear");
    }
    this.moverBalas(t);
    if (this.reintento) return;
    j.setFlipX(this.tomy.x > j.sx);
    j.setPosition(j.sx, j.sy + bamboleo).setAngle(angulo).setDepth(j.sy);
    j.sombra.setPosition(j.sx, j.sy - 4).setDepth(j.sy - 1);
  }

  // Línea roja por donde pasará el sombrero
  dibujarRuta(x, y, fin, t) {
    const g = this.avisos;
    g.lineStyle(90, 0xff3b3b, 0.2 + 0.05 * Math.sin(t * 8)).lineBetween(x, y - 10, fin.x, fin.y - 10);
    g.fillStyle(0xff3b3b, 0.3).fillEllipse(fin.x, fin.y - 10, 90, 90 * APLASTE);
  }

  moverSombrero(dt, t) {
    const h = this.sombrero, j = this.jefe;
    if (!h) return;
    const meta = h.vuelve ? { x: j.sx, y: j.sy } : j.fin;
    this.dibujarRuta(j.sx, j.sy, j.fin, t);
    const dx = meta.x - h.sx, dy = meta.y - h.sy, d = Math.hypot(dx, dy), paso = AJUSTES_ESQUELETO.velocidadSombrero * dt;
    if (d <= paso) {
      if (h.vuelve) { h.destroy(); this.sombrero = null; return; }
      h.vuelve = true;
    } else { h.sx += dx / d * paso; h.sy += dy / d * paso; }
    h.setPosition(h.sx, h.sy - 55).setDepth(h.sy + 1);
    h.angle += 620 * dt;
    if (t >= this.protegidoHasta && Math.abs(h.sx - this.tomy.x) < 65 && Math.abs(h.sy - this.tomy.y) < 42) {
      this.recibirGolpe({ sx: h.sx, sy: h.sy }, t);
    }
  }

  // ---------- Balas de cañón ----------
  nuevaBala(t) {
    const j = this.jefe;
    const bala = this.add.image(j.sx, j.sy - 150, "bala").setDepth(3500);
    Object.assign(bala, { x0: j.sx, y0: j.sy - 150, fx: this.tomy.x, fy: this.tomy.y - 12, inicio: t });
    this.balas.push(bala);
    Sonido.lanzar();
  }

  moverBalas(t) {
    const g = this.avisos, A = AJUSTES_ESQUELETO, R = A.radio;
    for (let i = this.balas.length - 1; i >= 0; i--) {
      const b = this.balas[i], k = Math.min(1, (t - b.inicio) / A.caida);
      g.fillStyle(0xff3b3b, 0.22).fillEllipse(b.fx, b.fy, R * 2, R * 2 * APLASTE);
      g.lineStyle(5, 0xff3b3b, 0.95).strokeEllipse(b.fx, b.fy, R * 2, R * 2 * APLASTE);
      g.fillStyle(0xff3b3b, 0.35).fillEllipse(b.fx, b.fy, R * 2 * k, R * 2 * k * APLASTE);
      b.setPosition(b.x0 + (b.fx - b.x0) * k, b.y0 + (b.fy - 20 - b.y0) * k - Math.sin(k * Math.PI) * 260);
      if (k < 1) continue;
      this.balas.splice(i, 1);
      b.destroy();
      Sonido.coco();
      this.humo.emitParticleAt(b.fx, b.fy - 8, 7);
      this.cameras.main.shake(140, 0.006);
      const d = Math.hypot(this.tomy.x - b.fx, (this.tomy.y - 12 - b.fy) / APLASTE);
      if (d < R + 10 && t >= this.protegidoHasta) {
        this.recibirGolpe({ sx: b.fx, sy: b.fy }, t);
        if (this.reintento) return;
      }
    }
  }

  reiniciarJefe() {
    this.limpiarBarco();
    super.reiniciarJefe();
    this.jefe.sx = 800; this.jefe.sy = 500; this.jefe.ataques = 0;
  }

  derrotarJefe(j) {
    this.limpiarBarco();
    super.derrotarJefe(j);
  }

  // Todavía no tiene premio propio: celebra y se viaja al Volcán
  aparecerFruta() {
    this.victoria();
    this.time.delayedCall(5000, () => this.viajarA(this.isla.siguiente));
  }
}

// Texturas propias del barco (hechas en el juego)
function crearTexturasBarco(escena) {
  const lienzo = (clave, w, h, dibujar) => {
    if (escena.textures.exists(clave)) return;
    const t = escena.textures.createCanvas(clave, w, h);
    dibujar(t.getContext());
    t.refresh();
  };
  // Bala de cañón, con borde claro para que se vea de noche
  lienzo("bala", 56, 56, (c) => {
    c.fillStyle = "#23232e"; c.strokeStyle = "#ffd54f"; c.lineWidth = 4;
    c.beginPath(); c.arc(28, 28, 23, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.6)"; c.beginPath(); c.arc(20, 19, 6, 0, Math.PI * 2); c.fill();
  });
  // Sombrero bumerán
  lienzo("sombrero", 120, 80, (c) => {
    c.fillStyle = "#252a55"; c.strokeStyle = "#ffd54f"; c.lineWidth = 5; c.lineJoin = "round";
    c.beginPath(); c.moveTo(6, 56); c.quadraticCurveTo(20, 40, 32, 42); c.quadraticCurveTo(36, 8, 60, 8);
    c.quadraticCurveTo(84, 8, 88, 42); c.quadraticCurveTo(100, 40, 114, 56); c.quadraticCurveTo(60, 80, 6, 56);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(60, 38, 9, 0, Math.PI * 2); c.fill();
  });
}
