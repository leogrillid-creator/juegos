"use strict";
// =====================================================================
//  El Capitán Tomy — ETAPA B, paso 5a: la Isla Playa con batalla de verdad
//  (corazones, escudo, volver a intentar y Bomba de Trueno)
// =====================================================================

// ---------- Oleadas de todas las islas ----------
// Primero cada enemigo solo (para aprender cómo ataca), después de a dos tipos
// y al final dos rondas con los tres. Luego llega el jefe.
function oleadasProgresivas(a, b, c) {
  return [[a, a], [b, b], [c, c], [a, b], [c, a], [a, b, c], [c, b, a]];
}

// ---------- Ajustes (se calibran tras probar con Tomy) ----------
const AJUSTES = {
  velocidad: 170,          // píxeles por segundo (la pantalla mide 1280 de ancho)
  altoTomy: 200,           // alto de Tomy en pantalla
  cadenciaDisparo: 0.55,   // segundos entre disparos automáticos (el alcance depende del nivel, ver NIVELES)
  velocidadRayo: 900,
  vidas: 3,
  protegido: 2.5,          // segundos con escudo después de un golpe
  recargaBomba: 8,         // segundos que tarda en recargarse la bomba
  radioBomba: 520,         // alcance de la Bomba de Trueno
  // Enemigos de cada oleada en la Isla Playa
  oleadas: oleadasProgresivas("cangrejo", "pulpo", "gaviota"),
};

// Tipos de enemigos: todos lentos y predecibles, pero cada uno se mueve distinto
const TIPOS = {
  cangrejo: { alto: 95,  vida: 5, velocidad: 55,  mov: "lado",     puntos: 10 },  // camina de lado, ida y vuelta
  pulpo:    { alto: 120, vida: 8, velocidad: 40,  mov: "vertical", puntos: 20 },  // sube y baja; aguanta más rayos
  gaviota:  { alto: 95,  vida: 3, velocidad: 0.7, mov: "circulo",  puntos: 15,    // vuela en círculos (radianes por segundo)
              altura: 110, radio: 170 },
};

// Niveles del rayo: se suben con puntos y se mantienen entre islas.
//   alcance: distancia a la que dispara (hay que acercarse a los enemigos)
//   rayos: cuántos rayos salen en cada disparo (a enemigos distintos si hay)
//   atraviesa: el rayo sigue de largo y daña a todos los que toca en línea
const NIVELES = [
  { puntos: 0,   alcance: 330, rayos: 1, atraviesa: false, color: "amarillo", escala: 1 },
  { puntos: 50,  alcance: 420, rayos: 1, atraviesa: false, color: "amarillo", escala: 1.4 },
  { puntos: 130,  alcance: 450, rayos: 2, atraviesa: false, color: "celeste",  escala: 1.4 },
  { puntos: 230, alcance: 480, rayos: 2, atraviesa: true,  color: "morado",   escala: 1.55 },
  { puntos: 340, alcance: 520, rayos: 3, atraviesa: true,  color: "dorado",   escala: 1.7 },
];
// Color de cada rayo: [brillo exterior, cuerpo, número para el círculo y la barra]
const COLORES_RAYO = {
  amarillo: ["#ffd54f", "rgba(255,214,80,0.95)",  0xffd54f],
  celeste:  ["#4fe3ff", "rgba(80,230,255,0.95)",  0x4fc3f7],
  morado:   ["#c77dff", "rgba(190,120,255,0.95)", 0xb36bff],
  dorado:   ["#ff9d00", "rgba(255,170,40,1)",     0xffa000],
};
const APLASTE = 0.6;   // el suelo se ve un poco desde arriba: el alcance es un óvalo, más bajo que ancho

// Boca del cañón dentro de la imagen de Tomy (tomy.png mide 890 x 936; origen abajo al centro)
const CANON = { dx: 298, dy: -518 };
const INICIO = { x: 640, y: 560 };
const BOTON_BOMBA = { x: 1170, y: 615, r: 62 };

// Zona de arena por donde se puede andar (el resto son rocas, mar o palmeras del fondo)
function pisarPlaya(x, y) {
  if (x < 90 || x > 1190 || y < 360 || y > 690) return false;
  if (x < 420 && y > 610) return false;    // rocas abajo a la izquierda
  if (x > 1010 && y > 600) return false;   // rocas abajo a la derecha (y el botón de bomba)
  if (x < 340 && y < 430) return false;    // cofre, barriles y rocas de la izquierda
  if (x > 950 && y < 440) return false;    // ancla, barriles y rocas de la derecha
  return true;
}

// Lo propio de cada isla. Las demás islas (ver selva.js) usan esta misma clase con otros datos.
const ISLA_PLAYA = { fondo: "fondo", oleadas: AJUSTES.oleadas, sePuedePisar: pisarPlaya,
  siguiente: "IslaSelva" };   // al vencer a su jefe se viaja a esta isla
let islaActual = ISLA_PLAYA;
function sePuedePisar(x, y) { return islaActual.sePuedePisar(x, y); }

class IslaPlaya extends Phaser.Scene {
  constructor(clave = "IslaPlaya", isla = ISLA_PLAYA) { super(clave); this.isla = isla; }

  // Carga una imagen solo si otra isla no la cargó antes
  cargarImagen(clave, ruta) { if (!this.textures.exists(clave)) this.load.image(clave, ruta); }

  preload() {
    this.cargarImagen("fondo", "arte/fondos/isla-playa.jpg");
    this.cargarImagen("tomy", "arte/propio/tomy.png");
    this.cargarImagen("cangrejo", "arte/propio/cangrejo.png");
    this.cargarImagen("pulpo", "arte/propio/pulpo.png");
    this.cargarImagen("gaviota", "arte/propio/gaviota.png");
    this.cargarImagen("capitan-cangrejo", "arte/propio/capitan-cangrejo.png");
    this.cargarImagen("fruta-trueno", "arte/propio/fruta-trueno.png");
    this.cargarImagen("explosion", "arte/kenney/PNG/Retina/Effects/explosion3.png");
  }

