/* Packarps Julquiz – spellogik: spelvärd, spelare (PeerJS/WebRTC) och sololäge. */
(function () {
  "use strict";

  const PUBLIC_URL = "https://ericivarssonops.github.io/packarps-julquiz/";
  const PEER_PREFIX = "packarp-julquiz-";
  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const AVATARS = ["🎅", "🤶", "🦌", "⛄", "🎁", "🍪", "⭐", "🕯️", "🧝", "🐈", "🔔", "🧦", "🍊", "🎿", "❄️", "🍫"];
  const SHAPES = { Vetlanda: "▲", Varberg: "◆", "Växjö": "●", "Örebro": "■" };
  const ICE = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
    ],
  };
  const HOST_KEY = "packarp-host-state-v1";
  const PLAYER_KEY = "packarp-player-v1";
  const SOLO_BOARD_KEY = "packarp-solo-topplista-v1";
  const SOUND_KEY = "packarp-sound";
  const TOTAL = QUESTIONS.length;

  const app = document.getElementById("app");
  const roomPill = document.getElementById("roomPill");

  /* ---------------- Utils ---------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function cityVar(city) {
    return { Vetlanda: "var(--vetlanda)", Varberg: "var(--varberg)", "Växjö": "var(--vaxjo)", "Örebro": "var(--orebro)" }[city] || "var(--gold)";
  }
  function uid() {
    const a = new Uint8Array(12);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  function makeCode() {
    let s = "";
    const a = new Uint8Array(4);
    crypto.getRandomValues(a);
    for (let i = 0; i < 4; i++) s += CODE_ALPHABET[a[i] % CODE_ALPHABET.length];
    return s;
  }
  function cleanCode(s) {
    return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  }
  function ssGet(k) { try { return JSON.parse(sessionStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  let toastTimer = null;
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
  }
  function setRoomPill(code) {
    if (code) { roomPill.textContent = "Rum " + code; roomPill.classList.remove("hidden"); }
    else roomPill.classList.add("hidden");
  }
  function fmt(n) { return Math.round(n).toLocaleString("sv-SE"); }

  /* ---------------- Sound ---------------- */
  let soundOn = true;
  try { soundOn = localStorage.getItem(SOUND_KEY) !== "off"; } catch (e) {}
  let audioCtx = null;
  function ac() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function tone(freq, start, dur, type, gain) {
    const ctx = ac();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.value = freq;
    const t0 = ctx.currentTime + start;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
  function bell(freq, start, dur, gain) {
    const ctx = ac();
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    [[1, 1], [2.76, 0.25], [5.4, 0.08]].forEach(([mult, amp]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = freq * mult;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime((gain || 0.06) * amp, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    });
  }
  const SFX = {
    click() { if (soundOn) tone(520, 0, 0.08, "triangle", 0.06); },
    join() { if (!soundOn) return; tone(660, 0, 0.12, "triangle"); tone(880, 0.1, 0.16, "triangle"); },
    tick() { if (soundOn) tone(980, 0, 0.05, "square", 0.035); },
    lock() { if (soundOn) tone(440, 0, 0.1, "sine", 0.08); },
    correct() { if (!soundOn) return; [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.22, "triangle", 0.1)); },
    wrong() { if (!soundOn) return; tone(220, 0, 0.25, "sawtooth", 0.06); tone(165, 0.18, 0.35, "sawtooth", 0.06); },
    reveal() { if (!soundOn) return; tone(392, 0, 0.18, "sine", 0.08); tone(587, 0.14, 0.3, "sine", 0.08); },
    // Mjuk klockspels-"ding" när en ny fråga dyker upp
    question() { if (!soundOn) return; bell(1318, 0, 0.9, 0.07); bell(1976, 0.0, 0.6, 0.02); },
    // Liten positiv fanfar vid rätt svar
    correctGentle() { if (!soundOn) return; bell(784, 0, 0.7, 0.05); bell(988, 0.12, 0.7, 0.05); bell(1175, 0.24, 1.0, 0.055); },
    fanfare() {
      if (!soundOn) return;
      const seq = [523, 659, 784, 1046, 784, 1046, 1318];
      seq.forEach((f, i) => tone(f, i * 0.14, 0.35, "triangle", 0.1));
    },
    escalate() { if (!soundOn) return; [196, 247, 294, 392].forEach((f, i) => tone(f, i * 0.16, 0.5, "sawtooth", 0.05)); },
  };

  /* ---------------- Julmusik (syntetiserad speldosa, allmän egendom-melodier) ---------------- */
  // [MIDI-ton, längd i slag]; 0 = paus
  const MELODIES = [
    // Stilla natt (F. Gruber, 1818)
    { beat: 0.62, notes: [[67,1.5],[69,0.5],[67,1],[64,3],[67,1.5],[69,0.5],[67,1],[64,3],[74,2],[74,1],[71,3],[72,2],[72,1],[67,3],[69,2],[69,1],[72,1.5],[71,0.5],[69,1],[67,1.5],[69,0.5],[67,1],[64,3],[69,2],[69,1],[72,1.5],[71,0.5],[69,1],[67,1.5],[69,0.5],[67,1],[64,3],[74,2],[74,1],[77,1.5],[74,0.5],[71,1],[72,3],[76,3],[72,1],[67,1],[64,1],[67,1.5],[65,0.5],[62,1],[60,3]] },
    // Nu tändas tusen juleljus (E. Köhler, 1898)
    { beat: 0.5, notes: [[67,1],[67,1],[67,1],[67,1],[67,1.5],[65,0.5],[64,1],[64,2],[65,1],[65,1],[65,1],[65,1],[65,1.5],[64,0.5],[62,1],[62,2],[64,1],[64,1],[64,1],[64,1],[64,1.5],[62,0.5],[60,1],[60,2],[62,1],[62,1],[62,1],[62,1],[62,1.5],[60,0.5],[59,1],[55,2],[67,1],[67,1],[67,1],[67,1],[67,1.5],[65,0.5],[64,1],[64,2],[65,1],[65,1],[65,1],[65,1],[65,1.5],[64,0.5],[62,1],[62,2],[67,1],[67,1],[69,1],[69,1],[71,2],[69,1],[67,3]] },
    // O Tannenbaum (tysk folkmelodi)
    { beat: 0.5, notes: [[60,1],[65,1.5],[65,0.5],[65,1],[67,1],[69,1.5],[69,0.5],[69,1],[69,1],[67,1],[69,1],[70,1],[64,1],[66,1],[65,2],[67,1],[72,1.5],[70,0.5],[70,1],[69,1],[69,1.5],[67,0.5],[67,1],[67,1],[65,1],[67,1],[69,1],[64,1],[66,1],[65,2]] },
  ];
  const Music = {
    master: null, playing: false, want: false, timer: null, nextTime: 0, mi: 0, ni: 0, level: 0.075,
    ensure() {
      const ctx = ac();
      if (!ctx) return null;
      if (!this.master) { this.master = ctx.createGain(); this.master.gain.value = 0.0001; this.master.connect(ctx.destination); }
      return ctx;
    },
    note(freq, t, dur) {
      const ctx = audioCtx;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.9, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, 0.9));
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = freq;
      const o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = freq * 3.01;
      const g2 = ctx.createGain(); g2.gain.value = 0.18;
      o.connect(g); o2.connect(g2).connect(g); g.connect(this.master);
      o.start(t); o2.start(t); o.stop(t + dur + 1.2); o2.stop(t + dur + 1.2);
    },
    schedule() {
      const ctx = audioCtx;
      if (!ctx || !this.playing) return;
      if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
      while (this.nextTime < ctx.currentTime + 0.6) {
        const m = MELODIES[this.mi];
        const [n, b] = m.notes[this.ni];
        const dur = b * m.beat;
        if (n) this.note(440 * Math.pow(2, (n - 69) / 12), this.nextTime, dur * 0.95);
        this.nextTime += dur;
        this.ni++;
        if (this.ni >= m.notes.length) { this.ni = 0; this.mi = (this.mi + 1) % MELODIES.length; this.nextTime += 1.2; }
      }
    },
    start() {
      const ctx = this.ensure();
      if (!ctx || this.playing) return;
      this.playing = true;
      this.nextTime = ctx.currentTime + 0.1;
      this.schedule();
      this.timer = setInterval(() => this.schedule(), 200);
    },
    fade(to, secs) {
      if (!this.master || !audioCtx) return;
      const g = this.master.gain, now = audioCtx.currentTime;
      try { g.cancelScheduledValues(now); } catch (e) {}
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.linearRampToValueAtTime(Math.max(0.0001, to), now + secs);
    },
    set(want) {
      this.want = want;
      if (want && soundOn && !document.hidden) {
        if (!this.ensure()) return;
        if (audioCtx.state !== "running") return; // väntar på första tryck (autoplay-regler)
        this.start();
        this.fade(this.level, 1.6);
      } else if (this.playing) {
        this.fade(0, 0.9);
      }
    },
    refresh() { this.set(this.want); },
  };
  function unlockAudio() {
    const ctx = ac();
    if (ctx && ctx.state === "suspended") ctx.resume().then(() => Music.refresh()).catch(() => {});
    else Music.refresh();
  }
  ["pointerdown", "touchend", "keydown", "click"].forEach((ev) => document.addEventListener(ev, unlockAudio, { passive: true }));
  document.addEventListener("visibilitychange", () => Music.refresh());

  // Vilka skärmar som ska ha julmusik: lobby och väntlägen mellan frågorna, aldrig under själva frågan.
  const MUSIC_PHASES = ["lobby", "leaderboard", "intermission", "podium"];
  let lastQuestionKey = null;
  function updateAmbience() {
    let phase = "start", key = null;
    if (mode === "host" && host.game) { phase = host.game.phase; key = "h" + host.game.qIndex; }
    else if (mode === "player") { phase = player.view ? player.view.phase : "lobby"; key = player.view ? "p" + player.view.qIndex : null; }
    else if (mode === "solo") { phase = solo.phase || "intro"; key = "s" + solo.qIndex; }
    if (phase === "results") phase = "podium";
    // Musiken spelas på värdskärmen (TV/dator), i sololäge och på startsidan –
    // inte på spelarnas mobiler, så att det inte blir eko i vardagsrummet.
    Music.set(mode !== "player" && phase !== "question" && phase !== "reveal");
    if (phase === "question" && key !== null && key !== lastQuestionKey) { lastQuestionKey = key; SFX.question(); }
  }

  const soundBtn = document.getElementById("soundBtn");
  function renderSoundBtn() {
    soundBtn.textContent = soundOn ? "🔊" : "🔇";
    soundBtn.setAttribute("aria-pressed", soundOn ? "false" : "true");
  }
  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    try { localStorage.setItem(SOUND_KEY, soundOn ? "on" : "off"); } catch (e) {}
    renderSoundBtn();
    Music.refresh();
    if (soundOn) SFX.click();
  });
  renderSoundBtn();

  /* ---------------- Info modal ---------------- */
  const infoModal = document.getElementById("infoModal");
  document.getElementById("creditsList").innerHTML = PHOTO_CREDITS.map((c) =>
    '<li><a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.file) + "</a> – " + esc(c.author) + ", " + esc(c.license) + "</li>"
  ).join("");
  document.getElementById("infoBtn").addEventListener("click", () => infoModal.classList.remove("hidden"));
  document.getElementById("infoClose").addEventListener("click", () => infoModal.classList.add("hidden"));
  infoModal.addEventListener("click", (e) => { if (e.target === infoModal) infoModal.classList.add("hidden"); });

  /* ---------------- Snow ---------------- */
  (function snow() {
    const c = document.getElementById("snow");
    const ctx = c.getContext("2d");
    let flakes = [];
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function resize() {
      c.width = window.innerWidth * devicePixelRatio;
      c.height = window.innerHeight * devicePixelRatio;
      const n = Math.min(140, Math.floor(window.innerWidth / 9));
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * c.width, y: Math.random() * c.height,
        r: (Math.random() * 2.2 + 0.6) * devicePixelRatio,
        vy: (Math.random() * 0.6 + 0.25) * devicePixelRatio,
        vx: (Math.random() - 0.5) * 0.3 * devicePixelRatio,
        a: Math.random() * 0.6 + 0.25, p: Math.random() * Math.PI * 2,
      }));
      if (reduce) draw();
    }
    function draw() {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const f of flakes) {
        ctx.beginPath();
        ctx.fillStyle = "rgba(255,255,255," + f.a + ")";
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function step(t) {
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(t / 1400 + f.p) * 0.25 * devicePixelRatio;
        if (f.y > c.height + 5) { f.y = -5; f.x = Math.random() * c.width; }
        if (f.x > c.width + 5) f.x = -5;
        if (f.x < -5) f.x = c.width + 5;
      }
      draw();
      requestAnimationFrame(step);
    }
    window.addEventListener("resize", resize);
    resize();
    if (!reduce) requestAnimationFrame(step);
  })();

  /* ---------------- Confetti ---------------- */
  let confettiStop = null;
  function confetti(durationMs) {
    const c = document.getElementById("confetti");
    const ctx = c.getContext("2d");
    c.width = window.innerWidth * devicePixelRatio;
    c.height = window.innerHeight * devicePixelRatio;
    const colors = ["#e8be6b", "#c0392b", "#f7f1e3", "#3fae7a", "#3d8fd1", "#e04a3a", "#f4dca6"];
    const parts = Array.from({ length: 220 }, () => ({
      x: Math.random() * c.width, y: -Math.random() * c.height * 0.6,
      w: (Math.random() * 8 + 5) * devicePixelRatio, h: (Math.random() * 12 + 6) * devicePixelRatio,
      vy: (Math.random() * 2.5 + 1.8) * devicePixelRatio, vx: (Math.random() - 0.5) * 1.6 * devicePixelRatio,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.2, color: colors[Math.floor(Math.random() * colors.length)],
    }));
    const end = performance.now() + (durationMs || 7000);
    if (confettiStop) confettiStop();
    let running = true;
    confettiStop = () => { running = false; ctx.clearRect(0, 0, c.width, c.height); };
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, c.width, c.height);
      for (const p of parts) {
        p.y += p.vy; p.x += p.vx; p.rot += p.vr;
        if (p.y > c.height + 20) { p.y = -20; p.x = Math.random() * c.width; }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (performance.now() < end) requestAnimationFrame(frame);
      else { running = false; ctx.clearRect(0, 0, c.width, c.height); }
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- Scoring ---------------- */
  function scoreFor(qIndex, correct, elapsedMs, durationMs) {
    if (!correct) return 0;
    const del2 = QUESTIONS[qIndex].del === 2;
    const base = del2 ? 150 : 100;
    const maxBonus = del2 ? 75 : 50;
    const frac = Math.max(0, Math.min(1, 1 - elapsedMs / durationMs));
    return base + Math.round(maxBonus * frac);
  }
  function photoFor(qIndex) {
    const city = QUESTIONS[qIndex].answer;
    const list = CITY_PHOTOS[city];
    return { city, photo: list[qIndex % list.length] };
  }

  /* ---------------- App state ---------------- */
  let mode = null; // 'host' | 'player' | 'solo'
  let ticker = null;
  function stopTicker() { if (ticker) { clearInterval(ticker); ticker = null; } }

  function cityButtons(opts) {
    opts = opts || {};
    return '<div class="answers">' + CITIES.map((city) => {
      const cls = ["city-btn"];
      if (opts.picked === city) cls.push("picked");
      if (opts.reveal) {
        if (city === opts.answer) cls.push("correct"); else cls.push("dim");
      }
      return '<button type="button" class="' + cls.join(" ") + '" data-city="' + esc(city) + '" style="--c:' + cityVar(city) + '"' + (opts.disabled ? " disabled" : "") + '>' +
        '<span class="shape">' + SHAPES[city] + "</span><span>" + esc(city) + "</span>" +
        (opts.reveal && city === opts.answer ? '<span class="check">✓</span>' : "") +
        "</button>";
    }).join("") + "</div>";
  }

  function qBadges(qIndex) {
    const q = QUESTIONS[qIndex];
    return '<span class="badge ' + (q.del === 2 ? "badge-del2" : "badge-del1") + '">' + (q.del === 2 ? "🔥 Del 2 · 1,5× poäng" : "Del 1 · Uppvärmning") + "</span>" +
      '<span class="badge">' + esc(q.category) + "</span>";
  }

  /* =====================================================================
     START SCREEN
     ===================================================================== */
  function renderStart() {
    mode = null;
    stopTicker();
    setRoomPill(null);
    const chips = CITIES.map((c) => '<span class="city-chip" style="--c:' + cityVar(c) + '">' + esc(c) + "</span>").join("");
    const hostSave = ssGet(HOST_KEY);
    app.innerHTML =
      '<section class="screen hero">' +
        '<div class="hero-photo"><img src="images/packarp.jpg" alt="Det röda huset i Packarp" />' +
          '<div class="hero-caption"><span class="dot"></span> Packarp · Juldagen 2026</div></div>' +
        '<div class="hero-copy">' +
          '<div class="eyebrow">Familjens julquiz · 20 frågor</div>' +
          '<h1 class="title">Packarps<br/>Julquiz</h1>' +
          '<div class="subtitle">Vetlanda, Varberg, Växjö eller Örebro?</div>' +
          '<div class="city-chips">' + chips + "</div>" +
          '<div class="menu">' +
            '<button class="btn btn-primary btn-lg" data-go="host" type="button"><span class="ico">📺</span><span class="lbl">Starta som Spelvärd<small>TV / Dator / iPad – visa frågan och QR-koden</small></span><span class="arrow">→</span></button>' +
            '<button class="btn btn-gold btn-lg" data-go="join" type="button"><span class="ico">📱</span><span class="lbl">Gå med som Spelare<small>Mobil – svara på din egen skärm</small></span><span class="arrow">→</span></button>' +
            '<button class="btn btn-ghost btn-lg" data-go="solo" type="button"><span class="ico">🎯</span><span class="lbl">Spela själv<small>Sololäge med topplista på den här enheten</small></span><span class="arrow">→</span></button>' +
            (hostSave && hostSave.code ? '<button class="btn btn-ghost" data-go="resume" type="button">↩️ Återuppta värdspelet (rum ' + esc(hostSave.code) + ")</button>" : "") +
          "</div>" +
        "</div>" +
      "</section>" +
      '<p class="footer-note">God jul från Packarp 🎄 · Bilder från Wikimedia Commons visas efter varje svar</p>';
    $$("[data-go]", app).forEach((b) => b.addEventListener("click", () => {
      SFX.click(); ac();
      const go = b.dataset.go;
      if (go === "host") hostCreate();
      else if (go === "resume") hostResume();
      else if (go === "join") renderJoin();
      else if (go === "solo") renderSoloIntro();
    }));
    updateAmbience();
  }

  document.getElementById("brandBtn").addEventListener("click", () => {
    if (mode === "host" && host.game && host.game.phase !== "lobby" && host.game.phase !== "podium") {
      if (!confirm("Avsluta värdspelet och gå till startsidan?")) return;
    }
    leaveAll();
    renderStart();
  });

  function leaveAll() {
    stopTicker();
    if (host.peer) { try { host.peer.destroy(); } catch (e) {} }
    if (player.conn) { try { player.conn.close(); } catch (e) {} }
    if (player.peer) { try { player.peer.destroy(); } catch (e) {} }
    host.peer = null; host.game = null; host.conns = {};
    player.peer = null; player.conn = null; player.view = null;
    ssDel(HOST_KEY);
  }

  /* =====================================================================
     HOST
     ===================================================================== */
  const host = { peer: null, game: null, conns: {}, code: null, ready: false, error: "" };

  function newGame(code, timerSec) {
    return {
      code, timerSec: timerSec || 20, phase: "lobby", qIndex: 0,
      players: {}, order: [], answers: {}, results: {},
      qStart: 0, durationMs: 0, autoAdvance: false, history: [],
    };
  }
  function saveHost() {
    if (host.game) ssSet(HOST_KEY, { code: host.code, game: host.game });
  }
  function hostCreate() {
    leaveAll();
    mode = "host";
    host.code = makeCode();
    host.game = newGame(host.code, 20);
    host.error = "";
    hostOpenPeer(host.code, 0);
    renderHost();
  }
  function hostResume() {
    const saved = ssGet(HOST_KEY);
    if (!saved) return renderStart();
    leaveAll();
    mode = "host";
    host.code = saved.code;
    host.game = saved.game;
    Object.values(host.game.players).forEach((p) => { p.connected = false; });
    hostOpenPeer(host.code, 0);
    renderHost();
    if (host.game.phase === "question") hostScheduleEnd();
  }
  function hostOpenPeer(code, attempt) {
    if (typeof Peer === "undefined") {
      host.error = "Kunde inte ladda multiplayer-biblioteket. Kontrollera internetanslutningen och ladda om sidan.";
      renderHost();
      return;
    }
    host.ready = false;
    const peer = new Peer(PEER_PREFIX + code, { debug: 0, config: ICE });
    host.peer = peer;
    peer.on("open", () => { host.ready = true; host.error = ""; if (mode === "host") renderHost(); });
    peer.on("connection", (conn) => hostOnConnection(conn));
    peer.on("disconnected", () => { try { peer.reconnect(); } catch (e) {} });
    peer.on("error", (err) => {
      const type = err && err.type;
      if (type === "unavailable-id" && attempt < 5 && host.game && host.game.phase === "lobby" && Object.keys(host.game.players).length === 0) {
        try { peer.destroy(); } catch (e) {}
        host.code = makeCode();
        host.game.code = host.code;
        hostOpenPeer(host.code, attempt + 1);
        return;
      }
      if (type === "unavailable-id") {
        host.error = "Rumskoden är upptagen. Ladda om sidan för att skapa ett nytt rum.";
      } else if (type === "network" || type === "server-error" || type === "socket-error" || type === "socket-closed") {
        host.error = "Tappade kontakten med anslutningsservern. Försöker igen…";
        setTimeout(() => { try { peer.reconnect(); } catch (e) {} }, 2000);
      } else if (type !== "peer-unavailable") {
        host.error = "Anslutningsfel: " + (type || "okänt");
      }
      if (mode === "host") renderHost();
    });
  }
  function hostOnConnection(conn) {
    conn.on("data", (msg) => hostOnMessage(conn, msg));
    conn.on("close", () => hostOnDisconnect(conn));
    conn.on("error", () => hostOnDisconnect(conn));
  }
  function hostOnDisconnect(conn) {
    const pid = conn._pid;
    if (!pid || !host.game) return;
    if (host.conns[pid] === conn) {
      delete host.conns[pid];
      const p = host.game.players[pid];
      if (p) p.connected = false;
      saveHost();
      if (mode === "host") { renderHost(); if (host.game.phase === "question") hostMaybeEnd(); }
    }
  }
  function hostOnMessage(conn, msg) {
    if (!msg || typeof msg !== "object" || !host.game) return;
    const g = host.game;
    if (msg.type === "join") {
      const pid = String(msg.playerId || "").slice(0, 64);
      const name = String(msg.name || "").trim().slice(0, 18) || "Spelare";
      const avatar = AVATARS.includes(msg.avatar) ? msg.avatar : "🎅";
      if (!pid) return;
      let p = g.players[pid];
      if (!p && g.phase !== "lobby" && g.phase !== "podium") {
        conn.send({ type: "reject", reason: "Spelet har redan börjat. Vänta tills nästa omgång!" });
        return;
      }
      if (!p && g.phase === "podium") {
        conn.send({ type: "reject", reason: "Omgången är slut. Be värden starta en ny omgång!" });
        return;
      }
      if (!p) {
        p = { id: pid, name, avatar, score: 0, streak: 0, bestStreak: 0, connected: true, correctByCity: {}, totalByCity: {} };
        g.players[pid] = p;
        g.order.push(pid);
        SFX.join();
      } else {
        p.connected = true;
        if (g.phase === "lobby") { p.name = name; p.avatar = avatar; }
      }
      const prev = host.conns[pid];
      conn._pid = pid;
      host.conns[pid] = conn;
      // Stäng den gamla anslutningen EFTER att den nya registrerats, så att
      // close-händelsen inte markerar spelaren som offline.
      if (prev && prev !== conn) { try { prev.close(); } catch (e) {} }
      saveHost();
      hostSendTo(pid);
      renderHost();
      return;
    }
    if (msg.type === "answer") {
      const pid = conn._pid;
      if (!pid || !g.players[pid]) return;
      if (g.phase !== "question" || msg.qIndex !== g.qIndex) return;
      if (g.answers[pid]) return;
      if (!CITIES.includes(msg.choice)) return;
      const now = Date.now();
      if (now > g.qStart + g.durationMs + 1500) return;
      g.answers[pid] = { choice: msg.choice, elapsed: Math.max(0, Math.min(g.durationMs, now - g.qStart)) };
      SFX.lock();
      saveHost();
      hostSendTo(pid);
      renderHost();
      hostMaybeEnd();
    }
  }

  function activePlayers() {
    const g = host.game;
    return g.order.map((id) => g.players[id]).filter(Boolean);
  }
  function rankedPlayers() {
    const list = activePlayers().slice();
    list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "sv"));
    let rank = 0, prev = null;
    return list.map((p, i) => {
      if (prev === null || p.score !== prev) rank = i + 1;
      prev = p.score;
      return Object.assign({ rank }, p);
    });
  }
  function rankLabel(rank) {
    return rank + ":a";
  }

  function hostBuildView(pid) {
    const g = host.game;
    const q = QUESTIONS[g.qIndex];
    const me = g.players[pid];
    const view = {
      type: "state", phase: g.phase, qIndex: g.qIndex, total: TOTAL, code: g.code, timerSec: g.timerSec,
      players: activePlayers().map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, connected: p.connected, answered: !!g.answers[p.id] })),
    };
    if (me) view.me = { id: me.id, name: me.name, avatar: me.avatar, score: me.score, streak: me.streak };
    if (g.phase === "question" || g.phase === "reveal") {
      view.question = { text: q.text, category: q.category, del: q.del };
    }
    if (g.phase === "question") {
      view.remainingMs = Math.max(0, g.qStart + g.durationMs - Date.now());
      view.durationMs = g.durationMs;
      view.myAnswer = g.answers[pid] ? g.answers[pid].choice : null;
    }
    if (g.phase === "reveal" || g.phase === "leaderboard" || g.phase === "podium") {
      const r = g.results[pid] || null;
      view.myResult = r;
    }
    if (g.phase === "reveal") {
      view.answer = q.answer;
      view.explanation = q.explanation;
      const ph = photoFor(g.qIndex);
      view.photo = ph.photo;
      view.counts = countChoices();
    }
    if (g.phase === "leaderboard" || g.phase === "podium" || g.phase === "reveal") {
      const ranked = rankedPlayers();
      view.leaderboard = ranked.map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, score: p.score, rank: p.rank, streak: p.streak, connected: p.connected,
        delta: (g.results[p.id] && g.phase !== "podium") ? g.results[p.id].points : 0,
        prevRank: g.prevRanks ? g.prevRanks[p.id] : null,
      }));
      const mine = ranked.find((p) => p.id === pid);
      view.myRank = mine ? mine.rank : null;
    }
    if (g.phase === "podium") view.cityStats = cityStatsAll();
    return view;
  }
  function hostSendTo(pid) {
    const conn = host.conns[pid];
    if (conn && conn.open) { try { conn.send(hostBuildView(pid)); } catch (e) {} }
  }
  function hostBroadcast() {
    Object.keys(host.conns).forEach(hostSendTo);
  }
  function countChoices() {
    const g = host.game;
    const counts = {};
    CITIES.forEach((c) => { counts[c] = 0; });
    Object.values(g.answers).forEach((a) => { counts[a.choice] = (counts[a.choice] || 0) + 1; });
    return counts;
  }
  function cityStatsAll() {
    const stats = {};
    CITIES.forEach((c) => { stats[c] = { right: 0, total: 0 }; });
    activePlayers().forEach((p) => {
      CITIES.forEach((c) => {
        stats[c].right += (p.correctByCity && p.correctByCity[c]) || 0;
        stats[c].total += (p.totalByCity && p.totalByCity[c]) || 0;
      });
    });
    return stats;
  }

  let endTimer = null;
  function hostScheduleEnd() {
    clearTimeout(endTimer);
    const g = host.game;
    const left = Math.max(0, g.qStart + g.durationMs - Date.now());
    endTimer = setTimeout(() => { if (host.game && host.game.phase === "question") hostReveal(); }, left + 300);
  }
  function hostStartQuestion(i) {
    const g = host.game;
    g.qIndex = i;
    g.phase = "question";
    g.answers = {};
    g.results = {};
    g.durationMs = g.timerSec * 1000;
    g.qStart = Date.now() + 600; // liten fördröjning så alla hinner se frågan
    saveHost();
    hostBroadcast();
    renderHost();
    hostScheduleEnd();
  }
  function hostMaybeEnd() {
    const g = host.game;
    if (g.phase !== "question") return;
    const active = activePlayers().filter((p) => p.connected);
    if (active.length > 0 && active.every((p) => g.answers[p.id])) {
      setTimeout(() => { if (host.game && host.game.phase === "question") hostReveal(); }, 700);
    }
  }
  function hostReveal() {
    const g = host.game;
    clearTimeout(endTimer);
    const q = QUESTIONS[g.qIndex];
    g.prevRanks = {};
    rankedPlayers().forEach((p) => { g.prevRanks[p.id] = p.rank; });
    activePlayers().forEach((p) => {
      const a = g.answers[p.id];
      const correct = !!a && a.choice === q.answer;
      const pts = a ? scoreFor(g.qIndex, correct, a.elapsed, g.durationMs) : 0;
      p.score += pts;
      p.streak = correct ? p.streak + 1 : 0;
      p.bestStreak = Math.max(p.bestStreak || 0, p.streak);
      p.totalByCity = p.totalByCity || {}; p.correctByCity = p.correctByCity || {};
      p.totalByCity[q.answer] = (p.totalByCity[q.answer] || 0) + 1;
      if (correct) p.correctByCity[q.answer] = (p.correctByCity[q.answer] || 0) + 1;
      g.results[p.id] = { choice: a ? a.choice : null, correct, points: pts, streak: p.streak, elapsed: a ? a.elapsed : null };
    });
    g.phase = "reveal";
    saveHost();
    const anyRight = Object.values(g.results).some((r) => r && r.correct);
    if (anyRight) SFX.correctGentle(); else SFX.reveal();
    hostBroadcast();
    renderHost();
  }
  function hostLeaderboard() {
    const g = host.game;
    g.phase = "leaderboard";
    saveHost();
    hostBroadcast();
    renderHost();
    scheduleAuto();
  }
  let autoTimer = null;
  function scheduleAuto() {
    clearTimeout(autoTimer);
    const g = host.game;
    if (g && g.phase === "leaderboard" && g.autoAdvance) {
      autoTimer = setTimeout(() => hostNext(), 12000);
    }
  }
  function hostNext() {
    clearTimeout(autoTimer);
    const g = host.game;
    if (g.qIndex === 9) {
      g.phase = "intermission";
      saveHost(); SFX.escalate();
      hostBroadcast(); renderHost();
    } else if (g.qIndex >= TOTAL - 1) {
      hostPodium();
    } else {
      hostStartQuestion(g.qIndex + 1);
    }
  }
  function hostPodium() {
    const g = host.game;
    g.phase = "podium";
    saveHost();
    hostBroadcast();
    renderHost();
  }
  function hostPlayAgain() {
    const g = host.game;
    const keep = {};
    Object.values(g.players).forEach((p) => {
      keep[p.id] = Object.assign({}, p, { score: 0, streak: 0, bestStreak: 0, correctByCity: {}, totalByCity: {} });
    });
    const ng = newGame(g.code, g.timerSec);
    ng.players = keep; ng.order = g.order.slice(); ng.autoAdvance = g.autoAdvance;
    host.game = ng;
    saveHost();
    hostBroadcast();
    renderHost();
  }

  /* ---------- Host rendering ---------- */
  function renderHost() {
    if (mode !== "host" || !host.game) return;
    setRoomPill(host.code);
    const g = host.game;
    const banner = host.error ? '<div class="status-banner">' + esc(host.error) + "</div>" : "";
    let html = "";
    if (g.phase === "lobby") html = hostLobbyHtml();
    else if (g.phase === "question") html = hostQuestionHtml();
    else if (g.phase === "reveal") html = hostRevealHtml();
    else if (g.phase === "leaderboard") html = leaderboardHtml({ host: true, qIndex: g.qIndex });
    else if (g.phase === "intermission") html = intermissionHtml(true);
    else if (g.phase === "podium") html = podiumHtml({ host: true });
    app.innerHTML = banner + html;
    bindHost();
    if (g.phase === "lobby") drawQr();
    if (g.phase === "question") startHostTicker();
    else stopTicker();
    if (g.phase === "podium") { confetti(9000); SFX.fanfare(); }
    updateAmbience();
  }

  function hostLobbyHtml() {
    const g = host.game;
    const players = activePlayers();
    const url = PUBLIC_URL + "?room=" + g.code;
    return '<section class="screen lobby">' +
      '<div class="lobby-left"><img src="images/packarp.jpg" alt="Det röda huset i Packarp" />' +
        '<div class="lobby-left-content"><div class="eyebrow">Spelvärd</div><h2>Packarps Julquiz</h2>' +
        '<div class="subtitle">Vetlanda · Varberg · Växjö · Örebro</div></div></div>' +
      '<div class="glass join-card">' +
        '<div class="join-grid">' +
          '<div class="qr-wrap" id="qr"></div>' +
          '<div><div class="muted" style="font-weight:700">Rumskod</div><div class="room-code">' + esc(g.code) + "</div>" +
          '<div class="join-url">Skanna QR-koden eller gå till<br/><b>' + esc(PUBLIC_URL.replace("https://", "")) + "</b><br/>och skriv in koden.</div>" +
          (host.ready ? "" : '<div class="muted small" style="margin-top:6px">Öppnar rummet…</div>') + "</div>" +
        "</div>" +
        '<div class="players-head"><h3>Spelare</h3><span class="muted"><b id="pcount">' + players.length + "</b> anslutna</span></div>" +
        '<div class="players-grid" id="lobbyPlayers">' + (players.length ? players.map((p) =>
          '<span class="player-chip' + (p.connected ? "" : " offline") + '"><span class="av">' + esc(p.avatar) + "</span>" + esc(p.name) + "</span>").join("")
          : '<span class="muted">Väntar på att familjen ska hoppa in… 📱</span>') + "</div>" +
        '<div class="row between"><div><div class="muted" style="font-weight:700;margin-bottom:6px">Tid per fråga</div>' +
          '<div class="seg" id="timerSeg">' + [15, 20, 30].map((s) => '<button type="button" data-sec="' + s + '" class="' + (g.timerSec === s ? "active" : "") + '">' + s + " s</button>").join("") + "</div></div>" +
          '<button class="btn btn-gold btn-lg" id="startGame" type="button"' + (players.length ? "" : " disabled") + ">Starta spelet 🎄</button></div>" +
      "</div></section>";
  }
  function drawQr() {
    const el = document.getElementById("qr");
    if (!el) return;
    const url = PUBLIC_URL + "?room=" + host.game.code;
    el.innerHTML = "";
    if (typeof QRCode !== "undefined") {
      try { new QRCode(el, { text: url, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M }); return; } catch (e) {}
    }
    el.innerHTML = '<div style="color:#000;font-weight:700;padding:20px;max-width:220px">QR-koden kunde inte laddas. Använd rumskoden i stället.</div>';
  }

  function timerHtml() {
    return '<div class="timer-row"><div class="timer" id="timerBar"><i></i></div><div class="timer-num" id="timerNum">--</div></div>';
  }
  function startHostTicker() {
    stopTicker();
    let lastSec = null;
    const upd = () => {
      const g = host.game;
      if (!g || g.phase !== "question") return stopTicker();
      const left = Math.max(0, g.qStart + g.durationMs - Date.now());
      const frac = left / g.durationMs;
      const bar = $("#timerBar"), num = $("#timerNum");
      if (bar) { $("i", bar).style.width = (frac * 100).toFixed(2) + "%"; bar.classList.toggle("low", frac < 0.25); }
      const sec = Math.ceil(left / 1000);
      if (num) { num.textContent = sec; num.classList.toggle("low", sec <= 5 && sec > 0); }
      if (sec !== lastSec && sec <= 5 && sec > 0 && left > 0) SFX.tick();
      lastSec = sec;
    };
    upd();
    ticker = setInterval(upd, 100);
  }

  function hostQuestionHtml() {
    const g = host.game;
    const q = QUESTIONS[g.qIndex];
    const players = activePlayers();
    const answered = players.filter((p) => g.answers[p.id]).length;
    return '<section class="screen">' +
      '<div class="q-head"><div class="row">' + qBadges(g.qIndex) + '</div><div class="q-progress">Fråga ' + (g.qIndex + 1) + " / " + TOTAL + "</div></div>" +
      timerHtml() +
      '<div class="glass question-card"><h2 class="question-text">' + esc(q.text) + "</h2></div>" +
      cityButtons({ disabled: true }) +
      '<div class="glass answered-strip"><div class="row between"><div class="answered-count"><b>' + answered + "</b> av " + players.length + " har svarat</div>" +
        '<button class="btn btn-ghost" id="skipReveal" type="button">Visa svaret nu</button></div>' +
        '<div class="mini-chips">' + players.map((p) => '<span class="mini-chip' + (g.answers[p.id] ? " done" : "") + (p.connected ? "" : " offline") + '">' + esc(p.avatar) + " " + esc(p.name) + (g.answers[p.id] ? " ✓" : "") + "</span>").join("") + "</div>" +
      "</div></section>";
  }

  function barsHtml(counts, answer) {
    const max = Math.max(1, ...CITIES.map((c) => counts[c] || 0));
    return '<div class="glass bars">' + CITIES.map((c) =>
      '<div class="bar-row' + (c === answer ? " right" : "") + '"><div class="bar-name">' + SHAPES[c] + " " + esc(c) + "</div>" +
      '<div class="bar-track"><div class="bar-fill" data-w="' + (((counts[c] || 0) / max) * 100).toFixed(1) + '" style="--c:' + cityVar(c) + '"></div></div>' +
      '<div>' + (counts[c] || 0) + "</div></div>").join("") + "</div>";
  }
  function animateBars() {
    requestAnimationFrame(() => $$(".bar-fill").forEach((b) => { b.style.width = b.dataset.w + "%"; }));
  }

  function hostRevealHtml() {
    const g = host.game;
    const q = QUESTIONS[g.qIndex];
    const ph = photoFor(g.qIndex);
    const players = activePlayers();
    setTimeout(animateBars, 30);
    return '<section class="screen">' +
      '<div class="q-head"><div class="row">' + qBadges(g.qIndex) + '</div><div class="q-progress">Fråga ' + (g.qIndex + 1) + " / " + TOTAL + "</div></div>" +
      '<div class="reveal">' +
        '<div class="reveal-photo"><img src="' + esc(ph.photo.src) + '" alt="' + esc(ph.photo.caption) + '" />' +
          '<div class="cap"><div class="muted" style="font-weight:800;letter-spacing:2px;text-transform:uppercase;font-size:13px">Rätt svar</div><div class="city">' + esc(q.answer) + '</div><div class="place">' + esc(ph.photo.caption) + "</div></div></div>" +
        '<div class="reveal-side">' +
          '<div class="glass explain"><div class="muted" style="font-weight:700;margin-bottom:6px">' + esc(q.text) + "</div>" + esc(q.explanation) + "</div>" +
          barsHtml(countChoices(), q.answer) +
          '<div class="glass bars"><div class="muted" style="font-weight:700">Vilka svarade rätt?</div><div class="who">' +
            players.map((p) => { const r = g.results[p.id] || {}; return '<span class="mini-chip ' + (r.correct ? "right" : "wrong") + '">' + esc(p.avatar) + " " + esc(p.name) + " " + (r.correct ? "✓ +" + r.points : "✗") + "</span>"; }).join("") +
          "</div></div>" +
          '<button class="btn btn-gold btn-lg btn-block" id="toBoard" type="button">Visa ställningen →</button>' +
        "</div>" +
      "</div></section>";
  }

  function leaderboardHtml(opts) {
    const g = host.game;
    const ranked = rankedPlayers();
    const last = g.qIndex >= TOTAL - 1;
    return '<section class="screen lb">' +
      '<div class="center"><span class="badge ' + (QUESTIONS[g.qIndex].del === 2 ? "badge-del2" : "badge-del1") + '">' + (QUESTIONS[g.qIndex].del === 2 ? "🔥 Del 2" : "Del 1") + "</span></div>" +
      "<h2>Ställning efter fråga " + (g.qIndex + 1) + " / " + TOTAL + "</h2>" +
      '<div class="lb-list">' + ranked.map((p, i) => {
        const r = g.results[p.id] || {};
        const prev = g.prevRanks ? g.prevRanks[p.id] : null;
        let mv = "";
        if (prev && prev > p.rank) mv = '<span class="move up">▲ ' + (prev - p.rank) + "</span>";
        else if (prev && prev < p.rank) mv = '<span class="move down">▼ ' + (p.rank - prev) + "</span>";
        return '<div class="lb-row' + (p.rank === 1 ? " leader" : "") + '" style="animation-delay:' + (i * 0.07) + 's">' +
          '<div class="lb-rank">' + (p.rank === 1 ? "👑" : p.rank) + "</div>" +
          '<div class="lb-av">' + esc(p.avatar) + "</div>" +
          '<div class="lb-name">' + esc(p.name) + (p.rank === 1 ? ' <span class="badge badge-del1" style="padding:3px 9px">Leder</span>' : "") +
            (p.streak >= 2 ? ' <span class="streak">🔥 ' + p.streak + "</span>" : "") + " " + mv + (p.connected ? "" : ' <span class="muted small">(offline)</span>') + "</div>" +
          '<div class="lb-delta' + (r.points ? "" : " zero") + '">' + (r.points ? "+" + r.points : "+0") + "</div>" +
          '<div class="lb-score">' + fmt(p.score) + "</div></div>";
      }).join("") + "</div>" +
      (opts.host ? '<div class="lb-actions"><button class="btn btn-gold btn-lg" id="nextQ" type="button">' + (last ? "Visa prispallen 🏆" : g.qIndex === 9 ? "Till Del 2 🔥" : "Nästa fråga →") + "</button></div>" +
        '<div class="center"><label class="toggle"><input type="checkbox" id="autoAdv"' + (g.autoAdvance ? " checked" : "") + "/> Gå vidare automatiskt efter 12 sekunder</label></div>" : "") +
      "</section>";
  }

  function intermissionHtml(isHost) {
    return '<section class="screen inter"><div class="glass inter-card">' +
      '<div class="flame">🔥</div>' +
      "<h2>Del 2: Nu skruvar vi upp svårighetsgraden!</h2>" +
      '<div class="mult">1,5× poäng</div>' +
      '<p class="muted" style="font-size:18px;margin-top:18px">Fråga 11–20 är klurigare – och värda mer. Allt kan fortfarande hända!</p>' +
      (isHost ? '<div class="lb-actions"><button class="btn btn-gold btn-lg" id="startDel2" type="button">Kör fråga 11 →</button></div>' : '<p class="muted">Vänta på spelvärden…</p>') +
      "</div></section>";
  }

  function podiumHtml(opts) {
    const ranked = opts.ranked || rankedPlayers();
    const top = [ranked[1], ranked[0], ranked[2]];
    const classes = ["p2", "p1", "p3"];
    const nums = [2, 1, 3];
    const stats = opts.cityStats || cityStatsAll();
    return '<section class="screen podium-wrap">' +
      '<div class="center eyebrow">Packarps Julquiz · Final</div>' +
      "<h2>" + (ranked[0] ? esc(ranked[0].avatar) + " " + esc(ranked[0].name) + " vinner! 🏆" : "Prispallen") + "</h2>" +
      '<div class="podium">' + top.map((p, i) => p ?
        '<div class="pod ' + classes[i] + '">' + (nums[i] === 1 ? '<div class="crown">👑</div>' : "") + '<div class="av">' + esc(p.avatar) + '</div><div class="nm">' + esc(p.name) + '</div><div class="sc">' + fmt(p.score) + " p</div>" +
        '<div class="block">' + nums[i] + "</div></div>" : '<div class="pod ' + classes[i] + '"></div>').join("") + "</div>" +
      '<div class="lb" style="margin-top:10px"><h3 class="center" style="font-size:26px">Slutställning</h3><div class="lb-list">' + ranked.map((p, i) =>
        '<div class="lb-row' + (p.rank === 1 ? " leader" : "") + (opts.meId === p.id ? " me" : "") + '" style="animation-delay:' + (i * 0.06) + 's"><div class="lb-rank">' + p.rank + '</div><div class="lb-av">' + esc(p.avatar) + '</div>' +
        '<div class="lb-name">' + esc(p.name) + (opts.meId === p.id ? ' <span class="you">Du</span>' : "") + (p.bestStreak >= 3 ? ' <span class="streak">🔥 ' + p.bestStreak + " i rad</span>" : "") + '</div><div class="lb-delta"></div><div class="lb-score">' + fmt(p.score) + "</div></div>").join("") + "</div></div>" +
      '<div class="glass stats"><h3>Rätt per stad</h3><div class="stat-grid">' + CITIES.map((c) => {
        const s = stats[c] || { right: 0, total: 0 };
        const pct = s.total ? Math.round((s.right / s.total) * 100) : 0;
        return '<div class="stat" style="--c:' + cityVar(c) + '"><div class="c">' + esc(c) + '</div><div class="v">' + pct + '%</div><div class="s">' + s.right + " av " + s.total + " rätt</div></div>";
      }).join("") + "</div></div>" +
      (opts.host ? '<div class="lb-actions"><button class="btn btn-gold btn-lg" id="again" type="button">Spela igen med samma gäng 🔁</button><button class="btn btn-ghost" id="toStart" type="button">Till startsidan</button></div>' : "") +
      (opts.player ? '<p class="center muted">Vänta på spelvärden om ni vill köra en ny omgång.</p>' : "") +
      "</section>";
  }

  function bindHost() {
    const g = host.game;
    $$("#timerSeg button").forEach((b) => b.addEventListener("click", () => {
      g.timerSec = Number(b.dataset.sec); saveHost(); SFX.click(); renderHost();
    }));
    const start = $("#startGame");
    if (start) start.addEventListener("click", () => { if (activePlayers().length) { SFX.click(); hostStartQuestion(0); } });
    const skip = $("#skipReveal");
    if (skip) skip.addEventListener("click", () => hostReveal());
    const tb = $("#toBoard");
    if (tb) tb.addEventListener("click", () => { SFX.click(); hostLeaderboard(); });
    const nx = $("#nextQ");
    if (nx) nx.addEventListener("click", () => { SFX.click(); hostNext(); });
    const auto = $("#autoAdv");
    if (auto) auto.addEventListener("change", () => { g.autoAdvance = auto.checked; saveHost(); scheduleAuto(); });
    const d2 = $("#startDel2");
    if (d2) d2.addEventListener("click", () => { SFX.click(); hostStartQuestion(10); });
    const again = $("#again");
    if (again) again.addEventListener("click", () => hostPlayAgain());
    const ts = $("#toStart");
    if (ts) ts.addEventListener("click", () => { leaveAll(); renderStart(); });
  }

  /* =====================================================================
     PLAYER
     ===================================================================== */
  const player = { peer: null, conn: null, code: "", playerId: null, name: "", avatar: "🎅", view: null, offsetEnd: 0, status: "", retry: 0, joined: false };

  function renderJoin(prefill) {
    mode = "player";
    stopTicker();
    const saved = ssGet(PLAYER_KEY) || {};
    const params = new URLSearchParams(location.search);
    const code = cleanCode(prefill || params.get("room") || saved.room || "");
    setRoomPill(null);
    const avatar = AVATARS.includes(saved.avatar) ? saved.avatar : AVATARS[Math.floor(Math.random() * 6)];
    player.avatar = avatar;
    app.innerHTML = '<section class="screen narrow"><div class="glass panel" style="display:grid;gap:18px">' +
      '<div class="center"><div class="eyebrow">Spelare</div><h2 style="font-size:36px">Gå med i quizet</h2></div>' +
      '<div class="field"><label for="codeIn">Rumskod</label><input type="text" id="codeIn" class="code-input" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="' + esc(code) + '" /></div>' +
      '<div class="field"><label for="nameIn">Ditt namn</label><input type="text" id="nameIn" maxlength="18" autocomplete="given-name" placeholder="Skriv ditt namn" value="' + esc(saved.name || "") + '" /></div>' +
      '<div class="field"><label>Välj avatar</label><div class="avatars" id="avatarPick">' + AVATARS.map((a) => '<button type="button" data-av="' + a + '" class="' + (a === avatar ? "active" : "") + '">' + a + "</button>").join("") + "</div></div>" +
      '<div class="status-banner hidden" id="joinErr"></div>' +
      '<button class="btn btn-gold btn-lg btn-block" id="joinBtn" type="button">Gå med 🎄</button>' +
      '<button class="btn btn-ghost" id="backStart" type="button">← Tillbaka</button>' +
      "</div></section>";
    $$("#avatarPick button").forEach((b) => b.addEventListener("click", () => {
      player.avatar = b.dataset.av;
      $$("#avatarPick button").forEach((x) => x.classList.toggle("active", x === b));
      SFX.click();
    }));
    $("#backStart").addEventListener("click", () => renderStart());
    const join = () => {
      const c = cleanCode($("#codeIn").value);
      const n = $("#nameIn").value.trim().slice(0, 18);
      if (c.length !== 4) return showJoinErr("Skriv in den 4 tecken långa rumskoden från värdskärmen.");
      if (!n) return showJoinErr("Skriv ditt namn först.");
      ac();
      const savedNow = ssGet(PLAYER_KEY) || {};
      player.playerId = savedNow.playerId || uid();
      player.name = n; player.code = c;
      ssSet(PLAYER_KEY, { playerId: player.playerId, name: n, avatar: player.avatar, room: c });
      playerConnect();
    };
    $("#joinBtn").addEventListener("click", join);
    $("#nameIn").addEventListener("keydown", (e) => { if (e.key === "Enter") join(); });
    if (code.length === 4 && !saved.name) setTimeout(() => $("#nameIn").focus(), 100);
    updateAmbience();
  }
  function showJoinErr(msg) {
    const e = $("#joinErr");
    if (e) { e.textContent = msg; e.classList.remove("hidden"); }
  }

  function playerConnect() {
    mode = "player";
    if (player.conn) { try { player.conn.close(); } catch (e) {} }
    if (player.peer) { try { player.peer.destroy(); } catch (e) {} }
    player.conn = null;
    setRoomPill(player.code);
    renderPlayerStatus("Ansluter till rum " + player.code + "…");
    if (typeof Peer === "undefined") return renderPlayerStatus("Kunde inte ladda multiplayer-biblioteket. Ladda om sidan.", true);
    const peer = new Peer({ debug: 0, config: ICE });
    player.peer = peer;
    peer.on("open", () => {
      const conn = peer.connect(PEER_PREFIX + player.code, { reliable: true });
      player.conn = conn;
      const timeout = setTimeout(() => {
        if (!player.joined && mode === "player") renderPlayerStatus("Fick ingen kontakt med rummet. Kontrollera koden och att värdskärmen visar lobbyn.", true);
      }, 12000);
      conn.on("open", () => {
        conn.send({ type: "join", playerId: player.playerId, name: player.name, avatar: player.avatar });
      });
      conn.on("data", (msg) => {
        if (!msg) return;
        clearTimeout(timeout);
        if (msg.type === "reject") { player.joined = false; renderPlayerStatus(msg.reason, true); return; }
        if (msg.type === "state") {
          if (!player.joined) SFX.join();
          player.joined = true;
          player.retry = 0;
          playerOnState(msg);
        }
      });
      conn.on("close", () => playerLost());
      conn.on("error", () => playerLost());
    });
    peer.on("error", (err) => {
      const type = err && err.type;
      if (type === "peer-unavailable") renderPlayerStatus("Hittar inget rum med koden " + player.code + ". Kontrollera koden och att värden har startat spelet.", true);
      else if (type === "network" || type === "server-error" || type === "socket-error" || type === "socket-closed") playerLost();
    });
    peer.on("disconnected", () => { try { peer.reconnect(); } catch (e) {} });
  }
  let reconnectTimer = null;
  function playerLost() {
    if (mode !== "player") return;
    player.joined = false;
    renderPlayerStatus("Tappade anslutningen. Försöker ansluta igen…");
    clearTimeout(reconnectTimer);
    player.retry++;
    reconnectTimer = setTimeout(() => { if (mode === "player") playerConnect(); }, Math.min(6000, 1200 * player.retry));
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && mode === "player" && player.code) {
      if (!player.conn || !player.conn.open) playerConnect();
    }
  });

  function renderPlayerStatus(msg, fatal) {
    stopTicker();
    app.innerHTML = '<section class="screen narrow"><div class="glass panel center" style="display:grid;gap:16px;justify-items:center">' +
      '<div style="font-size:54px">' + (fatal ? "🤔" : "📡") + "</div><h2>" + esc(msg) + "</h2>" +
      (fatal ? '<button class="btn btn-gold" id="retryJoin" type="button">Försök igen</button><button class="btn btn-ghost" id="changeCode" type="button">Ändra kod eller namn</button>' : "") +
      "</div></section>";
    const r = $("#retryJoin"); if (r) r.addEventListener("click", () => playerConnect());
    const c = $("#changeCode"); if (c) c.addEventListener("click", () => renderJoin(player.code));
    updateAmbience();
  }

  function playerOnState(v) {
    const prev = player.view;
    player.view = v;
    if (v.phase === "question") {
      player.offsetEnd = performance.now() + v.remainingMs;
      player.durationMs = v.durationMs;
    }
    renderPlayer();
    if (v.phase === "reveal" && (!prev || prev.phase !== "reveal" || prev.qIndex !== v.qIndex)) {
      if (v.myResult && v.myResult.correct) SFX.correct(); else SFX.wrong();
    }
    if (v.phase === "intermission" && (!prev || prev.phase !== "intermission")) SFX.escalate();
    if (v.phase === "podium" && (!prev || prev.phase !== "podium")) { confetti(9000); SFX.fanfare(); }
  }

  function renderPlayer() {
    const v = player.view;
    if (!v || mode !== "player") return;
    updateAmbience();
    setRoomPill(v.code);
    if (v.phase === "lobby") {
      stopTicker();
      app.innerHTML = '<section class="screen narrow"><div class="glass panel center" style="display:grid;gap:14px;justify-items:center">' +
        '<div style="font-size:72px" class="big">' + esc(player.avatar) + "</div>" +
        '<h2 style="font-size:34px">Du är med, ' + esc(player.name) + "!</h2>" +
        '<p class="muted">Titta på värdskärmen. Spelet börjar snart…</p>' +
        '<div class="players-grid" style="justify-content:center">' + v.players.map((p) => '<span class="player-chip' + (p.connected ? "" : " offline") + '"><span class="av">' + esc(p.avatar) + "</span>" + esc(p.name) + "</span>").join("") + "</div>" +
        "</div></section>";
      return;
    }
    if (v.phase === "question") {
      const q = v.question;
      if (v.myAnswer) {
        stopTicker();
        app.innerHTML = '<section class="screen narrow">' +
          '<div class="q-head"><div class="row">' + qBadges(v.qIndex) + '</div><div class="q-progress">Fråga ' + (v.qIndex + 1) + " / " + TOTAL + "</div></div>" +
          timerHtml() +
          '<div class="glass locked"><div class="big">🔒</div><h2>Svaret är låst!</h2>' +
          '<div class="picked-pill" style="--c:' + cityVar(v.myAnswer) + '">' + SHAPES[v.myAnswer] + " " + esc(v.myAnswer) + "</div>" +
          '<p class="muted">Vänta på de andra…</p></div></section>';
      } else {
        app.innerHTML = '<section class="screen">' +
          '<div class="q-head"><div class="row">' + qBadges(v.qIndex) + '</div><div class="q-progress">Fråga ' + (v.qIndex + 1) + " / " + TOTAL + "</div></div>" +
          timerHtml() +
          '<div class="glass question-card"><h2 class="question-text" style="font-size:clamp(22px,5.4vw,36px)">' + esc(q.text) + "</h2></div>" +
          cityButtons({}) + "</section>";
        $$(".city-btn", app).forEach((b) => b.addEventListener("click", () => playerAnswer(b.dataset.city)));
      }
      startPlayerTicker();
      return;
    }
    stopTicker();
    if (v.phase === "reveal") {
      const r = v.myResult || {};
      const q = QUESTIONS[v.qIndex];
      const ok = !!r.correct;
      app.innerHTML = '<section class="screen narrow" style="max-width:720px;display:grid;gap:14px">' +
        '<div class="glass result-hero ' + (ok ? "ok" : "bad") + '"><div class="big">' + (ok ? "🎉" : r.choice ? "😅" : "⏰") + "</div>" +
          "<h2>" + (ok ? "Rätt!" : r.choice ? "Fel svar" : "Tiden gick ut") + "</h2>" +
          '<div class="points-pop">' + (r.points ? "+" + r.points + " p" : "+0 p") + "</div>" +
          (r.streak >= 2 ? '<div class="streak" style="font-size:18px">🔥 ' + r.streak + " rätt i rad!</div>" : "") +
          (v.myRank ? '<div class="rank-line">Du ligger ' + rankLabel(v.myRank) + "!</div>" : "") +
        "</div>" +
        '<div class="reveal-photo" style="min-height:220px;aspect-ratio:16/10"><img src="' + esc(v.photo.src) + '" alt="' + esc(v.photo.caption) + '" />' +
          '<div class="cap"><div class="muted" style="font-weight:800;letter-spacing:2px;text-transform:uppercase;font-size:12px">Rätt svar</div><div class="city">' + esc(v.answer) + '</div><div class="place">' + esc(v.photo.caption) + "</div></div></div>" +
        '<div class="glass explain">' + esc(v.explanation) + "</div>" +
        "</section>";
      return;
    }
    if (v.phase === "leaderboard") {
      const lb = v.leaderboard || [];
      app.innerHTML = '<section class="screen lb">' +
        '<div class="glass result-hero" style="padding:20px"><div class="rank-line" style="font-size:26px">' + (v.myRank ? "Du ligger " + rankLabel(v.myRank) + "!" : "") + "</div>" +
        (v.me ? '<div class="muted">' + fmt(v.me.score) + " poäng" + (v.me.streak >= 2 ? ' · 🔥 ' + v.me.streak : "") + "</div>" : "") + "</div>" +
        "<h2>Ställning efter fråga " + (v.qIndex + 1) + " / " + TOTAL + "</h2>" +
        '<div class="lb-list">' + lb.map((p, i) =>
          '<div class="lb-row' + (p.rank === 1 ? " leader" : "") + (p.id === player.playerId ? " me" : "") + '" style="animation-delay:' + (i * 0.06) + 's">' +
          '<div class="lb-rank">' + (p.rank === 1 ? "👑" : p.rank) + '</div><div class="lb-av">' + esc(p.avatar) + "</div>" +
          '<div class="lb-name">' + esc(p.name) + (p.id === player.playerId ? ' <span class="you">Du</span>' : "") + (p.streak >= 2 ? ' <span class="streak">🔥 ' + p.streak + "</span>" : "") + "</div>" +
          '<div class="lb-delta' + (p.delta ? "" : " zero") + '">' + (p.delta ? "+" + p.delta : "+0") + "</div>" +
          '<div class="lb-score">' + fmt(p.score) + "</div></div>").join("") + "</div>" +
        '<p class="center muted">Vänta på spelvärden…</p></section>';
      return;
    }
    if (v.phase === "intermission") { app.innerHTML = intermissionHtml(false); return; }
    if (v.phase === "podium") {
      const lb = v.leaderboard || [];
      app.innerHTML = podiumHtml({ ranked: lb, cityStats: v.cityStats, meId: player.playerId, player: true }) +
        (v.myRank ? '<p class="center rank-line" style="margin-top:14px">Du slutade ' + rankLabel(v.myRank) + "!</p>" : "");
      return;
    }
  }
  function playerAnswer(city) {
    const v = player.view;
    if (!v || v.phase !== "question" || v.myAnswer) return;
    if (performance.now() > player.offsetEnd) return;
    if (player.conn && player.conn.open) {
      player.conn.send({ type: "answer", playerId: player.playerId, qIndex: v.qIndex, choice: city });
      v.myAnswer = city;
      SFX.lock();
      renderPlayer();
    }
  }
  function startPlayerTicker() {
    stopTicker();
    let lastSec = null;
    const upd = () => {
      const left = Math.max(0, player.offsetEnd - performance.now());
      const frac = player.durationMs ? left / player.durationMs : 0;
      const bar = $("#timerBar"), num = $("#timerNum");
      if (bar) { $("i", bar).style.width = (frac * 100).toFixed(2) + "%"; bar.classList.toggle("low", frac < 0.25); }
      const sec = Math.ceil(left / 1000);
      if (num) { num.textContent = sec; num.classList.toggle("low", sec <= 5 && sec > 0); }
      if (sec !== lastSec && sec <= 5 && sec > 0) SFX.tick();
      lastSec = sec;
      if (left <= 0) {
        $$(".city-btn", app).forEach((b) => { b.disabled = true; });
      }
    };
    upd();
    ticker = setInterval(upd, 100);
  }

  /* =====================================================================
     SOLO
     ===================================================================== */
  const solo = { name: "", avatar: "🎅", timerSec: 20, qIndex: 0, score: 0, streak: 0, bestStreak: 0, correct: 0, answers: [], phase: "intro", qStart: 0, durationMs: 0, locked: null, stats: {} };

  function loadSoloBoard() {
    try { const b = JSON.parse(localStorage.getItem(SOLO_BOARD_KEY) || "[]"); return Array.isArray(b) ? b : []; } catch (e) { return []; }
  }
  function saveSoloBoard(b) { try { localStorage.setItem(SOLO_BOARD_KEY, JSON.stringify(b.slice(0, 30))); } catch (e) {} }

  function renderSoloIntro() {
    mode = "solo";
    stopTicker();
    setRoomPill(null);
    const board = loadSoloBoard();
    app.innerHTML = '<section class="screen narrow"><div class="glass panel" style="display:grid;gap:18px">' +
      '<div class="center"><div class="eyebrow">Sololäge</div><h2 style="font-size:36px">Vem spelar?</h2></div>' +
      '<div class="field"><label for="soloName">Ditt namn</label><input type="text" id="soloName" maxlength="18" placeholder="Skriv ditt namn" value="' + esc(solo.name) + '" /></div>' +
      '<div class="field"><label>Välj avatar</label><div class="avatars" id="soloAv">' + AVATARS.map((a) => '<button type="button" data-av="' + a + '" class="' + (a === solo.avatar ? "active" : "") + '">' + a + "</button>").join("") + "</div></div>" +
      '<div class="field"><label>Tid per fråga</label><div class="seg" id="soloTimer">' + [15, 20, 30].map((s) => '<button type="button" data-sec="' + s + '" class="' + (solo.timerSec === s ? "active" : "") + '">' + s + " s</button>").join("") + "</div></div>" +
      '<div class="status-banner hidden" id="soloErr">Skriv ditt namn först.</div>' +
      '<button class="btn btn-gold btn-lg btn-block" id="soloStart" type="button">Starta quizet 🎄</button>' +
      (board.length ? '<div class="board"><h3>Topplista på den här enheten</h3><ol>' + board.slice(0, 8).map((r) => "<li><b>" + esc(r.name) + "</b> · " + fmt(r.points) + " p · " + r.correct + "/20 rätt</li>").join("") + "</ol></div>" : "") +
      '<button class="btn btn-ghost" id="soloBack" type="button">← Tillbaka</button>' +
      "</div></section>";
    $$("#soloAv button").forEach((b) => b.addEventListener("click", () => { solo.avatar = b.dataset.av; $$("#soloAv button").forEach((x) => x.classList.toggle("active", x === b)); SFX.click(); }));
    $$("#soloTimer button").forEach((b) => b.addEventListener("click", () => { solo.timerSec = Number(b.dataset.sec); $$("#soloTimer button").forEach((x) => x.classList.toggle("active", x === b)); }));
    $("#soloBack").addEventListener("click", () => renderStart());
    const start = () => {
      const n = $("#soloName").value.trim().slice(0, 18);
      if (!n) { $("#soloErr").classList.remove("hidden"); return; }
      ac();
      Object.assign(solo, { name: n, qIndex: 0, score: 0, streak: 0, bestStreak: 0, correct: 0, answers: [], stats: {} });
      CITIES.forEach((c) => { solo.stats[c] = { right: 0, total: 0 }; });
      soloStartQuestion(0);
    };
    $("#soloStart").addEventListener("click", start);
    $("#soloName").addEventListener("keydown", (e) => { if (e.key === "Enter") start(); });
    updateAmbience();
  }

  function soloStartQuestion(i) {
    solo.qIndex = i;
    solo.phase = "question";
    solo.locked = null;
    solo.durationMs = solo.timerSec * 1000;
    solo.qStart = performance.now();
    renderSolo();
  }
  function soloAnswer(city) {
    if (solo.phase !== "question" || solo.locked !== null) return;
    const elapsed = performance.now() - solo.qStart;
    soloFinish(city, Math.min(elapsed, solo.durationMs));
  }
  function soloFinish(city, elapsed) {
    const q = QUESTIONS[solo.qIndex];
    const correct = city === q.answer;
    const pts = city ? scoreFor(solo.qIndex, correct, elapsed, solo.durationMs) : 0;
    solo.locked = city || "";
    solo.score += pts;
    solo.streak = correct ? solo.streak + 1 : 0;
    solo.bestStreak = Math.max(solo.bestStreak, solo.streak);
    if (correct) solo.correct++;
    solo.stats[q.answer].total++;
    if (correct) solo.stats[q.answer].right++;
    solo.last = { choice: city, correct, points: pts };
    solo.answers.push({ q: solo.qIndex, choice: city, correct, points: pts });
    solo.phase = "reveal";
    stopTicker();
    if (correct) SFX.correct(); else SFX.wrong();
    renderSolo();
  }
  function soloNext() {
    if (solo.qIndex === 9) { solo.phase = "intermission"; SFX.escalate(); renderSolo(); }
    else if (solo.qIndex >= TOTAL - 1) soloResults();
    else soloStartQuestion(solo.qIndex + 1);
  }
  function soloResults() {
    solo.phase = "results";
    const board = loadSoloBoard();
    board.push({ name: solo.name, avatar: solo.avatar, points: solo.score, correct: solo.correct, at: Date.now() });
    board.sort((a, b) => b.points - a.points);
    saveSoloBoard(board);
    renderSolo();
    confetti(8000); SFX.fanfare();
  }
  function soloTitle() {
    if (solo.correct === 20) return "Mästare av de fyra städerna";
    if (solo.correct >= 16) return "Stadsexpert";
    if (solo.correct >= 11) return "Familjens kartläsare";
    if (solo.correct >= 6) return "Stadsvandrare";
    return "Nyfiken julgäst";
  }

  function renderSolo() {
    if (mode !== "solo") return;
    updateAmbience();
    const q = QUESTIONS[solo.qIndex];
    if (solo.phase === "question") {
      app.innerHTML = '<section class="screen">' +
        '<div class="q-head"><div class="row">' + qBadges(solo.qIndex) + '<span class="badge">' + esc(solo.avatar) + " " + esc(solo.name) + " · " + fmt(solo.score) + " p" + (solo.streak >= 2 ? " · 🔥 " + solo.streak : "") + '</span></div><div class="q-progress">Fråga ' + (solo.qIndex + 1) + " / " + TOTAL + "</div></div>" +
        timerHtml() +
        '<div class="glass question-card"><h2 class="question-text">' + esc(q.text) + "</h2></div>" +
        cityButtons({}) + "</section>";
      $$(".city-btn", app).forEach((b) => b.addEventListener("click", () => soloAnswer(b.dataset.city)));
      startSoloTicker();
      return;
    }
    stopTicker();
    if (solo.phase === "reveal") {
      const ph = photoFor(solo.qIndex);
      const r = solo.last;
      const ok = r.correct;
      app.innerHTML = '<section class="screen">' +
        '<div class="q-head"><div class="row">' + qBadges(solo.qIndex) + '</div><div class="q-progress">Fråga ' + (solo.qIndex + 1) + " / " + TOTAL + "</div></div>" +
        '<div class="reveal">' +
          '<div class="reveal-photo"><img src="' + esc(ph.photo.src) + '" alt="' + esc(ph.photo.caption) + '" />' +
            '<div class="cap"><div class="muted" style="font-weight:800;letter-spacing:2px;text-transform:uppercase;font-size:13px">Rätt svar</div><div class="city">' + esc(q.answer) + '</div><div class="place">' + esc(ph.photo.caption) + "</div></div></div>" +
          '<div class="reveal-side">' +
            '<div class="glass result-hero ' + (ok ? "ok" : "bad") + '" style="padding:22px"><div class="big" style="font-size:56px">' + (ok ? "🎉" : r.choice ? "😅" : "⏰") + "</div><h2>" + (ok ? "Rätt!" : r.choice ? "Fel svar" : "Tiden gick ut") + "</h2>" +
              '<div class="points-pop">' + (r.points ? "+" + r.points + " p" : "+0 p") + "</div>" +
              (solo.streak >= 2 ? '<div class="streak" style="font-size:18px">🔥 ' + solo.streak + " rätt i rad!</div>" : "") +
              '<div class="muted">Totalt: ' + fmt(solo.score) + " p</div></div>" +
            '<div class="glass explain"><div class="muted" style="font-weight:700;margin-bottom:6px">' + esc(q.text) + "</div>" + esc(q.explanation) + "</div>" +
            cityButtons({ disabled: true, reveal: true, answer: q.answer, picked: r.choice }) +
            '<button class="btn btn-gold btn-lg btn-block" id="soloNext" type="button">' + (solo.qIndex >= TOTAL - 1 ? "Visa resultat 🏆" : solo.qIndex === 9 ? "Till Del 2 🔥" : "Nästa fråga →") + "</button>" +
          "</div></div></section>";
      $("#soloNext").addEventListener("click", () => { SFX.click(); soloNext(); });
      return;
    }
    if (solo.phase === "intermission") {
      app.innerHTML = '<section class="screen inter"><div class="glass inter-card">' +
        '<div class="flame">🔥</div><h2>Del 2: Nu skruvar vi upp svårighetsgraden!</h2><div class="mult">1,5× poäng</div>' +
        '<p class="muted" style="font-size:18px;margin-top:18px">Du har ' + fmt(solo.score) + " poäng och " + solo.correct + " rätt hittills.</p>" +
        '<div class="lb-actions"><button class="btn btn-gold btn-lg" id="soloDel2" type="button">Kör fråga 11 →</button></div></div></section>';
      $("#soloDel2").addEventListener("click", () => soloStartQuestion(10));
      return;
    }
    if (solo.phase === "results") {
      const board = loadSoloBoard();
      const resultText = "Packarps Julquiz 🎄\n" + solo.name + ": " + fmt(solo.score) + " poäng, " + solo.correct + "/20 rätt – " + soloTitle();
      app.innerHTML = '<section class="screen narrow" style="max-width:720px;display:grid;gap:16px">' +
        '<div class="glass result-hero"><div class="big">' + esc(solo.avatar) + "</div><div class=\"eyebrow\">Resultat</div><h2>" + esc(solo.name) + "</h2>" +
          '<div class="points-pop">' + fmt(solo.score) + " poäng</div><div class=\"rank-line\">" + solo.correct + " av 20 rätt · " + esc(soloTitle()) + "</div>" +
          (solo.bestStreak >= 3 ? '<div class="streak">🔥 Längsta svit: ' + solo.bestStreak + "</div>" : "") + "</div>" +
        '<div class="glass stats" style="margin:0"><h3>Rätt per stad</h3><div class="stat-grid">' + CITIES.map((c) => { const s = solo.stats[c]; return '<div class="stat" style="--c:' + cityVar(c) + '"><div class="c">' + esc(c) + '</div><div class="v">' + s.right + "/" + s.total + "</div></div>"; }).join("") + "</div></div>" +
        '<div class="glass panel board"><h3>Topplista på den här enheten</h3><ol>' + board.slice(0, 10).map((r) => "<li><b>" + esc(r.name) + "</b> · " + fmt(r.points) + " p · " + r.correct + "/20 rätt</li>").join("") + "</ol></div>" +
        '<div class="lb-actions"><button class="btn btn-gold" id="copyRes" type="button">Kopiera resultat</button><button class="btn btn-primary" id="soloAgain" type="button">Spela igen</button><button class="btn btn-ghost" id="soloHome" type="button">Till startsidan</button></div>' +
        "</section>";
      $("#copyRes").addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(resultText); toast("Resultatet är kopierat!"); }
        catch (e) { prompt("Kopiera resultatet:", resultText); }
      });
      $("#soloAgain").addEventListener("click", () => renderSoloIntro());
      $("#soloHome").addEventListener("click", () => renderStart());
    }
  }
  function startSoloTicker() {
    stopTicker();
    let lastSec = null;
    const upd = () => {
      if (solo.phase !== "question") return stopTicker();
      const left = Math.max(0, solo.durationMs - (performance.now() - solo.qStart));
      const frac = left / solo.durationMs;
      const bar = $("#timerBar"), num = $("#timerNum");
      if (bar) { $("i", bar).style.width = (frac * 100).toFixed(2) + "%"; bar.classList.toggle("low", frac < 0.25); }
      const sec = Math.ceil(left / 1000);
      if (num) { num.textContent = sec; num.classList.toggle("low", sec <= 5 && sec > 0); }
      if (sec !== lastSec && sec <= 5 && sec > 0) SFX.tick();
      lastSec = sec;
      if (left <= 0) soloFinish(null, solo.durationMs);
    };
    upd();
    ticker = setInterval(upd, 100);
  }

  /* ---------------- Boot ---------------- */
  function boot() {
    const params = new URLSearchParams(location.search);
    const room = cleanCode(params.get("room"));
    const savedPlayer = ssGet(PLAYER_KEY);
    if (room.length === 4) {
      renderJoin(room);
      if (savedPlayer && savedPlayer.room === room && savedPlayer.name && savedPlayer.playerId) {
        player.playerId = savedPlayer.playerId;
        player.name = savedPlayer.name;
        player.avatar = AVATARS.includes(savedPlayer.avatar) ? savedPlayer.avatar : "🎅";
        player.code = room;
        playerConnect();
      }
      return;
    }
    renderStart();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  // För felsökning/test
  window.__packarp = { host, player, solo, QUESTIONS, Music };
})();
