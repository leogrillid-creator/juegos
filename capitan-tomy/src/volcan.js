"use strict";
// =====================================================================
//  Isla Volcán (etapa 5, el gran final).
//  Enemigos: gota de lava (sube y baja), dragoncito (vuela en círculos)
//  y gólem de roca (quieto, lanza piedras con marca). Jefe: el Capitán Lava,
//  que junta ataques que Tomy ya conoce: lluvia de rocas, embestida y pisotón.
//  Para probarla directo: http://localhost:8722/?isla=volcan   (jefe: &jefe=1)
// =====================================================================

TIPOS.lava = { alto: 112, vida: 20, velocidad: 45, mov: "vertical", puntos: 20 };
TIPOS.dragon = { alto: 95, vida: 10, velocidad: 0.7, mov: "circulo", puntos: 15, altura: 110, radio: 170 };
TIPOS.golem = { alto: 145, vida: 24, velocidad: 0, mov: "piedra", puntos: 25 };

const AJUSTES_GOLEM = { espera: 3.5, caida: 2.2, radio: 70 };

const AJUSTES_LAVA = {
  alto: 270,
  vida: 180,
  velocidadPaseo: 55,
  tiempoPaseo: 2.5,
  tiempoAviso: 1.8,      // antes de la lluvia de rocas
  avisoEmbestida: 2.6,   // la embestida también: con 1,8 s no alcanzaba a apartarse
  avisoPisoton: 2.8,     // el pisotón avisa más: hay que alejarse harto
  rocas: 5,
  cadaRoca: 0.65,
  caida: 1.9,
  radio: 62,
  velocidadEmbestida: 380,
  largoEmbestida: 520,
  radioPisoton: 250,
  tiempoCansado: 3.4,
  cadaCuantoLlama: 3,
};

// Plataforma de roca (ovalada, con los costados amplios; alrededor hay lava)
function pisarVolcan(x, y) {
  if (((x - 640) / 530) ** 4 + ((y - 530) / 150) ** 4 > 1) return false;
  if (x > 1010 && y > 600) return false;   // el botón de bomba
  return true;
}

const ISLA_VOLCAN = {
  fondo: "fondo-volcan",
  iconoJefe: "capitan-lava",
  oleadas: oleadasProgresivas("lava", "dragon", "golem"),
  sePuedePisar: pisarVolcan,
};

class IslaVolcan extends IslaPlaya {
  constructor() { super("IslaVolcan", ISLA_VOLCAN); }

  preload() {
    super.preload();
    this.cargarImagen("fondo-volcan", "arte/fondos/isla-volcan.jpg");
    for (const n of ["lava", "dragon", "golem", "roca", "capitan-lava"]) this.cargarImagen(n, `arte/propio/${n}.png`);
  }

  create() {
    this.rocas = [];
    this.avisos = this.add.graphics().setDepth(4);
    super.create();
    if (conTormenta) this.registry.set("tormenta", true);
    if (directoLava) {   // solo en pruebas: ir directo al jefe
      this.puntos = 450; this.registry.set("puntos", 450); this.nivel = this.calcularNivel();
      this.oleada = this.isla.oleadas.length;
    }
  }

  limpiarVolcan() {
    this.rocas.forEach(r => r.destroy());
    this.rocas = [];
    this.avisos.clear();
  }

  empezarOleada() {
    this.limpiarVolcan();
    super.empezarOleada();
    const t = this.time.now / 1000;
    let golems = 0;
    for (const e of this.enemigos) if (e.tipo?.mov === "piedra") e.proxima = t + 3 + 1.8 * golems++;
  }

  moverEnemigos(dt, t) {
    this.avisos.clear();
    super.moverEnemigos(dt, t);
    this.moverRocas(t);
  }