  create() {
    islaActual = this.isla;
    // Al volver a una isla ya visitada, Phaser reutiliza la escena: se borra lo de la vez anterior
    this.faseJefe = this.jefe = this.barraJefe = this.iconoJefe = this.zonaCarga = null;
    this.esperandoOleada = false; this.crecerAnillo = 0; this.miraArco = undefined;
    crearTexturas(this);
    this.add.image(640, 360, this.isla.fondo);
    this.cameras.main.fadeIn(900);

    // --- Tomy ---
    const escala = AJUSTES.altoTomy / this.textures.get("tomy").getSourceImage().height;
    this.sombra = this.add.ellipse(INICIO.x, INICIO.y, 170, 26, 0x3c280a, 0.25);
    this.tomy = this.add.image(INICIO.x, INICIO.y, "tomy").setOrigin(0.5, 1).setScale(escala);
    this.tomy.escalaBase = escala;
    this.mira = 1;               // 1 = derecha, -1 = izquierda
    this.proximoDisparo = 0;
    this.vidas = AJUSTES.vidas;
    this.protegidoHasta = 0;
    this.reintento = 0;          // momento en que perdió todos los corazones (0 = jugando)
    this.carga = 0;              // 0 a 1: recarga de la bomba
    this.empujon = null;
    // Puntos y nivel del rayo: se guardan en el juego (no en la isla), para que no se pierdan al cambiar de isla
    this.puntos = this.registry.get("puntos") || 0;
    this.nivel = this.calcularNivel();
    // Arco gris en el suelo que muestra hacia dónde y hasta dónde llegan los rayos
    this.anillo = this.add.graphics().setDepth(3);

    // Escudo de energía (se ve mientras está protegido)
    this.escudo = this.add.image(0, 0, "escudo").setBlendMode("ADD").setVisible(false);

    // Humo de los tubos de escape al moverse
    this.humo = this.add.particles(0, 0, "humo", {
      lifespan: 700, speed: { min: 20, max: 60 }, scale: { start: 0.35, end: 0.9 },
      alpha: { start: 0.55, end: 0 }, frequency: 90, emitting: false,
    });

    // --- Rayos y efectos ---
    this.rayos = [];
    this.chispas = this.add.particles(0, 0, "brillo", {
      lifespan: 450, speed: { min: 80, max: 260 }, scale: { start: 0.5, end: 0 },
      blendMode: "ADD", emitting: false, tint: [0xffffff, 0x7df9ff, 0x00b8ff],
    }).setDepth(2500);
    this.estrellas = this.add.particles(0, 0, "estrella", {
      lifespan: 900, speed: { min: 120, max: 320 }, scale: { start: 0.6, end: 0.1 },
      rotate: { min: 0, max: 360 }, gravityY: 300, emitting: false,
      tint: [0xffd54f, 0xffffff, 0xffb300],
    }).setDepth(2500);
    this.rayosBomba = this.add.graphics().setDepth(2600).setBlendMode("ADD");

    // --- Cangrejos piratas (imagen generada con IA) ---
    this.enemigos = [];
    this.barrasVida = this.add.graphics().setDepth(3400);   // vida de los enemigos menores
    this.oleada = 0;
    this.crearMarcador();
    this.time.delayedCall(800, () => this.empezarOleada());
    this.dibujoPalanca = this.add.graphics().setDepth(5000);

    Entrada.conectar(this.game.canvas);
    // Botón de bomba en la tablet (toque grande, más que el dibujo)
    Entrada.zonas.length = 0;
    Entrada.zonas.push({ x: BOTON_BOMBA.x, y: BOTON_BOMBA.y, r: BOTON_BOMBA.r + 35 });
  }

  // ---------- Marcador: corazones arriba a la izquierda y botón de bomba abajo a la derecha ----------
  crearMarcador() {
    this.corazones = [];
    for (let i = 0; i < AJUSTES.vidas; i++) {
      this.corazones.push(this.add.image(60 + i * 72, 52, "corazon").setDepth(5000));
    }
    // Contador de cangrejos (arriba al centro): un ícono por cangrejo; se apaga al derrotarlo
    this.iconosEnemigos = [];
    // Puntos de oleadas (debajo del contador): se llenan al superar cada oleada
    this.puntosOleada = this.isla.oleadas.map((_, i) =>
      this.add.circle(640 + (i - (this.isla.oleadas.length - 1) / 2) * 30, 100, 9, 0xffffff, 0.35)
        .setStrokeStyle(3, 0x1a1a2e, 0.8).setDepth(5000));
    // Barra de poder del rayo (debajo de los corazones): un tramo por cada nivel que se puede subir
    this.barraPoder = this.add.graphics().setDepth(5000);
    this.iconoPoder = this.add.image(46, 112, "iconoRayo").setDepth(5001);
    const b = BOTON_BOMBA;
    this.botonFondo = this.add.circle(b.x, b.y, b.r, 0x1a1a2e, 0.75).setDepth(5000).setStrokeStyle(5, 0xffffff, 0.5);
    this.botonCarga = this.add.graphics().setDepth(5001);
    this.botonIcono = this.add.image(b.x, b.y, "iconoBomba").setDepth(5002);
  }

