"use strict";
// =====================================================================
//  Isla de Hielo (etapa 3). Usa todo lo de la Isla Playa y agrega
//  pingüino (se desliza), muñeco de nieve (bolas que ruedan) y osito polar
//  (escudo de hielo). Falta su jefe, la morsa pirata.
//  Para probarla directo: http://localhost:8722/?isla=hielo
//  La silla NO resbala: sería mucho más difícil de controlar.
// =====================================================================

TIPOS.pinguino = { alto: 115, vida: 4, velocidad: 430, mov: "desliza", puntos: 15, golpePropio: true };
const AJUSTES_PINGUINO = {
  espera: 3.5,        // segundos de pie entre deslizamientos (momento para dispararle)
  aviso: 1.8,         // segundos que se ve la línea antes de deslizarse
  largo: 600,         // distancia máxima del deslizamiento
  altoDesliza: 85,    // alto en pantalla cuando va de guata
  mitadFranja: 45,    // zona donde golpea
};

TIPOS.muneco = { alto: 150, vida: 5, velocidad: 0, mov: "bolas", puntos: 15 };
const AJUSTES_BOLA = {
  cadaCuanto: 5,      // segundos entre bolas de un mismo muñeco
  aviso: 1.1,         // segundos que se sacude antes de lanzar
  velocidad: 170,     // píxeles por segundo (igual que la silla)
  maximo: 2,          // bolas a la vez
  minima: 230,        // no lanza si Tomy está más cerca que esto (no alcanzaría a reaccionar)
};

TIPOS.osito = { alto: 125, vida: 4, velocidad: 34, mov: "camina", puntos: 25 };
const AJUSTES_OSITO = {
  escudo: 3,          // rayos que aguanta el escudo de hielo
  trasGolpe: 3.5,     // descanso después de golpear a Tomy
};

const ISLA_HIELO = {
  fondo: "fondo-hielo",
  iconoJefe: "morsa",   // su jefe está en morsa.js
  oleadas: [
    ["pinguino", "muneco"],
    ["osito", "pinguino", "muneco"],
    ["osito", "pinguino", "muneco", "muneco"],
  ],
  // Claro de nieve (el resto son el mar, cristales, cofre, ancla y barriles)
  sePuedePisar(x, y) {
    if (x < 90 || x > 1190 || y < 345 || y > 690) return false;
    if (x < 290 && y < 430) return false;    // cofre y rocas de la izquierda
    if (x > 1000 && y < 470) return false;   // rocas, cristales y ancla de la derecha
    if (x < 420 && y > 610) return false;    // rocas abajo a la izquierda
    if (x > 1030 && y > 500) return false;   // barriles abajo a la derecha (y el botón de bomba)
    return true;
  },
};

class IslaHielo extends IslaPlaya {
  constructor() { super("IslaHielo", ISLA_HIELO); }

  preload() {
    super.preload();
    this.cargarImagen("fondo-hielo", "arte/fondos/isla-hielo.jpg");
    this.cargarImagen("pinguino", "arte/propio/pinguino.png");
    this.cargarImagen("pinguino-desliza", "arte/propio/pinguino-desliza.png");
    this.cargarImagen("muneco", "arte/propio/muneco.png");
    this.cargarImagen("osito", "arte/propio/osito.png");
    this.cargarImagen("morsa", "arte/propio/morsa.png");
  }

  create() {
    this.bolas = [];
    this.escudos = [];
    this.carambanos = [];
    this.lineasHielo = this.add.graphics().setDepth(4);   // avisos en la nieve
    crearTexturasHielo(this);
    super.create();
    if (conTormenta) this.registry.set("tormenta", true);
    // Solo en pruebas: saltar las oleadas e ir directo a la morsa
    if (directoMorsa) {
      this.puntos = 220; this.registry.set("puntos", 220); this.nivel = this.calcularNivel();
      this.oleada = this.isla.oleadas.length;
    }
  }

  limpiarHielo() {
    this.bolas.forEach(b => { b.sombra.destroy(); b.destroy(); });
    this.bolas = [];
    this.escudos.forEach(e => e.destroy());
    this.escudos = [];
    this.quitarCarambanos();
    this.lineasHielo.clear();
  }

