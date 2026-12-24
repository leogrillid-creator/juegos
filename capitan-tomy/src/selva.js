"use strict";
// =====================================================================
//  Isla Selva. Usa todo lo de la Isla Playa (Tomy, rayos, bomba, corazones)
//  y agrega lo propio: su fondo, sus caminos y sus enemigos.
//  EN CONSTRUCCIÓN: mono, serpiente y loro listos. El Gorila Capitán está en gorila.js.
//  Para probarla directo: http://localhost:8722/?isla=selva
// =====================================================================

const AJUSTES_COCO = {
  cadaCuanto: 4.5,     // segundos entre los lanzamientos de un mismo mono
  aviso: 1.0,          // segundos que el mono se sacude antes de lanzar
  vuelo: 2.2,          // segundos que tarda el coco en caer (tiempo de sobra para apartarse)
  radio: 62,           // ancho de la marca en el suelo (y zona donde golpea)
  maximo: 2,           // cocos a la vez en toda la pantalla (contando avisos)
  arco: 210,           // altura del vuelo
};

// El mono se pasea poquito y lanza cocos de lejos
TIPOS.mono = { alto: 130, vida: 4, velocidad: 28, mov: "lanza", puntos: 15 };

// La serpiente se acerca a Tomy muy lento y en zigzag, y se detiene a descansar cada cierto rato
TIPOS.serpiente = { alto: 118, vida: 7, velocidad: 27, mov: "zigzag", puntos: 20 };
const AJUSTES_SERPIENTE = {
  avanza: 2.8,         // segundos que avanza
  descansa: 1.8,       // segundos que descansa entre avances
  trasGolpe: 3.5,      // descanso largo después de golpear a Tomy, para que pueda alejarse
  zigzag: 60,          // velocidad de lado a lado
};

// El loro espera en una orilla, muestra por dónde va a pasar y cruza volando hasta la otra.
// Solo golpea mientras cruza; esperando se le puede disparar con calma.
TIPOS.loro = { alto: 140, vida: 4, velocidad: 380, mov: "cruza", puntos: 15, altura: 110, golpePropio: true };
const AJUSTES_LORO = {
  orillas: [170, 1110],  // dónde espera (izquierda y derecha)
  espera: 3.5,           // segundos que descansa en la orilla
  aviso: 1.9,            // segundos que se ve la línea de vuelo antes de cruzar
  mitadFranja: 50,       // mitad del alto de la franja (y zona donde golpea)
};

const ISLA_SELVA = {
  iconoJefe: "gorila",
  fruta: "fruta-tormenta",   // premio al vencer al gorila
  premio: "tormenta",
  siguiente: "IslaHielo",   // al vencer al gorila se viaja al hielo
  fondo: "fondo-selva",
  oleadas: [
    ["mono", "serpiente"],
    ["loro", "mono", "serpiente"],
    ["loro", "serpiente", "mono", "mono"],
  ],
  // Claro de la selva (el resto son plantas, rocas y ruinas del fondo)
  sePuedePisar(x, y) {
    if (x < 90 || x > 1190 || y < 350 || y > 690) return false;
    if (x < 270 && y < 430) return false;    // cofre y roca de la izquierda
    if (x > 1010 && y < 440) return false;   // barril, cuerda y roca de la derecha
    if (x < 440 && y > 620) return false;    // plantas abajo a la izquierda
    if (x > 1010 && y > 590) return false;   // plantas abajo a la derecha (y el botón de bomba)
    return true;
  },
};

class IslaSelva extends IslaPlaya {
  constructor() { super("IslaSelva", ISLA_SELVA); }

  preload() {
    super.preload();
    this.cargarImagen("fondo-selva", "arte/fondos/isla-selva.jpg");
    this.cargarImagen("mono", "arte/propio/mono.png");
    this.cargarImagen("serpiente", "arte/propio/serpiente.png");
    this.cargarImagen("loro", "arte/propio/loro.png");
    this.cargarImagen("coco", "arte/propio/coco.png");
    this.cargarImagen("gorila", "arte/propio/gorila.png");
    this.cargarImagen("fruta-tormenta", "arte/propio/fruta-tormenta.png");
  }