  // ---------- Gólem de roca: se sacude y lanza una piedra donde está Tomy ----------
  moverEspecial(c, dt, t) {
    const G = AJUSTES_GOLEM;
    c.setFlipX(this.tomy.x > c.sx);
    if (t >= c.proxima && !this.rocas.length) {
      this.nuevaRoca(t, c.sx, c.sy - 110, G.caida, G.radio);
      c.proxima = t + G.espera + G.caida;
    }
    const porLanzar = c.proxima - t < 1 && !this.rocas.length;
    return { angulo: porLanzar ? Math.sin(t * 30) * 7 : Math.sin(t * 2 + c.x0) * 2, bamboleo: 0 };
  }

  // ---------- Piedras que caen (gólem y jefe) ----------
  nuevaRoca(t, x0, y0, caida, radio) {
    const roca = this.add.image(x0, y0, "roca").setDisplaySize(66, 66).setDepth(3500);
    Object.assign(roca, { x0, y0, fx: this.tomy.x, fy: this.tomy.y - 12, inicio: t, caida, radio });
    this.rocas.push(roca);
    Sonido.lanzar();
  }

  moverRocas(t) {
    const g = this.avisos;
    for (let i = this.rocas.length - 1; i >= 0; i--) {
      const r = this.rocas[i], k = Math.min(1, (t - r.inicio) / r.caida), R = r.radio;
      marcaRedonda(g, r.fx, r.fy, R, k);
      r.setPosition(r.x0 + (r.fx - r.x0) * k, r.y0 + (r.fy - 20 - r.y0) * k - Math.sin(k * Math.PI) * 260);
      r.angle = k * 540;
      if (k < 1) continue;
      this.rocas.splice(i, 1);
      r.destroy();
      Sonido.coco();
      this.humo.emitParticleAt(r.fx, r.fy - 8, 7);
      this.cameras.main.shake(130, 0.005);
      const d = Math.hypot(this.tomy.x - r.fx, (this.tomy.y - 12 - r.fy) / APLASTE);
      if (d < R + 10 && t >= this.protegidoHasta) {
        this.recibirGolpe({ sx: r.fx, sy: r.fy }, t);
        if (this.reintento) return;
      }
    }
  }

  recibirGolpe(c, t) {
    super.recibirGolpe(c, t);
    if (this.reintento) this.limpiarVolcan();   // perdió: se limpian piedras y avisos
  }

  descargaTormenta(dana) {
    super.descargaTormenta(dana);
    this.rocas.forEach(r => r.destroy());
    this.rocas = [];
  }

  // =====================================================================
  //  Jefe: el Capitán Lava
  // =====================================================================
  empezarJefe() {
    this.limpiarVolcan();
    super.empezarJefe();
  }

  crearJefe() {
    const A = AJUSTES_LAVA;
    const j = this.add.image(830, 500, "capitan-lava").setOrigin(0.5, 1).setAlpha(0);
    j.setScale(A.alto / j.height); j.escalaBase = j.scale;
    j.esJefe = true; j.vida = A.vida; j.vidaMax = A.vida; j.ataques = 0;
    j.sx = 830; j.sy = 500; j.altura = 0; j.x0 = 830; j.objetivoY = 500;
    j.llegando = true; j.estado = "llegando"; j.desdeEstado = 0;
    j.sombra = this.add.ellipse(830, 496, 210, 36, 0x000000, 0.35).setAlpha(0);
    j.brilloAviso = this.add.image(0, 0, "escudo").setTint(0xff3b3b).setBlendMode("ADD").setVisible(false);
    this.jefe = j;
    this.enemigos.push(j);
    Sonido.jefeLlega();
    this.cameras.main.shake(2000, 0.008);
    this.tweens.add({ targets: [j, j.sombra], alpha: { from: 0, to: 1 }, duration: 2000,
      onComplete: () => { j.llegando = false; this.cambiarEstadoJefe("pasear"); } });
  }