  actualizarMarcador(t) {
    this.corazones.forEach((c, i) => {
      const lleno = i < this.vidas;
      c.setTexture(lleno ? "corazon" : "corazonVacio");
      // El último corazón late suave, para que se note
      c.setScale(lleno && this.vidas === 1 ? 1 + Math.sin(t * 6) * 0.08 : 1);
    });
    this.dibujarBarraJefe();
    this.dibujarPoder(t);
    this.iconosEnemigos.forEach(ic => {
      const vivo = ic.enemigo.vida > 0;
      ic.setAlpha(vivo ? 1 : 0.35).setTint(vivo ? 0xffffff : 0x555555);
    });
    this.puntosOleada.forEach((pt, i) => pt.setFillStyle(i < this.oleada ? 0xffd54f : 0xffffff, i < this.oleada ? 1 : 0.35));
    const b = BOTON_BOMBA, g = this.botonCarga, lista = this.carga >= 1;
    g.clear();
    // Anillo que se va llenando (sin números)
    g.lineStyle(10, 0x333344, 0.8).strokeCircle(b.x, b.y, b.r - 6);
    g.lineStyle(10, lista ? 0xffd54f : 0x4fc3f7, 1);
    g.beginPath(); g.arc(b.x, b.y, b.r - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.carga); g.strokePath();
    if (lista) {
      g.fillStyle(0xffd54f, 0.18 + Math.sin(t * 5) * 0.1).fillCircle(b.x, b.y, b.r + 14);
      this.botonIcono.setAlpha(1).setScale(1 + Math.sin(t * 5) * 0.06);
    } else {
      this.botonIcono.setAlpha(0.45).setScale(0.9);
    }
  }

  // Cada enemigo tiene una posición en el suelo (sx, sy), que es la que cuenta para chocar con Tomy.
  // La gaviota se dibuja más arriba (va volando) y en el suelo solo queda su sombra.
  crearEnemigo(tipo, x, y, dir, demora) {
    const T = TIPOS[tipo], vuela = !!T.altura;
    const c = this.add.image(x, vuela ? -120 : 345, tipo).setOrigin(0.5, 1).setAlpha(0);
    c.setScale(T.alto / c.height); c.escalaBase = c.scale;
    c.tipo = T; c.altura = T.altura || 0; c.dir = dir; c.vida = c.vidaMax = T.vida;
    c.x0 = x; c.objetivoY = y; c.sx = x; c.sy = y;
    if (T.mov === "lado") { c.desde = x - 140; c.hasta = x + 140; }
    if (T.mov === "vertical") { c.desde = Math.max(395, y - 110); c.hasta = Math.min(650, y + 110); }
    if (T.mov === "circulo") { c.cx = x; c.cy = y; c.ang = -Math.PI / 2; c.sy = y - T.radio * 0.55; }
    c.llegando = true;           // mientras llega no hace daño ni recibe rayos
    c.sombra = this.add.ellipse(c.sx, vuela ? c.sy : 345, vuela ? 60 : 85, vuela ? 12 : 16, 0x3c280a, vuela ? 0.18 : 0.25).setAlpha(0);
    if (vuela) {
      // Baja desde el cielo
      this.tweens.add({ targets: c, alpha: { from: 0, to: 1 }, y: c.sy - c.altura, delay: demora, duration: 1300,
        ease: "Sine.Out", onComplete: () => { c.llegando = false; } });
      this.tweens.add({ targets: c.sombra, alpha: 1, delay: demora, duration: 1300 });
    } else {
      // Sale del mar (desde la orilla) y baja caminando hasta su camino
      this.tweens.add({ targets: [c, c.sombra], alpha: { from: 0, to: 1 }, y: y, delay: demora, duration: 1300,
        ease: "Sine.InOut", onComplete: () => { c.llegando = false; } });
    }
    this.enemigos.push(c);
    return c;
  }

  // ---------- Oleadas ----------
  empezarOleada() {
    // Se limpian los enemigos de la oleada anterior
    this.enemigos.forEach(e => { e.sombra.destroy(); e.destroy(); });
    this.iconosEnemigos.forEach(ic => ic.destroy());
    this.enemigos = []; this.iconosEnemigos = [];
    // Por seguridad: si ya no quedan oleadas, toca el jefe
    if (this.oleada >= this.isla.oleadas.length) return this.empezarJefe();
    const lista = this.isla.oleadas[this.oleada], n = lista.length;
    // Caminos repartidos por la playa, lejos de Tomy
    const filas = [430, 500, 570, 640];
    for (let i = 0; i < n; i++) {
      let x, y, intentos = 0;
      do {
        // Toda la playa de ancho: antes (480 a 880) casi nunca cabían lejos de Tomy y aparecían encima de él
        x = Phaser.Math.Between(260, 1020); y = filas[i % filas.length] + Phaser.Math.Between(-15, 15);
        intentos++;
      } while (intentos < 40 && (Math.hypot(x - this.tomy.x, y - this.tomy.y) < 260 || !sePuedePisar(x, y)
               // separados entre ellos, para que no aparezcan uno encima de otro
               || this.enemigos.some(o => Math.hypot(o.x0 - x, o.objetivoY - y) < 170)));
      if (!sePuedePisar(x, y)) { x = 640; y = 470; }
      const c = this.crearEnemigo(lista[i], x, y, i % 2 ? -1 : 1, i * 350);
      const ic = this.add.image(640 + (i - (n - 1) / 2) * 58, 50, lista[i]).setDepth(5000);
      ic.setScale(42 / ic.height); ic.enemigo = c;
      this.tweens.add({ targets: ic, scale: { from: 0, to: ic.scale }, delay: i * 350, duration: 300, ease: "Back.Out" });
      this.iconosEnemigos.push(ic);
    }
  }

  revisarOleada() {
    if (this.faseJefe || this.enemigos.some(e => e.vida > 0) || this.esperandoOleada) return;
    this.esperandoOleada = true;
    this.oleada++;
    Sonido.oleada();
    // Celebración: estrellas que saltan desde el contador
    this.estrellas.explode(30, 640, 60);
    const fin = this.oleada >= this.isla.oleadas.length;
    this.time.delayedCall(fin ? 2500 : 2200, () => {
      this.esperandoOleada = false;
      if (fin) this.empezarJefe();   // después de la última oleada llega el Capitán Cangrejo
      else this.empezarOleada();
    });
  }

  victoria() {
    // Celebración final: fuegos artificiales
    Sonido.victoria();
    for (let i = 0; i < 8; i++) {
      this.time.delayedCall(i * 450, () => {
        this.estrellas.explode(26, Phaser.Math.Between(250, 1030), Phaser.Math.Between(150, 380));
        this.chispas.explode(20, Phaser.Math.Between(250, 1030), Phaser.Math.Between(150, 380));
      });
    }
    this.tweens.add({ targets: this.tomy, y: this.tomy.y - 25, duration: 220, yoyo: true, repeat: 3, ease: "Sine.Out" });
  }

