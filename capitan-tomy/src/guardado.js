"use strict";
// =====================================================================
//  Guardado del avance: la tablet recuerda la isla, la oleada (o el jefe),
//  los puntos del rayo y el poder de la tormenta.
//  Para empezar de nuevo (adultos): mantener el dedo 4 segundos, sin moverlo,
//  en la esquina de arriba a la derecha.
// =====================================================================

const Guardado = (() => {
  const CLAVE = "capitan-tomy-avance";
  const ISLAS = ["IslaPlaya", "IslaSelva", "IslaHielo", "IslaBarco", "IslaVolcan"];
  // En las pruebas con ?isla=... no se lee ni se escribe, para no ensuciar el avance
  const apagado = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("isla");

  function leer() {
    if (apagado) return null;
    try {
      const a = JSON.parse(localStorage.getItem(CLAVE));
      if (!a || !ISLAS.includes(a.isla)) return null;
      if (a.v !== 2) {   // guardado cuando había 3 oleadas y los niveles eran más cortos
        a.oleada = [0, 3, 5, 7][a.oleada] || 0;
        a.puntos = Math.round((a.puntos || 0) * 1.7);
        a.v = 2;
      }
      return a;
    } catch (err) { return null; }     // sin permiso o dato dañado: se juega desde el comienzo
  }

  function guardar(escena, isla, oleada) {
    if (apagado) return;
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ v: 2, isla, oleada,
        puntos: escena.registry.get("puntos") || 0, tormenta: !!escena.registry.get("tormenta") }));
    } catch (err) {}
  }

  function borrar() { try { localStorage.removeItem(CLAVE); } catch (err) {} }

  // ---------- Cuándo se guarda ----------
  const P = IslaPlaya.prototype;
  const crear = P.create, oleada = P.empezarOleada, jefe = P.empezarJefe, viajar = P.viajarA;

  P.create = function () {
    crear.call(this);
    const n = this.registry.get("oleadaGuardada");
    if (n) { this.oleada = Math.min(n, this.isla.oleadas.length); this.registry.set("oleadaGuardada", 0); }
  };
  P.empezarOleada = function () {
    // Si ya no quedan oleadas, la función original llama al jefe, que guarda lo suyo
    if (this.oleada < this.isla.oleadas.length) guardar(this, this.scene.key, this.oleada);
    return oleada.call(this);
  };
  P.empezarJefe = function () {
    guardar(this, this.scene.key, this.isla.oleadas.length);
    return jefe.call(this);
  };
  P.viajarA = function (clave) {
    guardar(this, clave, 0);
    return viajar.call(this, clave);
  };

  // ---------- Reinicio escondido para adultos ----------
  let espera = null, inicio = null;
  const soltar = () => { clearTimeout(espera); inicio = null; };
  window.addEventListener("pointerdown", e => {
    const lienzo = document.querySelector("canvas");
    if (!lienzo) return;
    const r = lienzo.getBoundingClientRect();
    const x = (e.clientX - r.left) * 1280 / r.width, y = (e.clientY - r.top) * 720 / r.height;
    if (x < 1160 || y > 110) return;
    soltar();
    inicio = { x: e.clientX, y: e.clientY };
    espera = setTimeout(() => { borrar(); location.reload(); }, 4000);
  });
  window.addEventListener("pointermove", e => {
    if (inicio && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 30) soltar();
  });
  window.addEventListener("pointerup", soltar);
  window.addEventListener("pointercancel", soltar);

  return { leer, borrar };
})();