  empezarOleada() {
    this.limpiarHielo();
    super.empezarOleada();
    const t = this.time.now / 1000;
    let lanzadores = 0;
    for (const e of this.enemigos) {
      if (e.tipo?.mov === "bolas") e.proximaBola = t + 3 + 2.5 * lanzadores++;   // lanzan por turnos
      if (e.tipo?.mov === "desliza") { e.fase = "espera"; e.desdeFase = t; }
      if (e.tipo?.mov === "camina") {
        e.hielo = AJUSTES_OSITO.escudo;
        e.burbuja = this.add.image(e.x, e.y, "escudoHielo").setAlpha(0);
        this.escudos.push(e.burbuja);
      }
    }
  }

  moverEnemigos(dt, t) {
    this.lineasHielo.clear();
    super.moverEnemigos(dt, t);
    this.moverBolas(dt, t);
    // El escudo de hielo sigue al osito
    for (const e of this.enemigos) {
      if (!e.burbuja) continue;
      e.burbuja.setVisible(e.vida > 0 && e.hielo > 0).setAlpha(e.alpha * (0.55 + e.hielo * 0.15))
        .setPosition(e.x, e.y - TIPOS.osito.alto * 0.5).setDepth(e.depth + 1);
    }
  }

  moverEspecial(c, dt, t) {
    if (c.tipo.mov === "desliza") return this.moverPinguino(c, dt, t);
    if (c.tipo.mov === "bolas") return this.moverMuneco(c, dt, t);
    return this.moverOsito(c, dt, t);
  }

  // Un pingüino avisando o deslizándose (mientras tanto nadie más ataca de lejos)
  pinguinoAtacando() {
    return this.enemigos.some(e => e.vida > 0 && (["turno", "aviso", "desliza"].includes(e.fase)));
  }

  // ---------- Pingüino ----------
  ponerPose(c, textura, alto) {
    c.setTexture(textura);
    c.escalaBase = alto / c.height;
    c.setScale(c.escalaBase);
  }

  moverPinguino(c, dt, t) {
    const P = AJUSTES_PINGUINO, tiempo = t - c.desdeFase;
    const pasar = (fase) => { c.fase = fase; c.desdeFase = t; };
    if (c.fase === "espera") {
      c.setFlipX(this.tomy.x > c.sx);
      // Pide su turno: desde ese momento los muñecos no lanzan más
      if (tiempo > P.espera && !this.pinguinoAtacando()) pasar("turno");
      return { angulo: Math.sin(t * 4 + c.x0) * 4, bamboleo: -Math.abs(Math.sin(t * 4 + c.x0)) * 4 };
    }
    if (c.fase === "turno") {
      // Espera a que no queden bolas rodando: un solo peligro a la vez
      c.setFlipX(this.tomy.x > c.sx);
      if (!this.bolas.length && !this.enemigos.some(e => e.vida > 0 && e.avisoBola)) {
        // Apunta por donde está Tomy AHORA y sigue de largo hasta donde se pueda
        const dx = this.tomy.x - c.sx, dy = this.tomy.y - c.sy, d = Math.hypot(dx, dy) || 1;
        c.dirX = dx / d; c.dirY = dy / d;
        c.finX = c.sx; c.finY = c.sy;
        for (let l = 10; l <= P.largo; l += 10) {
          const nx = c.sx + c.dirX * l, ny = c.sy + c.dirY * l;
          if (!sePuedePisar(nx, ny)) break;
          c.finX = nx; c.finY = ny;
        }
        Sonido.loro();
        pasar("aviso");
      }
      return { angulo: Math.sin(t * 4 + c.x0) * 4, bamboleo: -Math.abs(Math.sin(t * 4 + c.x0)) * 4 };
    }
    if (c.fase === "aviso") {
      this.dibujarCamino(c.sx, c.sy, c.finX, c.finY, P.mitadFranja * 2, t);
      if (tiempo > P.aviso) {
        Sonido.vuelo();
        this.ponerPose(c, "pinguino-desliza", P.altoDesliza);
        pasar("desliza");
      }
      return { angulo: Math.sin(t * 30) * 7, bamboleo: 0 };
    }
    // Deslizándose
    this.dibujarCamino(c.sx, c.sy, c.finX, c.finY, P.mitadFranja * 2, t);
    c.setFlipX(c.dirX > 0);
    const falta = Math.hypot(c.finX - c.sx, c.finY - c.sy), paso = c.tipo.velocidad * dt;
    if (falta <= paso) {
      c.sx = c.finX; c.sy = c.finY;
      this.ponerPose(c, "pinguino", c.tipo.alto);
      pasar("espera");
    } else {
      c.sx += c.dirX * paso; c.sy += c.dirY * paso;
      this.humo.emitParticleAt(c.sx - c.dirX * 50, c.sy - 10);
      if (t >= this.protegidoHasta && Math.abs(c.sx - this.tomy.x) < 85 &&
          Math.abs(c.sy - this.tomy.y) < P.mitadFranja + 10) this.recibirGolpe(c, t);
    }
    return { angulo: 0, bamboleo: 0 };
  }