  update(tiempo, delta) {
    const dt = Math.min(delta / 1000, 0.05), t = tiempo / 1000;
    const ent = Entrada.leer();
    if (this.reintento) {
      ent.x = ent.y = 0; ent.pulso = false;
      if (t - this.reintento > 3.5) this.volverAIntentar(t);
    }
    this.moverTomy(ent, dt, t);
    if (!this.reintento) {
      this.moverEnemigos(dt, t);
      if (this.faseJefe === "activo") this.moverJefe(dt, t);
      this.revisarGolpes(t);
      this.disparar(t);
      this.recargarBomba(dt);
      if (ent.pulso) this.intentarBomba(t);
    }
    this.moverRayos(dt);
    this.dibujarAnillo(t);
    this.actualizarMarcador(t);
    this.dibujarVidas();
    this.dibujarPalanca();
  }

  moverTomy(ent, dt, t) {
    const tomy = this.tomy;
    // Empujón al recibir un golpe (se aleja del cangrejo sin entrar a las rocas)
    if (this.empujon) {
      const e = this.empujon, k = Math.min(dt / 0.25, 1);
      const nx = tomy.x + e.x * 120 * k * dt * 4, ny = tomy.y + e.y * 120 * k * dt * 4;
      if (sePuedePisar(nx, ny)) { tomy.x = nx; tomy.y = ny; }
      if (t > e.hasta) this.empujon = null;
    }
    const moviendo = ent.x !== 0 || ent.y !== 0;
    if (moviendo) {
      const v = AJUSTES.velocidad * dt;
      // Se intenta en diagonal; si choca, se desliza por el eje que sí se puede (no se "pega" a los bordes)
      if (sePuedePisar(tomy.x + ent.x * v, tomy.y + ent.y * v)) { tomy.x += ent.x * v; tomy.y += ent.y * v; }
      else if (sePuedePisar(tomy.x + ent.x * v, tomy.y)) tomy.x += ent.x * v;
      else if (sePuedePisar(tomy.x, tomy.y + ent.y * v)) tomy.y += ent.y * v;
      if (Math.abs(ent.x) > 0.2) this.mira = ent.x > 0 ? 1 : -1;
    } else if (!this.reintento) {
      // Quieto: la silla se gira sola hacia el enemigo más cercano, para apuntarle
      const e = this.enemigoMasCercano();
      if (e && Math.abs(e.x - tomy.x) > 30) this.mira = e.x > tomy.x ? 1 : -1;
    }
    // Vaivén suave al andar y "respiración" al estar quieto
    const vaiven = moviendo ? Math.sin(t * 14) * 2.5 : Math.sin(t * 2) * 1;
    tomy.setFlipX(this.mira < 0);
    if (!this.reintento) tomy.setAngle(moviendo ? Math.sin(t * 7) * 1.2 : 0);
    tomy.displayOriginY = tomy.height - vaiven / tomy.escalaBase;
    tomy.setDepth(tomy.y);
    // Protegido: parpadea suave y se ve el escudo de energía
    const protegido = t < this.protegidoHasta;
    tomy.setAlpha(protegido && !this.reintento ? (Math.floor(t * 8) % 2 ? 0.55 : 1) : 1);
    this.escudo.setVisible(protegido && !this.reintento)
      .setPosition(tomy.x, tomy.y - AJUSTES.altoTomy * 0.48)
      .setScale(1 + Math.sin(t * 6) * 0.04).setAlpha(0.55 + Math.sin(t * 6) * 0.15)
      .setDepth(tomy.y + 1);
    this.sombra.setPosition(tomy.x, tomy.y - 4).setDepth(tomy.y - 1);
    // Humo de los tubos de escape (atrás de la silla)
    this.humo.emitting = moviendo;
    this.humo.setPosition(tomy.x - this.mira * 95, tomy.y - 55).setDepth(tomy.y - 2);
    this.moviendo = moviendo;
  }

  // Distancia por el suelo (en óvalo, igual que el dibujo del alcance). El jefe es grande: cuenta desde su borde.
  distanciaSuelo(e) {
    return Math.hypot(e.sx - this.tomy.x, (e.sy - this.tomy.y) / APLASTE) - (e.esJefe ? 90 : 0);
  }

  // El más cercano, esté donde esté (para girar la silla hacia él)
  enemigoMasCercano() {
    let mejor = null, dMejor = Infinity;
    for (const e of this.enemigos) {
      if (e.vida <= 0 || e.llegando) continue;
      const d = this.distanciaSuelo(e);
      if (d < dMejor) { dMejor = d; mejor = e; }
    }
    return mejor;
  }

  // Los enemigos dentro del alcance del rayo, del más cercano al más lejano
  enemigosEnAlcance() {
    const alcance = NIVELES[this.nivel].alcance;
    return this.enemigos
      .filter(e => e.vida > 0 && !e.llegando && (e.x - this.tomy.x) * this.mira >= -30)   // 30: los que están justo arriba o abajo también cuentan
      .map(e => ({ e, d: this.distanciaSuelo(e) }))
      .filter(o => o.d <= alcance)
      .sort((a, b) => a.d - b.d)
      .map(o => o.e);
  }

  // ---------- Puntos y niveles del rayo ----------
  calcularNivel() {
    let n = 0;
    while (n + 1 < NIVELES.length && this.puntos >= NIVELES[n + 1].puntos) n++;
    return n;
  }

  sumarPuntos(cuantos, x, y) {
    this.puntos += cuantos;
    this.registry.set("puntos", this.puntos);
    // Una chispa dorada vuela desde el enemigo hasta la barra de poder
    const chispa = this.add.image(x, y, "brillo").setTint(0xffd54f).setBlendMode("ADD").setScale(0.9).setDepth(5003);
    this.tweens.add({ targets: chispa, x: 140, y: 112, scale: 0.4, duration: 650, ease: "Cubic.In",
      onComplete: () => { chispa.destroy(); this.revisarNivel(); } });
  }