  cambiarEstadoJefe(estado) {
    const j = this.jefe, A = AJUSTES_LAVA;
    j.estado = estado; j.desdeEstado = this.time.now / 1000;
    j.brilloAviso.setVisible(false);
    j.setScale(j.escalaBase);
    if (estado === "aviso") {
      j.ataque = ["rocas", "embestida", "pisoton"][j.ataques++ % 3];
      if (j.ataque === "embestida") {
        const dx = this.tomy.x - j.sx, dy = this.tomy.y - j.sy, d = Math.hypot(dx, dy) || 1;
        j.dir = { x: dx / d, y: dy / d };
        j.fin = { x: j.sx, y: j.sy };
        for (let l = 10; l <= A.largoEmbestida; l += 10) {
          const nx = j.sx + j.dir.x * l, ny = j.sy + j.dir.y * l;
          if (!sePuedePisar(nx, ny)) break;
          j.fin = { x: nx, y: ny };
        }
      }
      j.brilloAviso.setVisible(true);
      Sonido.aviso();
    } else if (estado === "rocas") {
      j.lanzadas = 0;
    } else if (estado === "embestida") {
      Sonido.carga();
      this.cameras.main.shake(300, 0.006);
    } else if (estado === "cansado") {
      if (j.ataques % A.cadaCuantoLlama === 0) this.lavaLlama();
    }
  }

  lavaLlama() {
    if (this.enemigos.some(e => e.ayudante && e.vida > 0)) return;
    const x = this.tomy.x < 640 ? 840 : 440;
    this.crearEnemigo("dragon", x, 540, x < 640 ? 1 : -1, 0).ayudante = true;
    Sonido.llamar();
  }

  moverJefe(dt, t) {
    const j = this.jefe, A = AJUSTES_LAVA;
    if (!j || j.vida <= 0 || j.llegando || this.reintento) return;
    const tiempo = t - j.desdeEstado, g = this.avisos;
    let angulo = 0, bamboleo = 0;
    if (j.estado === "pasear") {
      const dx = Phaser.Math.Clamp(this.tomy.x, 420, 860) - j.sx;
      const dy = Phaser.Math.Clamp(this.tomy.y, 470, 590) - j.sy, d = Math.hypot(dx, dy);
      if (d > 5 && Math.hypot(this.tomy.x - j.sx, this.tomy.y - j.sy) > 260) {
        const v = Math.min(A.velocidadPaseo * dt, d);
        j.sx += dx / d * v; j.sy += dy / d * v;
        angulo = Math.sin(t * 5) * 4; bamboleo = Math.abs(Math.sin(t * 5)) * -6;
      }
      if (tiempo > A.tiempoPaseo) this.cambiarEstadoJefe("aviso");
    } else if (j.estado === "aviso") {
      const k = 0.5 + 0.5 * Math.sin(t * 12);
      const dura = { rocas: A.tiempoAviso, embestida: A.avisoEmbestida, pisoton: A.avisoPisoton }[j.ataque];
      angulo = Math.sin(t * 22) * 5;
      j.brilloAviso.setPosition(j.sx, j.sy - A.alto * 0.5).setScale(1.5 + k * 0.15)
        .setAlpha(0.45 + k * 0.3).setDepth(j.sy - 1);
      if (j.ataque === "embestida") this.dibujarEmbestida(j, t);
      if (j.ataque === "pisoton") {
        marcaRedonda(g, j.sx, j.sy - 10, A.radioPisoton, Math.min(1, tiempo / dura));
        bamboleo = -Math.abs(Math.sin(t * 6)) * 14;
      }
      if (tiempo > dura) {
        if (j.ataque === "pisoton") this.pisoton(t); else this.cambiarEstadoJefe(j.ataque);
      }
    } else if (j.estado === "rocas") {
      angulo = Math.sin(t * 9) * 6;
      if (j.lanzadas < A.rocas && tiempo >= j.lanzadas * A.cadaRoca) {
        this.nuevaRoca(t, j.sx, j.sy - 200, A.caida, A.radio);
        j.lanzadas++;
      }
      if (j.lanzadas >= A.rocas && !this.rocas.length) this.cambiarEstadoJefe("cansado");
    } else if (j.estado === "embestida") {
      this.dibujarEmbestida(j, t);
      const dx = j.fin.x - j.sx, dy = j.fin.y - j.sy, d = Math.hypot(dx, dy);
      const v = Math.min(A.velocidadEmbestida * dt, d);
      if (d > 2) { j.sx += dx / d * v; j.sy += dy / d * v; }
      angulo = (j.dir.x < 0 ? -1 : 1) * 14;
      this.humo.emitParticleAt(j.sx - j.dir.x * 70, j.sy - 10);
      if (d <= 2) this.cambiarEstadoJefe("cansado");
    } else if (j.estado === "cansado") {
      const k = Math.sin(t * 7) * 0.025;
      j.setScale(j.escalaBase * (1.03 - k), j.escalaBase * (0.93 + k));
      angulo = Math.sin(t * 3) * 3;
      if (Math.random() < 0.15) this.estrellas.emitParticleAt(j.sx + Phaser.Math.Between(-50, 50), j.sy - A.alto - 5);
      if (tiempo > A.tiempoCansado) this.cambiarEstadoJefe("pasear");
    }
    if (this.reintento) return;
    j.setFlipX(j.estado === "embestida" ? j.dir.x > 0 : this.tomy.x > j.sx);
    j.setPosition(j.sx, j.sy + bamboleo).setAngle(angulo).setDepth(j.sy);
    j.sombra.setPosition(j.sx, j.sy - 4).setDepth(j.sy - 1);
  }

