"use strict";
// =====================================================================
//  Sonido y voz. La voz es la del navegador en español (como en el Juego 1);
//  los efectos se generan en el propio juego, sin archivos externos.
// =====================================================================

const Sonido = (() => {
  let audio = null;
  function activar() {
    if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (audio && audio.state === "suspended") audio.resume();
  }
  // El navegador exige un toque o una tecla antes de permitir sonido
  window.addEventListener("keydown", activar);
  window.addEventListener("pointerdown", activar);

  const listo = () => { activar(); return audio && audio.state === "running"; };

  // Lista de notas: [frecuencia, inicio, duración]
  function notas(lista, tipo = "triangle", vol = 0.22) {
    if (!listo()) return;
    const t0 = audio.currentTime;
    lista.forEach(([f, ini, dur]) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = tipo; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + ini);
      g.gain.exponentialRampToValueAtTime(vol, t0 + ini + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur);
      o.connect(g); g.connect(audio.destination);
      o.start(t0 + ini); o.stop(t0 + ini + dur + 0.05);
    });
  }
  // Sonido que baja o sube de tono (rayos, golpes)
  function barrido(f0, f1, dur, tipo = "sawtooth", vol = 0.08) {
    if (!listo()) return;
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  // Ruido (explosiones), con un filtro para que suene grave y no moleste
  function ruido(dur, vol = 0.3, frec = 900) {
    if (!listo()) return;
    const n = Math.floor(audio.sampleRate * dur), b = audio.createBuffer(1, n, audio.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = b; f.type = "lowpass"; f.frequency.value = frec; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(audio.destination); s.start();
  }

  // ---------- Voz ----------
  let vozES = null;
  function elegirVoz() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices();
    vozES = vs.find(v => /^es[-_](CL|419|MX|US|AR|CO)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null;
  }
  if ("speechSynthesis" in window) { speechSynthesis.onvoiceschanged = elegirVoz; elegirVoz(); }
  // grito = true: más fuerte, rápido y agudo (para los ataques)
  function decir(texto, grito = false) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = vozES ? vozES.lang : "es-ES";
    if (vozES) u.voice = vozES;
    u.rate = grito ? 1.15 : 0.92; u.pitch = grito ? 1.35 : 1.1; u.volume = 1;
    speechSynthesis.speak(u);
  }

  return {
    activar, decir, notas,
    // Cada nivel del rayo suena un poco más agudo y potente
    disparo: (nivel = 0) => barrido(1400 + nivel * 180, 500 + nivel * 70, 0.12 + nivel * 0.02, "square", 0.035),
    subirNivel: () => notas([[523, 0, 0.12], [659, 0.08, 0.12], [784, 0.16, 0.12], [1047, 0.24, 0.12],
                             [1319, 0.32, 0.12], [1568, 0.4, 0.4]], "square", 0.08),
    impacto: () => barrido(500, 120, 0.1, "triangle", 0.12),
    derrota: () => { ruido(0.45, 0.35, 700); notas([[784, 0.05, 0.12], [1047, 0.15, 0.2]], "square", 0.06); },
    golpe: () => { barrido(300, 80, 0.35, "square", 0.12); ruido(0.2, 0.2, 500); },
    escudo: () => notas([[660, 0, 0.15], [880, 0.08, 0.25]], "sine", 0.15),
    bomba: () => { ruido(1.2, 0.6, 400); barrido(180, 40, 1.0, "sawtooth", 0.18); },
    bombaLista: () => notas([[988, 0, 0.12], [1319, 0.1, 0.25]], "triangle", 0.15),
    noLista: () => notas([[220, 0, 0.12]], "sine", 0.12),
    oleada: () => notas([[784, 0, 0.15], [988, 0.12, 0.15], [1175, 0.24, 0.35]], "square", 0.08),
    victoria: () => notas([[523, 0, 0.2], [659, 0.18, 0.2], [784, 0.36, 0.2], [1047, 0.54, 0.6],
                           [784, 0.9, 0.15], [1047, 1.05, 0.8]], "square", 0.09),
    jefeLlega: () => { ruido(1.8, 0.45, 180); barrido(90, 45, 1.8, "sawtooth", 0.12); },
    aviso: () => notas([[440, 0, 0.12], [554, 0.3, 0.12], [659, 0.6, 0.12], [880, 0.9, 0.25]], "square", 0.07),
    carga: () => { barrido(220, 60, 0.6, "sawtooth", 0.12); ruido(0.5, 0.25, 600); },
    llamar: () => notas([[330, 0, 0.15], [392, 0.15, 0.15], [330, 0.3, 0.15], [392, 0.45, 0.2]], "square", 0.08),
    pecho: () => { barrido(160, 60, 0.16, "sine", 0.3); ruido(0.1, 0.2, 300); },
    golpeSuelo: () => { ruido(0.9, 0.6, 250); barrido(140, 35, 0.7, "sawtooth", 0.16); },
    tormenta: () => { ruido(1.8, 0.55, 220); barrido(1600, 90, 0.5, "sawtooth", 0.1); setTimeout(() => { ruido(1.1, 0.5, 500); barrido(900, 60, 0.45, "sawtooth", 0.09); }, 450); },
    fruta: () => notas([[1047, 0, 0.15], [1319, 0.1, 0.15], [1568, 0.2, 0.15], [2093, 0.3, 0.5]], "sine", 0.15),
    mono: () => notas([[700, 0, 0.09], [900, 0.12, 0.09], [700, 0.24, 0.09], [1000, 0.36, 0.14]], "square", 0.06),
    loro: () => { barrido(900, 1700, 0.18, "sawtooth", 0.06); notas([[1500, 0.22, 0.1], [1200, 0.34, 0.16]], "square", 0.05); },
    vuelo: () => barrido(250, 700, 0.9, "triangle", 0.1),
    lanzar: () => barrido(350, 900, 0.25, "triangle", 0.12),
    coco: () => { ruido(0.18, 0.3, 1200); notas([[190, 0, 0.12]], "triangle", 0.2); },
    perder: () => notas([[523, 0, 0.25], [440, 0.25, 0.25], [349, 0.5, 0.5]], "triangle", 0.18),
  };
})();