  create() {
    this.cocos = [];
    this.marcasCoco = this.add.graphics().setDepth(4);   // encima del fondo, debajo de los personajes
    this.franjaLoro = this.add.graphics().setDepth(4);
    super.create();
    if (conTormenta) this.registry.set("tormenta", true);
    // Solo en pruebas: saltar las oleadas e ir directo al gorila, con el rayo que tendría al llegar
    if (directoGorila) {
      this.puntos = 150; this.registry.set("puntos", 150); this.nivel = this.calcularNivel();
      this.oleada = this.isla.oleadas.length;
    }
  }

  empezarOleada() {
    this.quitarCocos();
    super.empezarOleada();
    // Los monos lanzan por turnos, no todos juntos
    const t = this.time.now / 1000;
    this.enemigos.forEach((e, i) => { if (e.tipo?.mov === "lanza") e.proximoCoco = t + 3 + i * 1.6; });
  }

  moverEnemigos(dt, t) {
    this.franjaLoro.clear();
    super.moverEnemigos(dt, t);
    this.moverCocos(dt, t);
  }

  // Lo llama moverEnemigos de la playa para los movimientos que ella no conoce
  moverEspecial(c, dt, t) {
    if (c.tipo.mov === "zigzag") return this.moverSerpiente(c, dt, t);
    if (c.tipo.mov === "cruza") return this.moverLoro(c, dt, t);
    return this.moverMono(c, dt, t);
  }

  // Un loro que ya pidió su turno, está avisando o va cruzando (mientras tanto, los monos no lanzan)
  loroOcupado(menos) {
    return this.enemigos.some(e => e !== menos && e.vida > 0 && ["turno", "aviso", "cruza"].includes(e.fase));
  }

  moverLoro(c, dt, t) {
    const L = AJUSTES_LORO, T = c.tipo;
    const pasar = (fase) => { c.fase = fase; c.desdeFase = t; };
    if (!c.fase) { c.orilla = c.sx < 640 ? 0 : 1; pasar("ir"); }
    const tiempo = t - c.desdeFase;
    // Aleteo: más rápido cuando cruza
    const aleteo = Math.sin(t * (c.fase === "cruza" ? 16 : 9) + c.x0);
    c.setScale(c.escalaBase, c.escalaBase * (1 + aleteo * 0.08));
    let angulo = aleteo * 3, alturaIdeal = T.altura;
    c.setFlipX(this.tomy.x > c.sx);
    if (c.fase === "ir") {
      // Recién llegado: vuela tranquilo hasta su orilla, sin hacer daño
      const dx = L.orillas[c.orilla] - c.sx, v = 170 * dt;
      c.sx += Phaser.Math.Clamp(dx, -v, v);
      if (Math.abs(dx) <= v) pasar("espera");
    } else if (c.fase === "espera") {
      if (tiempo > L.espera && !this.loroOcupado(c)) pasar("turno");
    } else if (c.fase === "turno") {
      // Espera a que no haya cocos en el aire: un solo peligro a la vez
      if (!this.cocos.length && !this.enemigos.some(e => e.vida > 0 && e.avisoCoco)) {
        c.fila = Phaser.Math.Clamp(this.tomy.y, 390, 660);   // pasará por donde está Tomy AHORA
        Sonido.loro();
        pasar("aviso");
      }
    } else if (c.fase === "aviso") {
      c.sy += (c.fila - c.sy) * Math.min(1, dt * 5);         // se acomoda en la fila que marcó
      angulo = Math.sin(t * 26) * 5;
      this.dibujarFranja(c, t);
      if (tiempo > L.aviso) { c.sy = c.fila; Sonido.vuelo(); pasar("cruza"); }
    } else if (c.fase === "cruza") {
      const destino = L.orillas[1 - c.orilla], dir = Math.sign(destino - L.orillas[c.orilla]);
      c.sx += dir * T.velocidad * dt;
      c.setFlipX(dir > 0);
      angulo = dir * 8;
      alturaIdeal = 35;                                      // baja en picada
      this.dibujarFranja(c, t);
      if (t >= this.protegidoHasta && Math.abs(c.sx - this.tomy.x) < 95 &&
          Math.abs(c.sy - this.tomy.y) < L.mitadFranja) this.recibirGolpe(c, t);
      if ((destino - c.sx) * dir <= 0) { c.sx = destino; c.orilla = 1 - c.orilla; pasar("espera"); }
    }
    c.altura += (alturaIdeal - c.altura) * Math.min(1, dt * 4);
    return { angulo, bamboleo: Math.sin(t * 4 + c.x0) * 6 };
  }