  dibujarEmbestida(j, t) {
    const g = this.avisos;
    g.lineStyle(150, 0xff3b3b, 0.22 + 0.05 * Math.sin(t * 8)).lineBetween(j.sx, j.sy - 10, j.fin.x, j.fin.y - 10);
    g.fillStyle(0xff3b3b, 0.3).fillEllipse(j.fin.x, j.fin.y - 10, 130, 130 * APLASTE);
  }

  // Golpea el suelo: daña solo a quien siga dentro del círculo marcado
  pisoton(t) {
    const j = this.jefe, R = AJUSTES_LAVA.radioPisoton;
    Sonido.coco();
    this.cameras.main.shake(400, 0.012);
    for (let i = -3; i <= 3; i++) this.humo.emitParticleAt(j.sx + i * R / 3.5, j.sy - 6, 3);
    const d = Math.hypot(this.tomy.x - j.sx, (this.tomy.y - j.sy) / APLASTE);
    this.cambiarEstadoJefe("cansado");
    if (d < R && t >= this.protegidoHasta) this.recibirGolpe(j, t);
  }

  reiniciarJefe() {
    this.limpiarVolcan();
    super.reiniciarJefe();
    this.jefe.sx = 830; this.jefe.sy = 500; this.jefe.ataques = 0;
  }

  derrotarJefe(j) {
    this.limpiarVolcan();
    super.derrotarJefe(j);
  }

  // ---------- Gran final ----------
  aparecerFruta() {
    this.victoria();
    const texto = this.add.text(640, 260, "¡GANASTE,\nCAPITÁN TOMY!", {
      fontFamily: "Arial Black, Arial", fontSize: "86px", color: "#ffd54f", align: "center",
      stroke: "#1a1a2e", strokeThickness: 14,
    }).setOrigin(0.5).setDepth(6000).setScale(0);
    this.tweens.add({ targets: texto, scale: 1, duration: 700, ease: "Back.Out" });
    for (let i = 1; i <= 2; i++) this.time.delayedCall(i * 4000, () => this.victoria());
    // La aventura vuelve a empezar en la playa, conservando los poderes
    this.time.delayedCall(12000, () => this.viajarA("IslaPlaya"));
  }
}

// Marca roja en el suelo que se va llenando (k de 0 a 1)
function marcaRedonda(g, x, y, R, k) {
  g.fillStyle(0xff3b3b, 0.22).fillEllipse(x, y, R * 2, R * 2 * APLASTE);
  g.lineStyle(5, 0xff3b3b, 0.95).strokeEllipse(x, y, R * 2, R * 2 * APLASTE);
  g.fillStyle(0xff3b3b, 0.35).fillEllipse(x, y, R * 2 * k, R * 2 * k * APLASTE);
}
