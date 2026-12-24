"use strict";
// =====================================================================
//  Entrada: joystick arcade, teclado y palanca táctil.
//  Traída del Juego 1, donde ya funcionó con Tomy (PXN 0082, modos Joystick y D-pad).
//  Devuelve siempre { x, y, pulso }: dirección normalizada y "apretó un botón recién".
// =====================================================================

const AJUSTES_ENTRADA = {
  zonaMuerta: 0.40,     // 0 a 1: cuánto hay que empujar la palanca para que se mueva
  radioPalanca: 70,     // tamaño de la palanca táctil (en píxeles del juego)
};

const Entrada = (() => {
  const teclas = {};
  let accionAnterior = false;
  let toqueAccion = false;
  let lienzo = null;          // el canvas del juego, para convertir toques a coordenadas del juego
  const palanca = { id: null, bx: 0, by: 0, x: 0, y: 0 };
  const estado = { modoTactil: false, joystick: false, palanca };

  window.addEventListener("keydown", e => {
    teclas[e.key] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  });
  window.addEventListener("keyup", e => { teclas[e.key] = false; });
  window.addEventListener("contextmenu", e => e.preventDefault());

  // Convierte un toque de pantalla a coordenadas del juego (1280 x 720)
  function aJuego(e) {
    const r = lienzo.getBoundingClientRect();
    return { x: (e.clientX - r.left) * 1280 / r.width, y: (e.clientY - r.top) * 720 / r.height };
  }

  // Zonas táctiles que no son palanca (p. ej. el botón de bomba). Cada una: { x, y, r, alTocar }
  const zonas = [];

  function conectar(canvas) {
    if (lienzo === canvas) return;     // ya conectado por otra isla
    lienzo = canvas;
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", e => {
      e.preventDefault();
      if (e.pointerType === "touch") estado.modoTactil = true;
      const p = aJuego(e);
      for (const z of zonas) {
        if (Math.hypot(p.x - z.x, p.y - z.y) < z.r) { toqueAccion = true; if (z.alTocar) z.alTocar(); return; }
      }
      if (palanca.id === null) {
        palanca.id = e.pointerId;
        palanca.bx = palanca.x = p.x;
        palanca.by = palanca.y = p.y;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });
    canvas.addEventListener("pointermove", e => {
      if (e.pointerId !== palanca.id) return;
      const p = aJuego(e);
      palanca.x = p.x; palanca.y = p.y;
      // Si el dedo se aleja mucho, la base lo sigue (perdona que el dedo se deslice)
      const R = AJUSTES_ENTRADA.radioPalanca;
      const dx = p.x - palanca.bx, dy = p.y - palanca.by, d = Math.hypot(dx, dy);
      if (d > R * 1.4) { const k = (d - R * 1.4) / d; palanca.bx += dx * k; palanca.by += dy * k; }
    });
    const soltar = e => { if (e.pointerId === palanca.id) palanca.id = null; };
    canvas.addEventListener("pointerup", soltar);
    canvas.addEventListener("pointercancel", soltar);
  }

  // Decodifica el "hat" de joysticks en modo D-pad que no usan el mapeo estándar
  function leerHat(v) {
    if (v < -1.05 || v > 1.05) return null;             // posición neutra (~3.28)
    const i = Math.round((v + 1) / (2 / 7)) % 8;
    return [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]][i];
  }

  function leer() {
    let x = 0, y = 0, accion = false;
    // Teclado (para probar sin joystick)
    if (teclas.ArrowLeft) x -= 1;
    if (teclas.ArrowRight) x += 1;
    if (teclas.ArrowUp) y -= 1;
    if (teclas.ArrowDown) y += 1;
    if (teclas[" "] || teclas.Enter) accion = true;

    // Joystick (PXN 0082 en X-input = control estándar)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      estado.joystick = true;
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      if (Math.hypot(ax, ay) > AJUSTES_ENTRADA.zonaMuerta) { x += ax; y += ay; }
      const b = i => gp.buttons[i] && gp.buttons[i].pressed;
      if (b(12)) y -= 1;
      if (b(13)) y += 1;
      if (b(14)) x -= 1;
      if (b(15)) x += 1;
      if (gp.mapping !== "standard" && gp.axes.length > 9) {
        const h = leerHat(gp.axes[9]);
        if (h) { x += h[0]; y += h[1]; }
      }
      // Cualquier botón que no sea dirección sirve como "acción"
      gp.buttons.forEach((bt, i) => { if (bt.pressed && (i < 12 || i > 15)) accion = true; });
    }
    // Palanca virtual (tablet)
    if (palanca.id !== null) {
      const dx = palanca.x - palanca.bx, dy = palanca.y - palanca.by, d = Math.hypot(dx, dy);
      if (d > AJUSTES_ENTRADA.radioPalanca * 0.25) { x += dx / d; y += dy / d; }
    }
    const m = Math.hypot(x, y);
    if (m > 0.01) { x /= m; y /= m; }   // misma velocidad en todas las direcciones
    const pulso = (accion && !accionAnterior) || toqueAccion;
    toqueAccion = false;
    accionAnterior = accion;
    return { x, y, pulso };
  }

  return { conectar, leer, zonas, estado };
})();