  revisarNivel() {
    const nuevo = this.calcularNivel();
    if (nuevo <= this.nivel) return;
    this.anilloDesde = NIVELES[this.nivel].alcance;
    this.nivel = nuevo;
    const color = COLORES_RAYO[NIVELES[nuevo].color][2];
    const cx = this.tomy.x, cy = this.tomy.y - AJUSTES.altoTomy * 0.5;
    // ¡Sube de nivel! Onda del color nuevo, estrellas, saltito y el óvalo de alcance que crece
    Sonido.subirNivel();
    this.cameras.main.flash(200, 255, 240, 180);
    const onda = this.add.image(cx, cy, "onda").setTint(color).setBlendMode("ADD").setDepth(2400).setScale(0.3);
    this.tweens.add({ targets: onda, scale: 4, alpha: 0, duration: 700, ease: "Cubic.Out", onComplete: () => onda.destroy() });
    this.estrellas.explode(30, cx, cy);
    this.tweens.add({ targets: this.tomy, y: this.tomy.y - 30, duration: 200, yoyo: true, repeat: 1, ease: "Sine.Out" });
    this.crecerAnillo = this.time.now / 1000;
    this.tweens.add({ targets: this.iconoPoder, scale: { from: 1.8, to: 1 }, duration: 500, ease: "Back.Out" });
  }

  dibujarAnillo(t) {
    const g = this.anillo;
    g.clear();
    if (this.reintento) return;
    const nv = NIVELES[this.nivel];
    // Al subir de nivel, el arco crece desde el tamaño anterior
    let R = nv.alcance;
    if (this.crecerAnillo) {
      const k = Math.min(1, (t - this.crecerAnillo) / 0.8);
      R = this.anilloDesde + (nv.alcance - this.anilloDesde) * Phaser.Math.Easing.Back.Out(k);
      if (k >= 1) this.crecerAnillo = 0;
    }
    // El arco apunta hacia donde mira la silla, y gira suave cuando ella se da vuelta
    if (this.miraArco === undefined) this.miraArco = this.mira;
    this.miraArco += (this.mira - this.miraArco) * 0.2;
    const x = this.tomy.x, y = this.tomy.y;
    // Media elipse hacia adelante; "ancho" (0 a 1) la hace más angosta sin mover sus puntas
    const curva = (ancho) => Array.from({ length: 33 }, (_, i) => {
      const a = -Math.PI / 2 + Math.PI * i / 32;
      return { x: x + Math.cos(a) * R * this.miraArco * ancho, y: y + Math.sin(a) * R * APLASTE };
    });
    // Gris transparente en capas: casi no se ve junto a Tomy y se marca hacia el borde
    const arco = curva(1);
    for (let i = 1; i <= 8; i++) g.fillStyle(0x808080, 0.045).fillPoints(arco.concat(curva(i / 9).reverse()), true);
    g.lineStyle(5, 0x707070, 0.5).strokePoints(arco, false);
  }

  dibujarPoder(t) {
    const g = this.barraPoder, x0 = 80, y = 102, ancho = 44, alto = 20, sep = 6;
    g.clear();
    g.fillStyle(0x1a1a2e, 0.75).fillRoundedRect(x0 - 8, y - 6, 4 * (ancho + sep) + 10, alto + 12, 10);
    for (let i = 1; i < NIVELES.length; i++) {
      const x = x0 + (i - 1) * (ancho + sep);
      const desde = NIVELES[i - 1].puntos, hasta = NIVELES[i].puntos;
      const k = Phaser.Math.Clamp((this.puntos - desde) / (hasta - desde), 0, 1);
      const color = COLORES_RAYO[NIVELES[i].color][2];
      g.fillStyle(0x333344, 0.9).fillRoundedRect(x, y, ancho, alto, 6);
      if (k > 0) g.fillStyle(color, k >= 1 ? 1 : 0.75).fillRoundedRect(x, y, Math.max(10, ancho * k), alto, 6);
    }
    // En el nivel máximo, la barra brilla
    if (this.nivel === NIVELES.length - 1) {
      g.lineStyle(3, 0xffd54f, 0.5 + Math.sin(t * 5) * 0.3).strokeRoundedRect(x0 - 8, y - 6, 4 * (ancho + sep) + 10, alto + 12, 10);
    }
    this.iconoPoder.setTint(COLORES_RAYO[NIVELES[this.nivel].color][2]);
  }

  moverEnemigos(dt, t) {
    for (const c of this.enemigos) {
      if (c.vida <= 0 || c.llegando || c.esJefe) continue;
      const T = c.tipo, fase = c.x0;
      let bamboleo = 0, angulo = 0;
      if (T.mov === "lado") {
        // Camina de lado (¡como cangrejo!) de ida y vuelta por el mismo camino
        c.sx += c.dir * T.velocidad * dt;
        if (c.sx < c.desde || c.sx > c.hasta) { c.dir *= -1; c.sx = Phaser.Math.Clamp(c.sx, c.desde, c.hasta); }
        c.setFlipX(c.dir > 0);
        angulo = Math.sin(t * 10 + fase) * 4;
      } else if (T.mov === "vertical") {
        // Sube y baja por la arena, siempre mirando a Tomy
        c.sy += c.dir * T.velocidad * dt;
        if (c.sy < c.desde || c.sy > c.hasta) { c.dir *= -1; c.sy = Phaser.Math.Clamp(c.sy, c.desde, c.hasta); }
        c.setFlipX(this.tomy.x > c.sx);
        angulo = Math.sin(t * 4 + fase) * 6;
        bamboleo = Math.abs(Math.sin(t * 5 + fase)) * -6;
      } else if (T.mov !== "circulo") {
        // Movimientos propios de otra isla (p. ej. el mono que lanza cocos)
        ({ angulo, bamboleo } = this.moverEspecial(c, dt, t));
      } else {
        // Vuela en un círculo grande; la sombra en el suelo muestra por dónde pasa
        c.ang += c.dir * T.velocidad * dt;
        c.sx = c.cx + Math.cos(c.ang) * T.radio;
        c.sy = c.cy + Math.sin(c.ang) * T.radio * 0.55;
        c.setFlipX(-Math.sin(c.ang) * c.dir > 0);
        bamboleo = Math.sin(t * 6 + fase) * 6;
        angulo = Math.sin(t * 6 + fase) * 5;
      }
      c.setPosition(c.sx, c.sy - c.altura + bamboleo).setAngle(angulo).setDepth(c.sy + (c.altura ? 400 : 0));
      c.sombra.setPosition(c.sx, c.sy - 3).setDepth(c.sy - 1);
    }
  }