  dibujarCamino(x0, y0, x1, y1, ancho, t) {
    const g = this.lineasHielo;
    g.lineStyle(ancho, 0xff3b3b, 0.16 + 0.05 * Math.sin(t * 8)).lineBetween(x0, y0 - 10, x1, y1 - 10);
    g.fillStyle(0xff3b3b, 0.3).fillEllipse(x1, y1 - 10, ancho, ancho * APLASTE);
  }

  // ---------- Muñeco de nieve ----------
  moverMuneco(c, dt, t) {
    const B = AJUSTES_BOLA;
    c.setFlipX(this.tomy.x > c.sx);
    if (c.avisoBola) {
      this.dibujarCamino(c.sx, c.sy, this.tomy.x, this.tomy.y, 24, t);
      if (t - c.avisoBola >= B.aviso) { c.avisoBola = 0; this.lanzarBola(c); }
      return { angulo: Math.sin(t * 28) * 5, bamboleo: 0 };
    }
    const enUso = this.bolas.length + this.enemigos.filter(e => e.vida > 0 && e.avisoBola).length;
    if (t > c.proximaBola && enUso < B.maximo && !this.pinguinoAtacando() &&
        Math.hypot(this.tomy.x - c.sx, this.tomy.y - c.sy) > B.minima) {
      c.avisoBola = t;
      c.proximaBola = t + B.cadaCuanto;
      Sonido.aviso();
    }
    return { angulo: Math.sin(t * 2 + c.x0) * 3, bamboleo: 0 };
  }

  lanzarBola(c) {
    const dx = this.tomy.x - c.sx, dy = this.tomy.y - c.sy, d = Math.hypot(dx, dy) || 1;
    const bola = this.add.image(c.sx, c.sy - 26, "bolaNieve");
    bola.sx = c.sx; bola.sy = c.sy;
    bola.vx = dx / d * AJUSTES_BOLA.velocidad; bola.vy = dy / d * AJUSTES_BOLA.velocidad;
    bola.sombra = this.add.ellipse(c.sx, c.sy, 60, 16, 0x35507a, 0.35);
    this.bolas.push(bola);
    Sonido.lanzar();
  }

  romperBola(i) {
    const b = this.bolas[i];
    this.humo.emitParticleAt(b.x, b.y, 8);
    this.estrellas.explode(6, b.x, b.y);
    b.sombra.destroy(); b.destroy();
    this.bolas.splice(i, 1);
  }

  moverBolas(dt, t) {
    for (let i = this.bolas.length - 1; i >= 0; i--) {
      const b = this.bolas[i];
      b.sx += b.vx * dt; b.sy += b.vy * dt;
      b.setPosition(b.sx, b.sy - 26).setDepth(b.sy);
      b.angle += (b.vx < 0 ? -260 : 260) * dt;
      b.sombra.setPosition(b.sx, b.sy - 2).setDepth(b.sy - 1);
      const dx = (b.sx - this.tomy.x) / 70, dy = (b.sy - this.tomy.y) / 45;
      if (t >= this.protegidoHasta && dx * dx + dy * dy < 1) {
        const golpe = { sx: b.sx, sy: b.sy };
        Sonido.coco();
        this.romperBola(i);
        this.recibirGolpe(golpe, t);
        if (this.reintento) return;          // perdió: las demás ya se limpiaron
      } else if (b.sx < 60 || b.sx > 1220 || b.sy < 335 || b.sy > 710) {
        this.romperBola(i);
      }
    }
  }