  // Franja roja por donde pasará el loro, con flechas que avanzan en la dirección del vuelo
  dibujarFranja(c, t) {
    const g = this.franjaLoro, L = AJUSTES_LORO, m = L.mitadFranja - 6;
    const x0 = L.orillas[0], ancho = L.orillas[1] - x0, dir = c.orilla === 0 ? 1 : -1;
    g.fillStyle(0xff3b3b, 0.1 + 0.03 * Math.sin(t * 6)).fillRoundedRect(x0, c.fila - m, ancho, m * 2, 30);
    g.lineStyle(4, 0xff3b3b, 0.35).strokeRoundedRect(x0, c.fila - m, ancho, m * 2, 30);
    g.lineStyle(8, 0xffffff, 0.42);
    const paso = 134;
    for (let i = 0; i < 7; i++) {
      const avance = (i * paso + (t * 160) % paso);
      if (avance < 30 || avance > ancho - 30) continue;
      const x = dir > 0 ? x0 + avance : x0 + ancho - avance;
      g.strokePoints([{ x: x - dir * 12, y: c.fila - 20 }, { x: x + dir * 8, y: c.fila }, { x: x - dir * 12, y: c.fila + 20 }], false);
    }
  }

  moverSerpiente(c, dt, t) {
    const S = AJUSTES_SERPIENTE;
    c.setFlipX(this.tomy.x > c.sx);          // siempre mira a Tomy
    c.reloj = (c.reloj === undefined ? S.avanza : c.reloj) + dt;   // parte descansando
    const descansando = t < (c.quietaHasta || 0) || c.reloj % (S.avanza + S.descansa) > S.avanza;
    // Se estira y se encoge al reptar; descansando solo respira
    const onda = Math.sin(t * (descansando ? 2 : 7) + c.x0) * (descansando ? 0.02 : 0.06);
    c.setScale(c.escalaBase * (1 + onda), c.escalaBase * (1 - onda));
    if (descansando) return { angulo: 0, bamboleo: 0 };
    const dx = this.tomy.x - c.sx, dy = this.tomy.y - c.sy, d = Math.hypot(dx, dy) || 1;
    const lado = Math.cos(c.reloj * 2.6) * S.zigzag;
    let vx = dx / d * c.tipo.velocidad - dy / d * lado, vy = dy / d * c.tipo.velocidad + dx / d * lado;
    // Si hay otra serpiente muy cerca, se separan para no quedar una encima de otra
    for (const o of this.enemigos) {
      if (o === c || o.vida <= 0 || o.tipo !== c.tipo) continue;
      const ox = c.sx - o.sx, oy = c.sy - o.sy, od = Math.hypot(ox, oy) || 1;
      if (od < 140) { vx += ox / od * 50; vy += oy / od * 50; }
    }
    if (sePuedePisar(c.sx + vx * dt, c.sy)) c.sx += vx * dt;
    if (sePuedePisar(c.sx, c.sy + vy * dt)) c.sy += vy * dt;
    return { angulo: Math.sin(t * 5 + c.x0) * 3, bamboleo: 0 };
  }

  recibirGolpe(c, t) {
    super.recibirGolpe(c, t);
    if (c.tipo && c.tipo.mov === "zigzag") c.quietaHasta = t + AJUSTES_SERPIENTE.trasGolpe;
    if (this.reintento) this.quitarCocos();   // perdió: se limpian los cocos y las marcas del suelo
  }