  // Barra de vida sobre cada enemigo menor (los jefes tienen la suya arriba):
  // verde, después amarilla y al final roja
  dibujarVidas() {
    const g = this.barrasVida, w = 72, h = 10;
    g.clear();
    for (const e of this.enemigos) {
      if (e.esJefe || e.vida <= 0 || e.llegando) continue;
      const k = e.vida / e.vidaMax;
      const color = k > 2 / 3 ? 0x43d65a : k > 1 / 3 ? 0xffd32a : 0xf23b30;
      const x = e.x - w / 2, y = Math.max(8, e.y - e.displayHeight - h - 6);
      // Si el enemigo está casi invisible (fantasmita), su barra también
      g.fillStyle(0x1a1a2e, 0.85 * e.alpha).fillRoundedRect(x - 3, y - 3, w + 6, h + 6, 6);
      g.fillStyle(color, e.alpha).fillRoundedRect(x, y, Math.max(8, w * k), h, 4);
    }
  }

  // ---------- Golpes, escudo y volver a intentar ----------
  revisarGolpes(t) {
    if (t < this.protegidoHasta) return;
    const tx = this.tomy.x, ty = this.tomy.y - 60;
    for (const c of this.enemigos) {
      if (c.vida <= 0 || c.llegando || c.tipo?.golpePropio) continue;   // el loro revisa sus golpes en selva.js
      const grande = c.esJefe;   // el jefe es más grande
      const dx = (c.sx - tx) / (grande ? 150 : 95), dy = (c.sy - (grande ? 45 : 25) - ty) / (grande ? 80 : 65);
      if (dx * dx + dy * dy < 1) { this.recibirGolpe(c, t); return; }
    }
  }

  recibirGolpe(c, t) {
    this.vidas--;
    this.protegidoHasta = t + AJUSTES.protegido;
    Sonido.golpe();
    this.cameras.main.shake(200, 0.008);
    // Empujón suave, alejándose del cangrejo
    const dx = this.tomy.x - c.sx, dy = this.tomy.y - c.sy, d = Math.hypot(dx, dy) || 1;
    this.empujon = { x: dx / d, y: dy / d, hasta: t + 0.25 };
    // El corazón perdido salta y se apaga
    const cor = this.corazones[this.vidas];
    if (cor) this.tweens.add({ targets: cor, scale: { from: 1.6, to: 1 }, duration: 400, ease: "Back.Out" });
    if (this.vidas <= 0) {
      this.reintento = t;
      Sonido.perder();
      // Mareado: da vueltitas suaves
      this.tweens.add({ targets: this.tomy, angle: { from: -8, to: 8 }, duration: 250, yoyo: true, repeat: 6 });
    } else {
      Sonido.escudo();
    }
  }

  volverAIntentar(t) {
    // Nada se pierde: vuelve con todos los corazones y la bomba como estaba
    this.reintento = 0;
    this.vidas = AJUSTES.vidas;
    this.protegidoHasta = t + AJUSTES.protegido;
    this.tomy.setPosition(INICIO.x, INICIO.y).setAngle(0);
    if (this.faseJefe === "activo") this.reiniciarJefe();   // vuelve directo al jefe
    else this.empezarOleada();      // repite solo la oleada en que iba (nunca toda la isla)
    this.tweens.add({ targets: this.tomy, scale: { from: 0, to: this.tomy.escalaBase }, duration: 350, ease: "Back.Out" });
  }

  // ---------- Disparo automático ----------
  disparar(t) {
    if (t < this.proximoDisparo) return;
    // Dispara solo hacia adelante, a los que están dentro del arco gris: hay que acercarse.
    // Quieto, la silla se gira sola hacia el enemigo más cercano (ver moverTomy).
    const blancos = this.enemigosEnAlcance();
    if (!blancos.length) return;
    this.proximoDisparo = t + AJUSTES.cadenciaDisparo;
    const nv = NIVELES[this.nivel];
    const boca = this.bocaCanon();
    for (let i = 0; i < nv.rayos; i++) {
      // Cada rayo va a un enemigo distinto; si hay menos enemigos que rayos, los que sobran van al más cercano
      const objetivo = blancos[i < blancos.length ? i : 0];
      // Los rayos repetidos salen un poco desplazados, para que se vean separados
      const repetido = i >= blancos.length ? (i % 2 ? 1 : -1) * 16 : 0;
      const tx = objetivo.x, ty = objetivo.y - objetivo.displayHeight * 0.45;
      const ang0 = Math.atan2(ty - boca.y, tx - boca.x);
      const x = boca.x - Math.sin(ang0) * repetido, y = boca.y + Math.cos(ang0) * repetido;
      const ang = Math.atan2(ty - y, tx - x);
      const rayo = this.add.image(x, y, "rayo-" + nv.color).setBlendMode("ADD").setRotation(ang)
        .setScale(nv.escala).setDepth(2000);
      rayo.vx = Math.cos(ang) * AJUSTES.velocidadRayo; rayo.vy = Math.sin(ang) * AJUSTES.velocidadRayo;
      rayo.objetivo = objetivo; rayo.atraviesa = nv.atraviesa; rayo.golpeados = new Set();
      rayo.vida = (nv.alcance + 200) / AJUSTES.velocidadRayo;   // no llega más allá del alcance
      this.rayos.push(rayo);
    }
    Sonido.disparo(this.nivel);
    // Fogonazo en la boca del cañón y un pequeño retroceso de la silla
    this.chispas.explode(6 + this.nivel * 3, boca.x, boca.y);
    this.tweens.add({ targets: this.tomy, x: this.tomy.x - this.mira * 5, duration: 60, yoyo: true });
  }