  // ---------- Osito polar ----------
  moverOsito(c, dt, t) {
    c.setFlipX(this.tomy.x > c.sx);
    if (t < (c.quietoHasta || 0)) return { angulo: Math.sin(t * 2) * 2, bamboleo: 0 };
    const dx = this.tomy.x - c.sx, dy = this.tomy.y - c.sy, d = Math.hypot(dx, dy) || 1;
    const vx = dx / d * c.tipo.velocidad, vy = dy / d * c.tipo.velocidad;
    if (sePuedePisar(c.sx + vx * dt, c.sy)) c.sx += vx * dt;
    if (sePuedePisar(c.sx, c.sy + vy * dt)) c.sy += vy * dt;
    return { angulo: Math.sin(t * 6 + c.x0) * 5, bamboleo: -Math.abs(Math.sin(t * 6 + c.x0)) * 6 };
  }

  // El escudo de hielo recibe los golpes primero; las bombas lo rompen de una vez
  impacto(enemigo, x, y, dano) {
    if (!(enemigo.hielo > 0)) return super.impacto(enemigo, x, y, dano);
    enemigo.hielo = dano >= 8 ? 0 : enemigo.hielo - dano;
    this.chispas.explode(10, x, y);
    Sonido.impacto();
    if (enemigo.hielo <= 0) {
      Sonido.escudo();
      this.estrellas.explode(16, enemigo.x, enemigo.y - TIPOS.osito.alto * 0.5);
      if (dano >= 8) super.impacto(enemigo, x, y, dano);
    }
  }

  recibirGolpe(c, t) {
    super.recibirGolpe(c, t);
    if (c.tipo?.mov === "camina") c.quietoHasta = t + AJUSTES_OSITO.trasGolpe;
    if (this.reintento) {                    // perdió: se limpian las bolas y los avisos
      this.bolas.forEach(b => { b.sombra.destroy(); b.destroy(); });
      this.bolas = [];
      this.quitarCarambanos();
      this.lineasHielo.clear();
    }
  }

  // La Bomba Tormenta también rompe las bolas de nieve
  descargaTormenta(dana) {
    super.descargaTormenta(dana);
    for (let i = this.bolas.length - 1; i >= 0; i--) this.romperBola(i);
  }
}

// Texturas propias del hielo (hechas en el juego)
function crearTexturasHielo(escena) {
  const lienzo = (clave, w, h, dibujar) => {
    if (escena.textures.exists(clave)) return;
    const t = escena.textures.createCanvas(clave, w, h);
    dibujar(t.getContext());
    t.refresh();
  };
  // Carámbano que cae (lluvia de la morsa)
  lienzo("carambano", 50, 100, (c) => {
    c.fillStyle = "#bfe9ff"; c.strokeStyle = "#1d4e89"; c.lineWidth = 5; c.lineJoin = "round";
    c.beginPath(); c.moveTo(6, 6); c.lineTo(44, 6); c.lineTo(25, 94); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.moveTo(16, 14); c.lineTo(24, 58); c.stroke();
  });
  // Bola de nieve, con contorno azul para que se distinga sobre la nieve
  lienzo("bolaNieve", 60, 60, (c) => {
    c.fillStyle = "#e8f6ff"; c.strokeStyle = "#1d4e89"; c.lineWidth = 5;
    c.beginPath(); c.arc(30, 30, 26, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#9fd0f5";
    for (const [x, y, r] of [[40, 40, 8], [20, 36, 5], [34, 16, 4]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  });
  // Escudo de hielo: cristal celeste alrededor del osito
  lienzo("escudoHielo", 170, 170, (c) => {
    c.fillStyle = "rgba(90,200,255,0.3)"; c.strokeStyle = "rgba(20,120,210,0.95)"; c.lineWidth = 6; c.lineJoin = "round";
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + i * Math.PI / 4;
      c.lineTo(85 + Math.cos(a) * 80, 85 + Math.sin(a) * 80);
    }
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 5;
    c.beginPath(); c.moveTo(38, 60); c.lineTo(62, 30); c.moveTo(34, 86); c.lineTo(46, 70); c.stroke();
  });
}