  moverMono(c, dt, t) {
    c.setFlipX(this.tomy.x > c.sx);          // siempre mira a Tomy
    if (c.avisoCoco) {
      // Se agita con el coco en alto: "¡ahí va!"
      const k = (t - c.avisoCoco) / AJUSTES_COCO.aviso;
      if (k >= 1) { c.avisoCoco = 0; this.lanzarCoco(c, t); }
      return { angulo: Math.sin(t * 28) * 5, bamboleo: -Math.abs(Math.sin(t * 9)) * 12 };
    }
    c.sx += c.dir * c.tipo.velocidad * dt;
    if (c.sx < c.x0 - 60 || c.sx > c.x0 + 60) { c.dir *= -1; c.sx = Phaser.Math.Clamp(c.sx, c.x0 - 60, c.x0 + 60); }
    const enUso = this.cocos.length + this.enemigos.filter(e => e.vida > 0 && e.avisoCoco).length;
    if (t > c.proximoCoco && enUso < AJUSTES_COCO.maximo && !this.loroOcupado() && !this.gorilaAtacando()) {
      c.avisoCoco = t;
      c.proximoCoco = t + AJUSTES_COCO.cadaCuanto;
      Sonido.mono();
    }
    return { angulo: Math.sin(t * 5 + c.x0) * 3, bamboleo: -Math.abs(Math.sin(t * 5 + c.x0)) * 5 };
  }

  // ---------- Cocos ----------
  lanzarCoco(c, t) {
    const lado = c.flipX ? 1 : -1;           // la mano con el coco
    const x0 = c.x + lado * c.displayWidth * 0.36, y0 = c.y - c.displayHeight * 0.88;
    const coco = this.add.image(x0, y0, "coco").setDepth(3500);
    coco.setScale(44 / coco.height);
    // Cae donde está Tomy AHORA: si se mueve, no le pega
    Object.assign(coco, { x0, y0, fx: this.tomy.x, fy: this.tomy.y - 12, inicio: t });
    this.cocos.push(coco);
    Sonido.lanzar();
    this.tweens.add({ targets: c, scaleY: c.escalaBase * 0.88, duration: 90, yoyo: true });
  }

  moverCocos(dt, t) {
    const g = this.marcasCoco, R = AJUSTES_COCO.radio;
    g.clear();
    for (let i = this.cocos.length - 1; i >= 0; i--) {
      const o = this.cocos[i], k = Math.min(1, (t - o.inicio) / AJUSTES_COCO.vuelo);
      o.setPosition(o.x0 + (o.fx - o.x0) * k,
                    o.y0 + (o.fy - 18 - o.y0) * k - Math.sin(k * Math.PI) * AJUSTES_COCO.arco);
      o.angle += 260 * dt;
      // Marca roja en el suelo, y una sombra que crece a medida que el coco se acerca
      g.fillStyle(0xff3b3b, 0.22 + 0.1 * Math.sin(t * 10)).fillEllipse(o.fx, o.fy, R * 2, R * 2 * APLASTE);
      g.lineStyle(5, 0xff3b3b, 0.9).strokeEllipse(o.fx, o.fy, R * 2, R * 2 * APLASTE);
      g.fillStyle(0x3c280a, 0.45).fillEllipse(o.fx, o.fy, R * 1.5 * k, R * 1.5 * k * APLASTE);
      if (k >= 1) {
        this.cocos.splice(i, 1);
        this.romperCoco(o, t);
        if (this.reintento) return;          // perdió: quitar los demás ya se hizo
      }
    }
  }

  romperCoco(o, t) {
    Sonido.coco();
    for (let i = 0; i < 6; i++) {
      const p = this.add.image(o.fx, o.fy - 14, "coco").setScale(o.scale * 0.35).setDepth(3500);
      this.tweens.add({ targets: p, x: o.fx + Phaser.Math.Between(-70, 70), y: o.fy - Phaser.Math.Between(10, 70),
        angle: 360, alpha: 0, duration: 450, ease: "Quad.Out", onComplete: () => p.destroy() });
    }
    this.humo.emitParticleAt(o.fx, o.fy - 10, 4);
    const dx = this.tomy.x - o.fx, dy = (this.tomy.y - 12 - o.fy) / APLASTE;
    const pego = Math.hypot(dx, dy) < AJUSTES_COCO.radio + 12 && t >= this.protegidoHasta;
    const golpe = { sx: o.fx, sy: o.fy };
    o.destroy();
    if (pego) this.recibirGolpe(golpe, t);
  }

  quitarCocos() {
    this.cocos.forEach(o => o.destroy());
    this.cocos = [];
    this.marcasCoco.clear();
    this.franjaLoro.clear();
  }
}