  bocaCanon() {
    const s = this.tomy.escalaBase;
    return { x: this.tomy.x + this.mira * CANON.dx * s, y: this.tomy.y + CANON.dy * s };
  }

  moverRayos(dt) {
    for (let i = this.rayos.length - 1; i >= 0; i--) {
      const r = this.rayos[i];
      r.x += r.vx * dt; r.y += r.vy * dt; r.vida -= dt;
      const toca = (o) => o.active && o.vida > 0 && !o.llegando &&
        Math.hypot(r.x - o.x, r.y - (o.y - o.displayHeight * 0.45)) < (o.esJefe ? 70 : 40);
      if (r.atraviesa) {
        // Sigue de largo: daña una vez a cada enemigo que toca en su camino
        for (const o of this.enemigos) {
          if (!r.golpeados.has(o) && toca(o)) { r.golpeados.add(o); this.impacto(o, r.x, r.y, 1); }
        }
        r.setAlpha(Math.min(1, r.vida * 6));   // se apaga suave al final del alcance
      } else if (toca(r.objetivo)) {
        this.impacto(r.objetivo, r.x, r.y, 1); r.vida = 0;
      }
      if (r.vida <= 0) { r.destroy(); this.rayos.splice(i, 1); }
    }
  }

  impacto(enemigo, x, y, dano) {
    this.chispas.explode(14, x, y);
    Sonido.impacto();
    enemigo.vida -= dano;
    // Destello blanco al recibir el golpe
    enemigo.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(70, () => enemigo.setTintMode(Phaser.TintModes.MULTIPLY).clearTint());
    if (enemigo.vida <= 0) this.derrotar(enemigo);
  }

  derrotar(e) {
    if (e.esJefe) return this.derrotarJefe(e);
    this.sumarPuntos(e.tipo.puntos, e.x, e.y - 40);
    // Sale volando en estrellas (nada de violencia)
    const boom = this.add.image(e.x, e.y - 40, "explosion").setScale(0.2).setDepth(3000).setBlendMode("ADD");
    this.tweens.add({ targets: boom, scale: 1.1, alpha: 0, duration: 450, onComplete: () => boom.destroy() });
    this.estrellas.explode(18, e.x, e.y - 40);
    Sonido.derrota();
    this.cameras.main.shake(140, 0.006);
    this.tweens.add({ targets: e, alpha: 0, scale: e.escalaBase * 0.3, angle: 360, duration: 400 });
    this.tweens.add({ targets: e.sombra, alpha: 0, duration: 400 });
    this.time.delayedCall(450, () => this.revisarOleada());
  }

  // ---------- Bomba de Trueno ----------
  recargarBomba(dt) {
    if (this.carga >= 1) return;
    this.carga = Math.min(1, this.carga + dt / AJUSTES.recargaBomba);
    if (this.carga >= 1) {
      Sonido.bombaLista();
      this.tweens.add({ targets: this.botonFondo, scale: { from: 1.3, to: 1 }, duration: 500, ease: "Back.Out" });
    }
  }

