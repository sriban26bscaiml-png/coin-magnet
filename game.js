(() => {
  'use strict';

  // ---------- DOM References ----------
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const scoreVal = document.getElementById('scoreVal');
  const coinsHudVal = document.getElementById('coinsHudVal');
  const bestVal = document.getElementById('bestVal');
  const comboVal = document.getElementById('comboVal');
  const comboBar = document.getElementById('comboBar');
  const waveVal = document.getElementById('waveVal');
  const timerCard = document.getElementById('timerCard');
  const timerVal = document.getElementById('timerVal');
  const goalCard = document.getElementById('goalCard');
  const goalVal = document.getElementById('goalVal');
  const livesVal = document.getElementById('livesVal');
  const surgeBar = document.getElementById('surgeBar');
  const powerupBar = document.getElementById('powerupBar');

  const startOverlay = document.getElementById('startOverlay');
  const levelCompleteOverlay = document.getElementById('levelCompleteOverlay');
  const victoryOverlay = document.getElementById('victoryOverlay');
  const vicScore = document.getElementById('vicScore');
  const vicBest = document.getElementById('vicBest');
  const vicCoins = document.getElementById('vicCoins');
  const vicBonus = document.getElementById('vicBonus');
  const victoryNewBest = document.getElementById('victoryNewBest');
  const vicReplayBtn = document.getElementById('vicReplayBtn');
  const vicContinueBtn = document.getElementById('vicContinueBtn');
  const continueBtn = document.getElementById('continueBtn');
  const lvlScoreVal = document.getElementById('lvlScoreVal');
  const lvlCoinsVal = document.getElementById('lvlCoinsVal');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');

  const startBtn = document.getElementById('startBtn');
  const startBestVal = document.getElementById('startBestVal');
  const startMuteBtn = document.getElementById('startMuteBtn');
  const startMuteIcon = document.getElementById('startMuteIcon');
  const startMuteLabel = document.getElementById('startMuteLabel');
  const volumeSlider = document.getElementById('volumeSlider');
  const resumeBtn = document.getElementById('resumeBtn');
  const restartPauseBtn = document.getElementById('restartPauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const muteBtn = document.getElementById('muteBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const hudRestartBtn = document.getElementById('hudRestartBtn');

  const finalScore = document.getElementById('finalScore');
  const finalBest = document.getElementById('finalBest');
  const finalCoins = document.getElementById('finalCoins');
  const finalCombo = document.getElementById('finalCombo');
  const newBestBanner = document.getElementById('newBestBanner');
  const joystickBase = document.getElementById('joystickBase');
  const joystickKnob = document.getElementById('joystickKnob');
  const touchSurgeBtn = document.getElementById('touchSurgeBtn');

  // ---------- Sound Engine (Web Audio API) ----------
  const STORAGE_KEY = 'coin_magnet_best_v1';
  let muted = false;
  let masterVolume = 0.8;
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freq, duration, type = 'sine', volume = 0.09, slideTo = null) {
    if (muted || masterVolume <= 0 || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume * masterVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function sfxCoin(comboLevel) {
    const base = 520 + Math.min(comboLevel, 10) * 55;
    playTone(base, 0.11, 'triangle', 0.08, base * 1.45);
  }

  function sfxGem() {
    playTone(680, 0.14, 'sine', 0.09, 1280);
    setTimeout(() => playTone(980, 0.16, 'triangle', 0.07, 1520), 60);
  }

  function sfxPowerup() {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.12, 'triangle', 0.08), i * 55);
    });
  }

  function sfxSurge() {
    playTone(180, 0.28, 'sawtooth', 0.08, 620);
    playTone(320, 0.22, 'sine', 0.07, 880);
  }

  function sfxHit() {
    playTone(150, 0.28, 'sawtooth', 0.12, 42);
    playTone(90, 0.32, 'square', 0.07, 30);
  }

  function sfxShieldBreak() {
    playTone(520, 0.2, 'triangle', 0.09, 210);
  }

  // ---------- Canvas Sizing ----------
  let width = 800;
  let height = 500;
  let dpr = 1;

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(300, Math.floor(rect.width));
    height = Math.max(240, Math.floor(rect.height));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep player inside resized bounds
    if (player) {
      player.x = Math.min(Math.max(player.x, player.r + 6), width - player.r - 6);
      player.y = Math.min(Math.max(player.y, player.r + 6), height - player.r - 6);
    }
  }
  window.addEventListener('resize', resizeCanvas);

  // ---------- Game State ----------
  let state = 'start'; // 'start' | 'playing' | 'paused' | 'gameover'
  let score = 0;
  let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let coinsCollected = 0;
  let combo = 1;
  let maxCombo = 1;
  let comboTimer = 0;
  const COMBO_DURATION = 2.6;
  let wave = 1;
  let waveTimer = 0;
  let level2TimeLeft = 45;
  let level2CoinsCollected = 0;
  const LEVEL2_TIME = 45;
  const LEVEL2_GOAL = 20;
  let lives = 3;
  let shakeTime = 0;
  let shakeMag = 0;
  let flashTime = 0;
  let gameTime = 0;

  let surgeCooldown = 0;
  const SURGE_MAX_COOLDOWN = 4.2;
  let surgeActiveTime = 0;
  const SURGE_DURATION = 0.7;

  let superMagnetTime = 0;
  let shieldTime = 0;
  let slowMoTime = 0;

  let player = {
    x: 400,
    y: 250,
    vx: 0,
    vy: 0,
    r: 18,
    speed: 370,
    invuln: 0,
    angle: 0
  };

  let coins = [];
  let bombs = [];
  let powerups = [];
  let barriers = [];
  let particles = [];
  let popups = [];
  let rings = [];

  let coinSpawnTimer = 0;
  let bombSpawnTimer = 0;
  let powerupSpawnTimer = 0;

  // Input state
  const keys = new Set();
  let pointerActive = false;
  let pointerX = 400;
  let pointerY = 250;
  let joyActive = false;
  let joyX = 0;
  let joyY = 0;
  let joyTouchId = null;

  function initGame() {
    score = 0;
    coinsCollected = 0;
    combo = 1;
    maxCombo = 1;
    comboTimer = 0;
    wave = 1;
    waveTimer = 0;
    level2TimeLeft = LEVEL2_TIME;
    level2CoinsCollected = 0;
    lives = 3;
    shakeTime = 0;
    shakeMag = 0;
    flashTime = 0;
    gameTime = 0;
    surgeCooldown = 0;
    surgeActiveTime = 0;
    superMagnetTime = 0;
    shieldTime = 0;
    slowMoTime = 0;

    player = {
      x: width / 2,
      y: height / 2,
      vx: 0,
      vy: 0,
      r: 18,
      speed: 380,
      invuln: 1.0,
      angle: 0
    };

    coins = [];
    bombs = [];
    powerups = [];
    barriers = [];
    particles = [];
    popups = [];
    rings = [];

    coinSpawnTimer = 0;
    bombSpawnTimer = 7.5; // Generous breathing room on Level 1
    powerupSpawnTimer = 6.5;

    // Seed an abundant, welcoming Level 1 layout of golden coins
    const patterns = [
      // Four quadrant golden coin clusters
      [width * 0.16, height * 0.24], [width * 0.21, height * 0.19], [width * 0.26, height * 0.24], [width * 0.21, height * 0.29],
      [width * 0.74, height * 0.24], [width * 0.79, height * 0.19], [width * 0.84, height * 0.24], [width * 0.79, height * 0.29],
      [width * 0.16, height * 0.76], [width * 0.21, height * 0.71], [width * 0.26, height * 0.76], [width * 0.21, height * 0.81],
      [width * 0.74, height * 0.76], [width * 0.79, height * 0.71], [width * 0.84, height * 0.76], [width * 0.79, height * 0.81]
    ];
    for (const [cx, cy] of patterns) {
      coins.push({
        x: Math.min(Math.max(cx, ARENA_PAD + 24), width - ARENA_PAD - 24),
        y: Math.min(Math.max(cy, ARENA_PAD + 24), height - ARENA_PAD - 24),
        vx: 0,
        vy: 0,
        r: 11,
        type: 'gold',
        value: 10,
        color: '#fbbf24',
        phase: Math.random() * Math.PI * 2,
        pulled: false
      });
    }
    // Wide outer ring of 10 golden coins around the center
    const ringR = Math.min(width, height) * 0.28;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      coins.push({
        x: width / 2 + Math.cos(a) * ringR,
        y: height / 2 + Math.sin(a) * ringR,
        vx: 0,
        vy: 0,
        r: 11,
        type: 'gold',
        value: 10,
        color: '#fbbf24',
        phase: i * 0.6,
        pulled: false
      });
    }
    // Friendly Level 1 start: only 1 slow electrical hazard
    spawnBomb();
    spawnPopup(width / 2, height * 0.22, 'LEVEL 1 — EASY START!', '#22d3ee', 24);

    updateHUD();
  }

  // ---------- Helpers ----------
  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function addShake(mag, time = 0.22) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, time);
  }

  function spawnParticles(x, y, color, count = 10, speed = 150) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = rand(speed * 0.35, speed);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: rand(2.2, 4.8),
        color,
        life: rand(0.28, 0.55),
        maxLife: 0.55
      });
    }
  }

  function spawnPopup(x, y, text, color = '#fbbf24', size = 15) {
    popups.push({
      x,
      y,
      text,
      color,
      size,
      vy: -55,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function spawnCoin(forceGem = false) {
    const margin = 36;
    let x, y;
    for (let tries = 0; tries < 10; tries++) {
      x = rand(margin, width - margin);
      y = rand(margin, height - margin);
      if (dist(x, y, player.x, player.y) > 90) break;
    }
    const roll = Math.random();
    let type = 'gold';
    let value = 10;
    let r = 10;
    let color = '#fbbf24';

    if (forceGem || roll < 0.08) {
      type = 'gem';
      value = 50;
      r = 12;
      color = '#f472b6';
    } else if (roll < 0.28) {
      type = 'diamond';
      value = 25;
      r = 11;
      color = '#38bdf8';
    }

    coins.push({
      x,
      y,
      vx: rand(-18, 18),
      vy: rand(-18, 18),
      r,
      type,
      value,
      color,
      phase: Math.random() * Math.PI * 2,
      pulled: false
    });
  }

  function spawnBomb() {
    const margin = 42;
    let x, y;
    for (let tries = 0; tries < 14; tries++) {
      x = rand(margin, width - margin);
      y = rand(margin, height - margin);
      if (dist(x, y, player.x, player.y) > 150) break;
    }
    const baseSpeed = wave === 1 ? 42 : 62 + wave * 12;
    const ang = Math.random() * Math.PI * 2;
    bombs.push({
      x,
      y,
      vx: Math.cos(ang) * baseSpeed,
      vy: Math.sin(ang) * baseSpeed,
      r: 15,
      warn: wave === 1 ? 1.4 : 1.0, // Extra warning time on Level 1
      spin: 0
    });
  }

  function spawnPowerup() {
    const margin = 48;
    const types = ['magnet', 'shield', 'slow'];
    const type = types[Math.floor(Math.random() * types.length)];
    let x, y;
    for (let tries = 0; tries < 10; tries++) {
      x = rand(margin, width - margin);
      y = rand(margin, height - margin);
      if (dist(x, y, player.x, player.y) > 110) break;
    }
    powerups.push({
      x,
      y,
      r: 14,
      type,
      life: 11,
      phase: 0
    });
  }

  function triggerSurge() {
    if (state !== 'playing' || surgeCooldown > 0) return;
    ensureAudio();
    surgeCooldown = SURGE_MAX_COOLDOWN;
    surgeActiveTime = SURGE_DURATION;
    rings.push({ x: player.x, y: player.y, r: player.r, maxR: 320, color: '#22d3ee', life: 0.55 });
    rings.push({ x: player.x, y: player.y, r: player.r, maxR: 220, color: '#fbbf24', life: 0.42 });
    addShake(6, 0.16);
    sfxSurge();
    spawnPopup(player.x, player.y - 28, 'SURGE!', '#22d3ee', 16);

    // Repel nearby bombs away slightly
    for (const b of bombs) {
      const d = dist(player.x, player.y, b.x, b.y);
      if (d < 260 && d > 1) {
        const push = (1 - d / 260) * 260;
        b.vx += ((b.x - player.x) / d) * push;
        b.vy += ((b.y - player.y) / d) * push;
      }
    }
  }

  function currentMagnetRadius() {
    let base = 135 + Math.min(wave * 4, 40);
    if (superMagnetTime > 0) base += 125;
    if (surgeActiveTime > 0) base += 190;
    return base;
  }

  function currentMagnetForce() {
    let f = 560;
    if (superMagnetTime > 0) f += 420;
    if (surgeActiveTime > 0) f += 920;
    return f;
  }

  // ---------- HUD & State Transitions ----------
  function updateHUD() {
    scoreVal.textContent = score.toLocaleString();
    if (coinsHudVal) coinsHudVal.textContent = coinsCollected.toLocaleString();
    bestVal.textContent = bestScore.toLocaleString();
    comboVal.textContent = `x${combo}`;
    comboBar.style.width = `${Math.max(0, (comboTimer / COMBO_DURATION) * 100)}%`;
    waveVal.textContent = wave;
    if (timerCard && goalCard) {
      const showL2 = wave === 2;
      goalCard.classList.toggle('hidden', !(showL2 && state === 'playing'));
      if (showL2) {
        const secs = Math.max(0, Math.ceil(level2TimeLeft));
        timerVal.textContent = `${secs}s`;
        timerVal.classList.toggle('timer-danger', secs <= 10 && state === 'playing');
        goalVal.textContent = `${level2CoinsCollected}/${LEVEL2_GOAL}`;
      } else {
        timerVal.textContent = '∞';
        timerVal.classList.remove('timer-danger');
      }
    }
    livesVal.textContent = lives > 0 ? '♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)) : '♡♡♡';

    const surgeReady = 1 - surgeCooldown / SURGE_MAX_COOLDOWN;
    surgeBar.style.width = `${Math.max(0, Math.min(1, surgeReady)) * 100}%`;

    // Active powerup pills
    const pills = [];
    if (superMagnetTime > 0) {
      pills.push(`<div class="powerup-pill magnet">🧲 ${superMagnetTime.toFixed(1)}s</div>`);
    }
    if (shieldTime > 0) {
      pills.push(`<div class="powerup-pill shield">🛡 ${shieldTime.toFixed(1)}s</div>`);
    }
    if (slowMoTime > 0) {
      pills.push(`<div class="powerup-pill slow">⏱ ${slowMoTime.toFixed(1)}s</div>`);
    }
    powerupBar.innerHTML = pills.join('');
  }

  function startGame() {
    ensureAudio();
    initGame();
    state = 'playing';
    pauseBtn.textContent = '⏸';
    startOverlay.classList.add('hidden');
    levelCompleteOverlay.classList.add('hidden');
    if (victoryOverlay) victoryOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
  }

  function showVictory(timeBonus) {
    state = 'victory';
    score += timeBonus;
    let isNewBest = false;
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
      isNewBest = true;
    }
    vicScore.textContent = score.toLocaleString();
    vicBest.textContent = bestScore.toLocaleString();
    vicCoins.textContent = coinsCollected.toLocaleString();
    vicBonus.textContent = `+${timeBonus}`;
    victoryNewBest.classList.toggle('hidden', !isNewBest);
    sfxPowerup();
    if (victoryOverlay) victoryOverlay.classList.remove('hidden');
    updateHUD();
  }

  function continueEndless() {
    ensureAudio();
    if (victoryOverlay) victoryOverlay.classList.add('hidden');
    state = 'playing';
    wave = 3;
    waveTimer = 0;
    player.invuln = 1.4;
    spawnPopup(width / 2, height * 0.26, 'ENDLESS MODE — WAVE 3!', '#34d399', 26);
    rings.push({ x: player.x, y: player.y, r: 20, maxR: 320, color: '#34d399', life: 0.7 });
    updateHUD();
  }

  function showLevel1Complete() {
    state = 'levelcomplete';
    lvlScoreVal.textContent = score.toLocaleString();
    lvlCoinsVal.textContent = coinsCollected.toLocaleString();
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    }
    sfxPowerup();
    levelCompleteOverlay.classList.remove('hidden');
    updateHUD();
  }

  function continueFromLevel1() {
    ensureAudio();
    levelCompleteOverlay.classList.add('hidden');
    state = 'playing';
    wave = 2;
    waveTimer = 0;
    level2TimeLeft = LEVEL2_TIME;
    level2CoinsCollected = 0;
    player.invuln = 1.6;
    bombSpawnTimer = 3.8;
    coinSpawnTimer = 0.2;

    // Seed an exciting Level 2 wave with extra golden coins
    const outerR = Math.min(width, height) * 0.34;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      coins.push({
        x: Math.min(Math.max(width / 2 + Math.cos(a) * outerR, ARENA_PAD + 24), width - ARENA_PAD - 24),
        y: Math.min(Math.max(height / 2 + Math.sin(a) * outerR, ARENA_PAD + 24), height - ARENA_PAD - 24),
        vx: 0,
        vy: 0,
        r: 11,
        type: 'gold',
        value: 10,
        color: '#fbbf24',
        phase: i * 0.5,
        pulled: false
      });
    }
    spawnCoin(true);

    // Increase electrical hazards for Level 2 (with fair spawn warnings)
    while (bombs.length < 4) {
      spawnBomb();
    }

    // Spawn moving walls & sliding barriers for Level 2 shifting geometry
    initLevel2Barriers();

    spawnPopup(width / 2, height * 0.24, 'LEVEL 2 — HIGH VOLTAGE!', '#f472b6', 26);
    rings.push({ x: player.x, y: player.y, r: 20, maxR: 280, color: '#f472b6', life: 0.65 });
    updateHUD();
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      pauseBtn.textContent = '▶';
      pauseOverlay.classList.remove('hidden');
    } else if (state === 'paused') {
      state = 'playing';
      pauseBtn.textContent = '⏸';
      pauseOverlay.classList.add('hidden');
    }
  }

  function endGame() {
    state = 'gameover';
    let isNewBest = false;
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(STORAGE_KEY, String(bestScore));
      isNewBest = true;
    }
    finalScore.textContent = score.toLocaleString();
    finalBest.textContent = bestScore.toLocaleString();
    finalCoins.textContent = coinsCollected.toLocaleString();
    finalCombo.textContent = `x${maxCombo}`;
    newBestBanner.classList.toggle('hidden', !isNewBest);
    gameOverOverlay.classList.remove('hidden');
    updateHUD();
  }

  // ---------- Input Handlers ----------
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.code === 'Space') {
      if (state === 'start' || state === 'gameover' || state === 'victory') {
        startGame();
      } else if (state === 'levelcomplete') {
        continueFromLevel1();
      } else if (state === 'playing') {
        triggerSurge();
      }
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      togglePause();
    } else if (e.code === 'KeyM') {
      toggleMute();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  function updatePointerPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerX = clientX - rect.left;
    pointerY = clientY - rect.top;
  }

  canvas.addEventListener('pointermove', (e) => {
    updatePointerPos(e.clientX, e.clientY);
    if (state === 'playing') pointerActive = true;
  });

  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    updatePointerPos(e.clientX, e.clientY);
    pointerActive = true;
    if (state === 'playing') triggerSurge();
  });

  canvas.addEventListener('pointerleave', () => {
    pointerActive = false;
  });

  // Mobile Virtual Joystick & Surge Button
  function updateJoystick(clientX, clientY) {
    const rect = joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    joyX = dx / maxR;
    joyY = dy / maxR;
    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function resetJoystick() {
    joyActive = false;
    joyTouchId = null;
    joyX = 0;
    joyY = 0;
    if (joystickKnob) joystickKnob.style.transform = 'translate(0px, 0px)';
  }

  if (joystickBase) {
    joystickBase.addEventListener('touchstart', (e) => {
      e.preventDefault();
      ensureAudio();
      const t = e.changedTouches[0];
      joyActive = true;
      joyTouchId = t.identifier;
      pointerActive = false;
      updateJoystick(t.clientX, t.clientY);
    }, { passive: false });

    joystickBase.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          updateJoystick(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    joystickBase.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          resetJoystick();
          break;
        }
      }
    });
    joystickBase.addEventListener('touchcancel', resetJoystick);
  }

  if (touchSurgeBtn) {
    touchSurgeBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      ensureAudio();
      triggerSurge();
    }, { passive: false });
    touchSurgeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      ensureAudio();
      triggerSurge();
    });
  }

  function syncSoundUI() {
    const isMuted = muted || masterVolume <= 0;
    muteBtn.textContent = isMuted ? '🔇' : '🔊';
    if (startMuteBtn) {
      startMuteBtn.classList.toggle('muted', isMuted);
      startMuteIcon.textContent = isMuted ? '🔇' : '🔊';
      startMuteLabel.textContent = isMuted ? 'SFX OFF' : 'SFX ON';
    }
  }

  function toggleMute() {
    ensureAudio();
    muted = !muted;
    syncSoundUI();
    if (!muted) sfxCoin(2);
  }

  if (startMuteBtn) {
    startMuteBtn.addEventListener('click', toggleMute);
  }

  if (volumeSlider) {
    volumeSlider.addEventListener('input', () => {
      ensureAudio();
      masterVolume = Number(volumeSlider.value) / 100;
      if (masterVolume > 0 && muted) muted = false;
      syncSoundUI();
    });
    volumeSlider.addEventListener('change', () => {
      if (!muted && masterVolume > 0) sfxCoin(3);
    });
  }

  startBtn.addEventListener('click', startGame);
  if (continueBtn) continueBtn.addEventListener('click', continueFromLevel1);
  if (vicReplayBtn) vicReplayBtn.addEventListener('click', startGame);
  if (vicContinueBtn) vicContinueBtn.addEventListener('click', continueEndless);
  resumeBtn.addEventListener('click', togglePause);
  restartPauseBtn.addEventListener('click', startGame);
  restartBtn.addEventListener('click', startGame);
  muteBtn.addEventListener('click', toggleMute);
  pauseBtn.addEventListener('click', togglePause);
  if (hudRestartBtn) hudRestartBtn.addEventListener('click', startGame);

  // ---------- Update Loop ----------
  function update(dt) {
    gameTime += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (flashTime > 0) flashTime = Math.max(0, flashTime - dt);

    if (state !== 'playing') return;

    // Timers
    if (player.invuln > 0) player.invuln -= dt;
    if (surgeCooldown > 0) surgeCooldown = Math.max(0, surgeCooldown - dt);
    if (surgeActiveTime > 0) surgeActiveTime = Math.max(0, surgeActiveTime - dt);
    if (superMagnetTime > 0) superMagnetTime = Math.max(0, superMagnetTime - dt);
    if (shieldTime > 0) shieldTime = Math.max(0, shieldTime - dt);
    if (slowMoTime > 0) slowMoTime = Math.max(0, slowMoTime - dt);

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        comboTimer = 0;
        combo = 1;
      }
    }

    // Wave / Level progression
    if (wave === 2) {
      level2TimeLeft -= dt;
      if (level2TimeLeft <= 0) {
        level2TimeLeft = 0;
        spawnPopup(width / 2, height * 0.35, "TIME'S UP!", '#f43f5e', 30);
        endGame();
        return;
      }
    } else {
      waveTimer += dt;
      if (waveTimer >= 16) {
        if (wave === 1) {
          waveTimer = 0;
          showLevel1Complete();
          return;
        }
        waveTimer = 0;
        wave++;
        spawnPopup(width / 2, height * 0.28, `WAVE ${wave}!`, '#22d3ee', 28);
        rings.push({ x: player.x, y: player.y, r: 20, maxR: 260, color: '#22d3ee', life: 0.6 });
        spawnCoin(true);
        if (bombs.length < 2 + Math.min(wave, 8)) spawnBomb();
      }
    }

    // Player Movement (Keyboard overrides pointer when pressed) with smooth easing
    let targetVx = 0;
    let targetVy = 0;
    let ix = 0;
    let iy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;

    if (ix !== 0 || iy !== 0) {
      pointerActive = false;
      const len = Math.hypot(ix, iy);
      targetVx = (ix / len) * player.speed;
      targetVy = (iy / len) * player.speed;
    } else if (joyActive && (Math.abs(joyX) > 0.08 || Math.abs(joyY) > 0.08)) {
      pointerActive = false;
      targetVx = joyX * player.speed;
      targetVy = joyY * player.speed;
    } else if (pointerActive) {
      const dx = pointerX - player.x;
      const dy = pointerY - player.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const pull = Math.min(1, d / 75);
        targetVx = (dx / d) * player.speed * 1.15 * pull;
        targetVy = (dy / d) * player.speed * 1.15 * pull;
      }
    }

    const smooth = 1 - Math.exp(-12 * dt);
    player.vx += (targetVx - player.vx) * smooth;
    player.vy += (targetVy - player.vy) * smooth;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Smoothly rotate horseshoe magnet toward movement direction
    const spd = Math.hypot(player.vx, player.vy);
    if (spd > 18) {
      const targetAngle = Math.atan2(player.vy, player.vx);
      let diff = targetAngle - player.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.angle += diff * (1 - Math.exp(-14 * dt));
    }

    // Update moving walls & sliding barriers (Level 2+)
    if (barriers.length > 0) {
      updateBarriers();
      for (const bar of barriers) {
        resolveCircleBarrier(player, bar, false);
      }
    }

    // Clamp player to arena
    player.x = Math.min(Math.max(player.x, player.r + ARENA_PAD + 4), width - player.r - ARENA_PAD - 4);
    player.y = Math.min(Math.max(player.y, player.r + ARENA_PAD + 4), height - player.r - ARENA_PAD - 4);

    // Spawners (Level 1 easy, Level 2 more coins & higher electrical hazard pressure)
    coinSpawnTimer -= dt;
    const maxCoins = wave === 1 ? 30 : wave === 2 ? 36 : Math.min(36, 20 + wave * 2);
    if (coinSpawnTimer <= 0 && coins.length < maxCoins) {
      spawnCoin();
      coinSpawnTimer = wave === 1 ? 0.35 : wave === 2 ? 0.28 : Math.max(0.25, 0.72 - wave * 0.03);
    }

    bombSpawnTimer -= dt;
    const maxBombs = wave === 1 ? 2 : wave === 2 ? 5 : Math.min(11, 3 + Math.floor(wave * 0.9));
    if (bombSpawnTimer <= 0 && bombs.length < maxBombs) {
      spawnBomb();
      bombSpawnTimer = wave === 1 ? 9.5 : wave === 2 ? 3.8 : Math.max(2.4, 5.8 - wave * 0.25);
    }

    powerupSpawnTimer -= dt;
    if (powerupSpawnTimer <= 0 && powerups.length < 2) {
      spawnPowerup();
      powerupSpawnTimer = rand(9, 14);
    }

    // Magnet & Coins Update — pull coins directly toward the horseshoe magnet's open poles
    const magRadius = currentMagnetRadius();
    const magForce = currentMagnetForce();
    const poleX = player.x + Math.cos(player.angle) * 10;
    const poleY = player.y + Math.sin(player.angle) * 10;

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.phase += dt * 4.5;
      const dx = poleX - c.x;
      const dy = poleY - c.y;
      const d = Math.hypot(dx, dy);

      if (d < magRadius && d > 1) {
        c.pulled = true;
        // Stronger inverse-distance attraction as coins get closer to the magnet
        const closeness = 1 - d / magRadius;
        const accel = (0.35 + closeness * closeness * 1.9) * magForce + (surgeActiveTime > 0 ? 520 : 160);
        c.vx += (dx / d) * accel * dt * 2.4;
        c.vy += (dy / d) * accel * dt * 2.4;
      } else {
        c.pulled = false;
      }

      // Damping
      const damp = c.pulled ? 0.92 : 0.992;
      c.vx *= Math.pow(damp, dt * 60);
      c.vy *= Math.pow(damp, dt * 60);

      c.x += c.vx * dt;
      c.y += c.vy * dt;

      // Soft bounce off walls & Level 2 sliding barriers
      if (c.x < c.r + 6) { c.x = c.r + 6; c.vx = Math.abs(c.vx); }
      if (c.x > width - c.r - 6) { c.x = width - c.r - 6; c.vx = -Math.abs(c.vx); }
      if (c.y < c.r + 6) { c.y = c.r + 6; c.vy = Math.abs(c.vy); }
      if (c.y > height - c.r - 6) { c.y = height - c.r - 6; c.vy = -Math.abs(c.vy); }
      for (const bar of barriers) {
        resolveCircleBarrier(c, bar, true);
      }

      // Accurate collision check (against both magnet body & open poles to prevent fast-coin tunneling)
      const distToCenter = Math.hypot(player.x - c.x, player.y - c.y);
      const hitRadius = player.r + c.r + 2;
      if (d < hitRadius || distToCenter < hitRadius) {
        coins.splice(i, 1);
        coinsCollected++;
        const pts = 10;
        score += pts;

        // Track Level 2 coin goal completion before countdown expires
        if (wave === 2) {
          level2CoinsCollected++;
          if (level2CoinsCollected >= LEVEL2_GOAL) {
            const timeBonus = Math.ceil(level2TimeLeft) * 5;
            showVictory(timeBonus);
            return;
          }
        }

        if (comboTimer > 0) {
          combo = Math.min(10, combo + (c.type === 'gem' ? 2 : 1));
        } else {
          combo = 1;
        }
        maxCombo = Math.max(maxCombo, combo);
        comboTimer = COMBO_DURATION;

        spawnParticles(c.x, c.y, c.color, c.type === 'gem' ? 16 : 9, c.type === 'gem' ? 180 : 130);
        spawnPopup(c.x, c.y - 8, `+${pts}`, c.color, 15);
        if (c.type === 'gem') sfxGem(); else sfxCoin(combo);
      }
    }

    // Powerups Update
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.phase += dt * 4;
      p.life -= dt;
      if (p.life <= 0) {
        powerups.splice(i, 1);
        continue;
      }
      if (dist(player.x, player.y, p.x, p.y) < player.r + p.r + 4) {
        powerups.splice(i, 1);
        sfxPowerup();
        if (p.type === 'magnet') {
          superMagnetTime = 8.0;
          spawnPopup(p.x, p.y - 12, 'SUPER MAGNET!', '#22d3ee', 18);
          spawnParticles(p.x, p.y, '#22d3ee', 16, 170);
        } else if (p.type === 'shield') {
          shieldTime = 9.0;
          spawnPopup(p.x, p.y - 12, 'SHIELD ON!', '#34d399', 18);
          spawnParticles(p.x, p.y, '#34d399', 16, 170);
        } else {
          slowMoTime = 6.0;
          spawnPopup(p.x, p.y - 12, 'SLOW-MO!', '#c084fc', 18);
          spawnParticles(p.x, p.y, '#c084fc', 16, 170);
        }
      }
    }

    // Bombs Update
    const speedMult = slowMoTime > 0 ? 0.42 : 1;
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i];
      b.spin += dt * 2.5 * speedMult;
      if (b.warn > 0) {
        b.warn -= dt;
        continue;
      }

      // Clamp max speed so surge repels don't make them hyper-fast forever
      const maxSpd = 175 + wave * 14;
      const spd = Math.hypot(b.vx, b.vy);
      if (spd > maxSpd) {
        b.vx = (b.vx / spd) * maxSpd;
        b.vy = (b.vy / spd) * maxSpd;
      }

      b.x += b.vx * dt * speedMult;
      b.y += b.vy * dt * speedMult;

      if (b.x < b.r + 6) { b.x = b.r + 6; b.vx = Math.abs(b.vx); }
      if (b.x > width - b.r - 6) { b.x = width - b.r - 6; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r + 6) { b.y = b.r + 6; b.vy = Math.abs(b.vy); }
      if (b.y > height - b.r - 6) { b.y = height - b.r - 6; b.vy = -Math.abs(b.vy); }
      for (const bar of barriers) {
        resolveCircleBarrier(b, bar, true);
      }

      // Accurate electrical hazard collision (against magnet body & pole midpoint)
      const hitDistCenter = dist(player.x, player.y, b.x, b.y);
      const hitDistPole = dist(poleX, poleY, b.x, b.y);
      const hazardHitRadius = player.r + b.r - 2;
      if (hitDistCenter < hazardHitRadius || hitDistPole < hazardHitRadius - 2) {
        bombs.splice(i, 1);
        if (shieldTime > 0) {
          shieldTime = 0;
          player.invuln = 0.9;
          sfxShieldBreak();
          addShake(8, 0.22);
          rings.push({ x: player.x, y: player.y, r: player.r, maxR: 130, color: '#34d399', life: 0.45 });
          spawnParticles(b.x, b.y, '#34d399', 20, 220);
          spawnPopup(player.x, player.y - 26, 'SHIELD SAVED!', '#34d399', 17);
        } else if (player.invuln <= 0) {
          lives--;
          combo = 1;
          comboTimer = 0;
          player.invuln = 1.6;
          flashTime = 0.24;
          sfxHit();
          addShake(14, 0.38);
          rings.push({ x: player.x, y: player.y, r: 10, maxR: 170, color: '#fef08a', life: 0.45 });
          rings.push({ x: player.x, y: player.y, r: 6, maxR: 120, color: '#38bdf8', life: 0.35 });
          spawnParticles(player.x, player.y, '#fef08a', 18, 260);
          spawnParticles(player.x, player.y, '#38bdf8', 14, 210);
          spawnParticles(player.x, player.y, '#f43f5e', 14, 190);
          spawnPopup(player.x, player.y - 26, lives > 0 ? '⚡ ZAPPED! -1 LIFE' : '⚡ SHORT CIRCUIT!', '#fde047', 18);
          if (lives <= 0) {
            endGame();
            return;
          }
        }
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }

    // Expanding Surge Rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= dt;
      rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 8);
      if (rg.life <= 0) rings.splice(i, 1);
    }

    updateHUD();
  }

  // ---------- Render Loop ----------
  const ARENA_PAD = 14;

  function initLevel2Barriers() {
    barriers = [
      // Left vertical sliding wall
      {
        baseX: width * 0.28,
        baseY: height * 0.5,
        w: 16,
        h: Math.max(85, height * 0.24),
        axis: 'y',
        amp: height * 0.16,
        speed: 1.35,
        phase: 0,
        x: width * 0.28,
        y: height * 0.5,
        color: '#a855f7'
      },
      // Right vertical sliding wall (opposite phase)
      {
        baseX: width * 0.72,
        baseY: height * 0.5,
        w: 16,
        h: Math.max(85, height * 0.24),
        axis: 'y',
        amp: height * 0.16,
        speed: 1.35,
        phase: Math.PI,
        x: width * 0.72,
        y: height * 0.5,
        color: '#a855f7'
      },
      // Top horizontal shifting barrier
      {
        baseX: width * 0.5,
        baseY: height * 0.26,
        w: Math.max(110, width * 0.18),
        h: 14,
        axis: 'x',
        amp: width * 0.14,
        speed: 1.6,
        phase: 0.6,
        x: width * 0.5,
        y: height * 0.26,
        color: '#22d3ee'
      },
      // Bottom horizontal shifting barrier (opposite phase)
      {
        baseX: width * 0.5,
        baseY: height * 0.74,
        w: Math.max(110, width * 0.18),
        h: 14,
        axis: 'x',
        amp: width * 0.14,
        speed: 1.6,
        phase: Math.PI + 0.6,
        x: width * 0.5,
        y: height * 0.74,
        color: '#22d3ee'
      }
    ];
  }

  function updateBarriers() {
    for (const bar of barriers) {
      const offset = Math.sin(gameTime * bar.speed + bar.phase) * bar.amp;
      if (bar.axis === 'x') {
        bar.x = bar.baseX + offset;
        bar.y = bar.baseY;
      } else {
        bar.x = bar.baseX;
        bar.y = bar.baseY + offset;
      }
    }
  }

  function resolveCircleBarrier(entity, bar, bounce = false) {
    const left = bar.x - bar.w / 2;
    const right = bar.x + bar.w / 2;
    const top = bar.y - bar.h / 2;
    const bottom = bar.y + bar.h / 2;

    const closestX = Math.max(left, Math.min(entity.x, right));
    const closestY = Math.max(top, Math.min(entity.y, bottom));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const dSq = dx * dx + dy * dy;

    if (dSq < entity.r * entity.r) {
      const d = Math.sqrt(dSq);
      let nx = 0;
      let ny = 0;
      let overlap = 0;
      if (d > 0.001) {
        nx = dx / d;
        ny = dy / d;
        overlap = entity.r - d;
      } else {
        // Fallback push along shortest axis
        const penX = Math.min(entity.x - left, right - entity.x);
        const penY = Math.min(entity.y - top, bottom - entity.y);
        if (penX < penY) {
          nx = entity.x < bar.x ? -1 : 1;
          overlap = entity.r + penX;
        } else {
          ny = entity.y < bar.y ? -1 : 1;
          overlap = entity.r + penY;
        }
      }
      entity.x += nx * overlap;
      entity.y += ny * overlap;

      if (bounce) {
        const dot = entity.vx * nx + entity.vy * ny;
        if (dot < 0) {
          entity.vx -= 2 * dot * nx;
          entity.vy -= 2 * dot * ny;
        }
      } else {
        // Remove inward velocity so player slides smoothly along moving walls
        const dot = entity.vx * nx + entity.vy * ny;
        if (dot < 0) {
          entity.vx -= dot * nx;
          entity.vy -= dot * ny;
        }
      }
    }
  }

  function drawBarriers() {
    for (const bar of barriers) {
      const left = bar.x - bar.w / 2;
      const top = bar.y - bar.h / 2;
      ctx.save();
      ctx.shadowColor = bar.color;
      ctx.shadowBlur = 14;

      // Dark metallic bar body with glowing neon border
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = bar.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(left, top, bar.w, bar.h, 7);
      ctx.fill();
      ctx.stroke();

      // Inner animated energy stripe
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.roundRect(left + 3, top + 3, bar.w - 6, bar.h - 6, 4);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawBackground() {
    // Vibrant multi-stop arcade gradient backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#1e1b5c');
    bgGrad.addColorStop(0.5, '#192a66');
    bgGrad.addColorStop(1, '#2d1457');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Colourful ambient glow pools inside the arena
    const glows = [
      { x: width * 0.2, y: height * 0.22, r: Math.max(width, height) * 0.42, c: 'rgba(236, 72, 153, 0.18)' },
      { x: width * 0.82, y: height * 0.25, r: Math.max(width, height) * 0.38, c: 'rgba(34, 211, 238, 0.18)' },
      { x: width * 0.5, y: height * 0.82, r: Math.max(width, height) * 0.45, c: 'rgba(251, 191, 36, 0.11)' }
    ];
    for (const gl of glows) {
      const g = ctx.createRadialGradient(gl.x, gl.y, 10, gl.x, gl.y, gl.r);
      g.addColorStop(0, gl.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }

    // Crisp arcade grid clipped inside the playable arena
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ARENA_PAD, ARENA_PAD, width - ARENA_PAD * 2, height - ARENA_PAD * 2, 14);
    ctx.clip();

    const grid = 48;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ARENA_PAD; x <= width - ARENA_PAD; x += grid) {
      ctx.moveTo(x, ARENA_PAD);
      ctx.lineTo(x, height - ARENA_PAD);
    }
    for (let y = ARENA_PAD; y <= height - ARENA_PAD; y += grid) {
      ctx.moveTo(ARENA_PAD, y);
      ctx.lineTo(width - ARENA_PAD, y);
    }
    ctx.stroke();

    // Soft center arcade emblem ring
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, Math.min(width, height) * 0.18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // Clear glowing arena boundary frame
    ctx.save();
    const borderGrad = ctx.createLinearGradient(0, 0, width, height);
    borderGrad.addColorStop(0, '#22d3ee');
    borderGrad.addColorStop(0.5, '#f472b6');
    borderGrad.addColorStop(1, '#fbbf24');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 4;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(ARENA_PAD, ARENA_PAD, width - ARENA_PAD * 2, height - ARENA_PAD * 2, 14);
    ctx.stroke();

    // Inner crisp highlight line
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(ARENA_PAD + 4, ARENA_PAD + 4, width - (ARENA_PAD + 4) * 2, height - (ARENA_PAD + 4) * 2, 11);
    ctx.stroke();

    // Arcade corner brackets
    const bLen = 22;
    const p = ARENA_PAD - 2;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Top-left
    ctx.moveTo(p, p + bLen); ctx.lineTo(p, p); ctx.lineTo(p + bLen, p);
    // Top-right
    ctx.moveTo(width - p - bLen, p); ctx.lineTo(width - p, p); ctx.lineTo(width - p, p + bLen);
    // Bottom-left
    ctx.moveTo(p, height - p - bLen); ctx.lineTo(p, height - p); ctx.lineTo(p + bLen, height - p);
    // Bottom-right
    ctx.moveTo(width - p - bLen, height - p); ctx.lineTo(width - p, height - p); ctx.lineTo(width - p, height - p - bLen);
    ctx.stroke();

    ctx.restore();
  }

  function drawMagnetField() {
    const rad = currentMagnetRadius();
    const isBoost = superMagnetTime > 0 || surgeActiveTime > 0;
    const pulse = Math.sin(gameTime * 5) * 4;

    // Translucent field gradient
    const g = ctx.createRadialGradient(player.x, player.y, player.r, player.x, player.y, rad);
    if (surgeActiveTime > 0) {
      g.addColorStop(0, 'rgba(251, 191, 36, 0.2)');
      g.addColorStop(0.6, 'rgba(34, 211, 238, 0.1)');
      g.addColorStop(1, 'rgba(34, 211, 238, 0)');
    } else if (superMagnetTime > 0) {
      g.addColorStop(0, 'rgba(34, 211, 238, 0.18)');
      g.addColorStop(1, 'rgba(34, 211, 238, 0)');
    } else {
      g.addColorStop(0, 'rgba(34, 211, 238, 0.11)');
      g.addColorStop(1, 'rgba(34, 211, 238, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(player.x, player.y, rad, 0, Math.PI * 2);
    ctx.fill();

    // Dashed outer ring
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(gameTime * 0.4);
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = isBoost ? 2.2 : 1.5;
    ctx.strokeStyle = surgeActiveTime > 0
      ? 'rgba(251, 191, 36, 0.65)'
      : isBoost
        ? 'rgba(34, 211, 238, 0.55)'
        : 'rgba(34, 211, 238, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, rad + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Magnetic tether lines to pulled coins (brighter & thicker when closer)
    const poleX = player.x + Math.cos(player.angle) * 11;
    const poleY = player.y + Math.sin(player.angle) * 11;
    for (const c of coins) {
      if (!c.pulled) continue;
      const d = dist(poleX, poleY, c.x, c.y);
      const closeness = Math.max(0.15, 1 - d / rad);
      ctx.lineWidth = 1.1 + closeness * 2.2;
      ctx.strokeStyle = surgeActiveTime > 0
        ? `rgba(253, 224, 71, ${0.28 + closeness * 0.52})`
        : `rgba(103, 232, 249, ${0.22 + closeness * 0.48})`;
      ctx.beginPath();
      ctx.moveTo(poleX, poleY);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
  }

  function drawCoins() {
    for (const c of coins) {
      const bob = Math.sin(c.phase) * 1.2;
      ctx.save();
      ctx.translate(c.x, c.y + bob);

      // Glow
      ctx.shadowColor = c.color;
      ctx.shadowBlur = c.pulled ? 16 : 9;

      if (c.type === 'gem') {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.moveTo(0, -c.r - 2);
        ctx.lineTo(c.r + 1, 0);
        ctx.lineTo(0, c.r + 2);
        ctx.lineTo(-c.r - 1, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.moveTo(0, -c.r + 2);
        ctx.lineTo(4, -1);
        ctx.lineTo(0, 2);
        ctx.lineTo(-4, -1);
        ctx.closePath();
        ctx.fill();
      } else if (c.type === 'diamond') {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.moveTo(0, -c.r);
        ctx.lineTo(c.r, 0);
        ctx.lineTo(0, c.r);
        ctx.lineTo(-c.r, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        // Gleaming spinning golden coin
        const scaleX = 0.74 + Math.abs(Math.sin(c.phase * 0.7)) * 0.26;
        ctx.scale(scaleX, 1);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, c.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Bright golden face & inner rim
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(0, 0, c.r - 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, c.r - 3.6, 0, Math.PI * 2);
        ctx.stroke();

        // Specular glint
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.ellipse(-c.r * 0.28, -c.r * 0.28, 2.2, 1.3, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawPowerups() {
    for (const p of powerups) {
      const pulse = 1 + Math.sin(p.phase) * 0.1;
      const color = p.type === 'magnet' ? '#22d3ee' : p.type === 'shield' ? '#34d399' : '#c084fc';
      const icon = p.type === 'magnet' ? '🧲' : p.type === 'shield' ? '🛡' : '⏱';

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon, 0, 1);
      ctx.restore();
    }
  }

  function drawBombs() {
    for (const b of bombs) {
      ctx.save();
      ctx.translate(b.x, b.y);

      if (b.warn > 0) {
        const a = 0.35 + Math.sin(gameTime * 22) * 0.3;
        ctx.strokeStyle = `rgba(250, 204, 21, ${a})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.45;
      }

      // Pulsing electric aura
      const pulse = 1 + Math.sin(gameTime * 14 + b.spin) * 0.14;
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, (b.r + 12) * pulse);
      aura.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
      aura.addColorStop(0.45, 'rgba(56, 189, 248, 0.42)');
      aura.addColorStop(0.75, 'rgba(168, 85, 247, 0.25)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, (b.r + 12) * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Jagged crackling lightning arcs radiating around the hazard
      ctx.save();
      ctx.rotate(b.spin * 1.4);
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = b.warn > 0 ? 4 : 16;
      const arcCount = 5;
      for (let k = 0; k < arcCount; k++) {
        const baseAng = (k / arcCount) * Math.PI * 2;
        const j1 = Math.sin(gameTime * 32 + k * 2.1) * 4;
        const j2 = Math.cos(gameTime * 26 + k * 1.7) * 5;
        ctx.strokeStyle = k % 2 === 0 ? '#fef08a' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(baseAng) * 5, Math.sin(baseAng) * 5);
        ctx.lineTo(
          Math.cos(baseAng + 0.16) * (b.r + 1) + j1 * 0.4,
          Math.sin(baseAng + 0.16) * (b.r + 1) + j2 * 0.4
        );
        ctx.lineTo(
          Math.cos(baseAng) * (b.r + 8) + j2 * 0.3,
          Math.sin(baseAng) * (b.r + 8) - j1 * 0.3
        );
        ctx.stroke();
      }
      ctx.restore();

      // Dark metallic inner core with neon cyan ring
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, b.r - 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bright electric spark center
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();

      // Tiny bolt glyph inside core
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', 0, 0.5);

      ctx.restore();
    }
  }

  function drawPlayer() {
    const spd = Math.hypot(player.vx, player.vy);
    const speedRatio = Math.min(1, spd / player.speed);
    const bob = Math.sin(gameTime * (5 + speedRatio * 7)) * (1.2 + speedRatio * 1.5);
    const stretch = 1 + speedRatio * 0.08 + (surgeActiveTime > 0 ? 0.14 : 0);
    const squash = 1 / Math.sqrt(stretch);

    ctx.save();
    ctx.translate(player.x, player.y + bob);

    if (player.invuln > 0 && Math.floor(gameTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Shield bubble
    if (shieldTime > 0) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, player.r + 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Soft ground/ambient glow under magnet
    ctx.shadowColor = surgeActiveTime > 0 ? '#fbbf24' : '#38bdf8';
    ctx.shadowBlur = surgeActiveTime > 0 ? 28 : 16;

    // Rotate & apply smooth squash-and-stretch along movement axis
    ctx.rotate(player.angle);
    ctx.scale(stretch, squash);

    const armLen = 14;
    const archR = 11.5;
    const thickness = 8.5;

    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';

    // Outer dark outline for crisp arcade readability
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = thickness + 4;
    ctx.beginPath();
    ctx.moveTo(armLen - 2, -archR);
    ctx.lineTo(-4, -archR);
    ctx.arc(-4, 0, archR, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(armLen - 2, archR);
    ctx.stroke();

    // Top half: RED (North pole)
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(armLen - 6, -archR);
    ctx.lineTo(-4, -archR);
    ctx.arc(-4, 0, archR, -Math.PI / 2, Math.PI, true);
    ctx.stroke();

    // Bottom half: BLUE (South pole)
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.arc(-4, 0, archR, Math.PI, Math.PI / 2, true);
    ctx.lineTo(armLen - 6, archR);
    ctx.stroke();

    // Metallic silver pole tips
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(armLen - 7, -archR - thickness / 2, 7, thickness);
    ctx.fillRect(armLen - 7, archR - thickness / 2, 7, thickness);

    // Subtle specular highlight strips on red & blue arms
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(armLen - 8, -archR - 2);
    ctx.lineTo(-4, -archR - 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.moveTo(armLen - 8, archR - 2);
    ctx.lineTo(-4, archR - 2);
    ctx.stroke();

    // Spark arc between tips when pulling coins or surging
    const pullingAny = coins.some((c) => c.pulled);
    if (pullingAny || surgeActiveTime > 0 || superMagnetTime > 0) {
      ctx.strokeStyle = surgeActiveTime > 0 ? '#fde047' : '#67e8f9';
      ctx.lineWidth = surgeActiveTime > 0 ? 2.4 : 1.5;
      ctx.beginPath();
      const midX = armLen + 2 + Math.sin(gameTime * 35) * 3;
      ctx.moveTo(armLen, -archR);
      ctx.quadraticCurveTo(midX, Math.cos(gameTime * 28) * 3, armLen, archR);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawEffects() {
    // Surge rings
    for (const rg of rings) {
      ctx.save();
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = Math.max(0, rg.life * 1.4);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Score Popups
    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = `900 ${pop.size}px 'Segoe UI', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = pop.color;
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 6;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const dx = (Math.random() * 2 - 1) * shakeMag;
      const dy = (Math.random() * 2 - 1) * shakeMag;
      ctx.translate(dx, dy);
    }

    drawBackground();
    drawBarriers();
    drawMagnetField();
    drawPowerups();
    drawCoins();
    drawBombs();
    drawPlayer();
    drawEffects();

    // Brief electric shock screen flash on hazard hit
    if (flashTime > 0) {
      ctx.fillStyle = `rgba(254, 240, 138, ${Math.min(0.42, flashTime * 1.6)})`;
      ctx.fillRect(-20, -20, width + 40, height + 40);
    }

    ctx.restore();
  }

  // ---------- Main Loop ----------
  let lastTime = 0;
  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot
  resizeCanvas();
  bestVal.textContent = bestScore.toLocaleString();
  if (startBestVal) startBestVal.textContent = bestScore.toLocaleString();
  syncSoundUI();
  initGame();
  requestAnimationFrame(loop);
})();