  intentarBomba(t) {
    // La bomba se lanza con la silla detenida (nunca mover y apretar a la vez)
    if (this.moviendo) return;
    if (this.carga < 1) {
      Sonido.noLista();
      this.tweens.add({ targets: this.botonIcono, angle: { from: -12, to: 12 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => this.botonIcono.setAngle(0) });
      return;
    }
    this.carga = 0;
    const cx = this.tomy.x, cy = this.tomy.y - AJUSTES.altoTomy * 0.5;
    Sonido.bomba();
    this.cameras.main.flash(250, 200, 240, 255);
    this.cameras.main.shake(500, 0.012);
    // Tomy se "carga" de energía: salto y estirón
    this.tweens.add({ targets: this.tomy, scaleY: this.tomy.escalaBase * 1.12, duration: 120, yoyo: true });
    // Onda expansiva
    const onda = this.add.image(cx, cy, "onda").setBlendMode("ADD").setDepth(2400).setScale(0.2);
    this.tweens.add({ targets: onda, scale: AJUSTES.radioBomba / 64, alpha: 0, duration: 650, ease: "Cubic.Out", onComplete: () => onda.destroy() });
    this.chispas.explode(50, cx, cy);
    // Rayos de trueno hacia cada enemigo cercano
    const g = this.rayosBomba;
    g.clear().setAlpha(1);
    for (const e of this.enemigos) {
      if (e.vida <= 0 || e.llegando) continue;
      const ey = e.y - e.displayHeight * 0.45;
      if (Math.hypot(e.x - cx, ey - cy) > AJUSTES.radioBomba) continue;
      const puntos = rayoQuebrado(cx, cy - 40, e.x, ey);
      g.lineStyle(16, 0x4fc3f7, 0.45).strokePoints(puntos);
      g.lineStyle(5, 0xffffff, 1).strokePoints(puntos);
      this.time.delayedCall(120, () => { if (e.vida > 0) this.impacto(e, e.x, ey, e.esJefe ? AJUSTES_JEFE.danoBomba : 99); });
    }
    this.tweens.add({ targets: g, alpha: 0, duration: 450, delay: 150 });
  }

  dibujarPalanca() {
    const g = this.dibujoPalanca, p = Entrada.estado.palanca;
    g.clear();
    if (p.id === null) return;
    const R = AJUSTES_ENTRADA.radioPalanca;
    g.fillStyle(0xffffff, 0.18).fillCircle(p.bx, p.by, R);
    g.lineStyle(4, 0xffffff, 0.6).strokeCircle(p.bx, p.by, R);
    let dx = p.x - p.bx, dy = p.y - p.by; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    g.fillStyle(0x1e88e5, 0.85).fillCircle(p.bx + dx, p.by + dy, R * 0.45);
  }
}

// Línea en zigzag, como un relámpago, entre dos puntos
function rayoQuebrado(x0, y0, x1, y1) {
  const n = 8, pts = [{ x: x0, y: y0 }];
  const dx = x1 - x0, dy = y1 - y0, largo = Math.hypot(dx, dy) || 1;
  const nx = -dy / largo, ny = dx / largo;
  for (let i = 1; i < n; i++) {
    const k = i / n, desvio = (Math.random() - 0.5) * 50;
    pts.push({ x: x0 + dx * k + nx * desvio, y: y0 + dy * k + ny * desvio });
  }
  pts.push({ x: x1, y: y1 });
  return pts;
}

// ---------- Texturas hechas en el juego ----------
function crearTexturas(escena) {
  const lienzo = (clave, w, h, dibujar) => {
    if (escena.textures.exists(clave)) return;
    const t = escena.textures.createCanvas(clave, w, h);
    dibujar(t.getContext(), w, h);
    t.refresh();
  };
  lienzo("brillo", 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.3, "rgba(255,255,255,0.8)"); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  // Un rayo por cada color de nivel
  for (const [nombre, [brillo, cuerpo]] of Object.entries(COLORES_RAYO)) {
    lienzo("rayo-" + nombre, 110, 40, (c) => {
      const g = c.createLinearGradient(0, 0, 110, 0);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.6, cuerpo); g.addColorStop(1, "rgba(255,255,255,1)");
      c.fillStyle = g; c.shadowColor = brillo; c.shadowBlur = 14;
      c.beginPath(); c.ellipse(60, 20, 48, 8, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fff"; c.beginPath(); c.ellipse(80, 20, 26, 3.5, 0, 0, Math.PI * 2); c.fill();
    });
  }
  // Ícono de la barra de poder: un relámpago blanco (se tiñe con el color del nivel)
  lienzo("iconoRayo", 44, 44, (c) => {
    c.fillStyle = "#fff"; c.strokeStyle = "#1a1a2e"; c.lineWidth = 3; c.lineJoin = "round";
    c.beginPath(); c.moveTo(26, 3); c.lineTo(9, 25); c.lineTo(20, 25); c.lineTo(15, 41); c.lineTo(35, 17);
    c.lineTo(24, 17); c.lineTo(30, 3); c.closePath(); c.stroke(); c.fill();
  });
  lienzo("humo", 48, 48, (c) => {
    const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, "rgba(240,240,240,0.9)"); g.addColorStop(1, "rgba(240,240,240,0)");
    c.fillStyle = g; c.fillRect(0, 0, 48, 48);
  });
  lienzo("estrella", 40, 40, (c) => {
    c.fillStyle = "#fff"; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 8 : 19, a = -Math.PI / 2 + i * Math.PI / 5;
      c.lineTo(20 + Math.cos(a) * r, 20 + Math.sin(a) * r);
    }
    c.closePath(); c.fill();
  });
  // Escudo: burbuja de energía celeste
  lienzo("escudo", 260, 260, (c) => {
    const g = c.createRadialGradient(130, 130, 60, 130, 130, 128);
    g.addColorStop(0, "rgba(79,195,247,0)"); g.addColorStop(0.75, "rgba(79,195,247,0.25)");
    g.addColorStop(0.95, "rgba(180,240,255,0.9)"); g.addColorStop(1, "rgba(180,240,255,0)");
    c.fillStyle = g; c.beginPath(); c.arc(130, 130, 128, 0, Math.PI * 2); c.fill();
  });
  // Onda expansiva de la bomba
  lienzo("onda", 128, 128, (c) => {
    c.strokeStyle = "rgba(200,245,255,1)"; c.lineWidth = 6; c.shadowColor = "#4fc3f7"; c.shadowBlur = 12;
    c.beginPath(); c.arc(64, 64, 56, 0, Math.PI * 2); c.stroke();
  });
  // Corazones del marcador
  const corazon = (c, relleno, borde) => {
    c.fillStyle = relleno; c.strokeStyle = borde; c.lineWidth = 5; c.lineJoin = "round";
    c.beginPath(); c.moveTo(30, 52);
    c.bezierCurveTo(4, 34, 2, 14, 16, 8); c.bezierCurveTo(24, 4, 30, 10, 30, 16);
    c.bezierCurveTo(30, 10, 36, 4, 44, 8); c.bezierCurveTo(58, 14, 56, 34, 30, 52);
    c.closePath(); c.fill(); c.stroke();
  };
  lienzo("corazon", 60, 60, (c) => {
    corazon(c, "#e53935", "#5a0f0f");
    c.fillStyle = "rgba(255,255,255,0.6)"; c.beginPath(); c.ellipse(18, 18, 5, 3.5, -0.6, 0, Math.PI * 2); c.fill();
  });
  lienzo("corazonVacio", 60, 60, (c) => corazon(c, "rgba(60,60,70,0.55)", "#2a2a33"));
  // Ícono de la bomba (bomba pirata con un rayo)
  lienzo("iconoBomba", 100, 100, (c) => {
    c.fillStyle = "#222"; c.strokeStyle = "#000"; c.lineWidth = 4;
    c.beginPath(); c.arc(46, 56, 30, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#555"; c.fillRect(56, 22, 16, 12);
    c.strokeStyle = "#c8a165"; c.lineWidth = 4; c.beginPath(); c.moveTo(64, 22); c.quadraticCurveTo(70, 8, 82, 12); c.stroke();
    c.fillStyle = "#ffd54f"; c.beginPath(); c.arc(84, 12, 6, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#ffd54f"; c.strokeStyle = "#8a5a00"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(48, 36); c.lineTo(36, 58); c.lineTo(46, 58); c.lineTo(40, 78); c.lineTo(58, 50); c.lineTo(48, 50); c.lineTo(54, 36); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.35)"; c.beginPath(); c.arc(34, 44, 7, 0, Math.PI * 2); c.fill();
  });
}

