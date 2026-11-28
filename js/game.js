// Main Game Controller: State Machine, Camera, Rendering, HUD, Minimap, and Controls
(() => {
  const {
    TILE_SIZE,
    PIXELS_PER_METRE,
    CAPTURE_DISTANCE_PX,
    INTRO_LINES,
    DIFFICULTIES,
    FUNNY_CAPTURE_MESSAGES,
    CAPTURE_SHOUTS,
    NPC_NAMES
  } = GameConfig;

  const { Player, GirlNPC, PlaneTicket, EscapeAirplane, Particle, FloatingText } = Entities;

  // DOM Elements
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const miniCanvas = document.getElementById("minimapCanvas");
  const mctx = miniCanvas.getContext("2d");

  const elHud = document.getElementById("hud");
  const elTitle = document.getElementById("titleScreen");
  const elIntro = document.getElementById("introScreen");
  const elIntroLines = document.getElementById("introLines");
  const elIntroVoiceHint = document.getElementById("introVoiceHint");
  const btnIntroVoiceStyle = document.getElementById("btnIntroVoiceStyle");
  const elMenu = document.getElementById("menuScreen");
  const elPause = document.getElementById("pauseScreen");
  const elWin = document.getElementById("winScreen");
  const elLose = document.getElementById("loseScreen");
  const btnSkipCutscene = document.getElementById("btnSkipCutscene");
  const elTitleResultBanner = document.getElementById("titleResultBanner");
  const elTitleResultHeadline = document.getElementById("titleResultHeadline");
  const elTitleResultDetail = document.getElementById("titleResultDetail");

  const elHudDifficulty = document.getElementById("hudDifficulty");
  const elHudTicketStatus = document.getElementById("hudTicketStatus");
  const elHudObjective = document.getElementById("hudObjective");
  const elHudObjectiveText = document.getElementById("hudObjectiveText");
  const elHudTimer = document.getElementById("hudTimer");
  const elHudChasersPill = document.getElementById("hudChasersPill");
  const elHudChasers = document.getElementById("hudChasers");
  const elHudDangerPill = document.getElementById("hudDangerPill");
  const elHudNearestDist = document.getElementById("hudNearestDist");
  const elStaminaFill = document.getElementById("staminaFill");
  const elStaminaState = document.getElementById("staminaState");
  const elToast = document.getElementById("toastBanner");
  const elToastTitle = document.getElementById("toastTitle");
  const elToastSub = document.getElementById("toastSub");

  // Audio controls
  const btnTitleMute = document.getElementById("btnTitleMute");
  const btnMute = document.getElementById("btnMute");
  const volumeSlider = document.getElementById("volumeSlider");
  const btnMenuMute = document.getElementById("btnMenuMute");
  const pauseVolume = document.getElementById("pauseVolume");
  const btnPauseMute = document.getElementById("btnPauseMute");

  // Game State
  let state = "TITLE"; // TITLE | INTRO | MENU | PLAYING | PAUSED | CAPTURING | ESCAPING | WIN | LOSE
  let town = null;
  let titleBackdropCanvas = null;
  let titleChasers = [];
  let titleParticles = [];
  let titleScroll = 0;
  let currentDiffKey = "medium";
  let currentDiff = DIFFICULTIES.medium;

  let player = null;
  let npcs = [];
  let ticket = null;
  let airplane = null;
  let particles = [];
  let floatingTexts = [];
  let clouds = [];

  // Stage & run stats
  let elapsedTime = 0;
  let totalTime = 0;
  let hasTicket = false;
  let maxPursuers = 0;
  let closestCallM = Infinity;
  let catcherName = "";
  let catcherSpriteIndex = 0;
  let noTicketCooldown = 0;
  let hardRadarTimer = 0;
  let sequenceTimer = 0;
  let toastTimeout = null;

  // Pathfinding flow-field cache
  let lastPlayerTileCol = -1;
  let lastPlayerTileRow = -1;
  let fieldRecalcTimer = 0;
  let flowFields = { playerField: null, interceptField: null };

  // Camera
  const camera = {
    x: 0,
    y: 0,
    zoom: 1.45,
    shake: 0
  };

  // Input
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false
  };

  // Intro timer state
  let introLineTimers = [];
  let introAutoAdvanceTimer = null;
  let introVoiceTriggered = false;

  // ==================== HELPERS ====================
  function formatTime(sec) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    const mStr = String(mins).padStart(2, "0");
    const sStr = rem.toFixed(1).padStart(4, "0");
    return `${mStr}:${sStr}`;
  }

  function spawnParticle(x, y, kind) {
    if (particles.length > 260) particles.shift();
    particles.push(new Particle(x, y, kind));
  }

  function spawnText(x, y, text, color = "#ffffff", duration = 1.0) {
    floatingTexts.push(new FloatingText(x, y, text, color, duration));
  }

  function showToast(title, sub, durationMs = 2800) {
    elToastTitle.textContent = title;
    elToastSub.textContent = sub;
    elToast.classList.remove("hidden");
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      elToast.classList.add("hidden");
    }, durationMs);
  }

  function clearInputs() {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.sprint = false;
    AudioManager.setSprinting(false);
  }

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.imageSmoothingEnabled = false;
    // Responsive crisp zoom
    const minDim = Math.min(canvas.width, canvas.height);
    camera.zoom = minDim < 620 ? 1.15 : minDim < 820 ? 1.35 : 1.5;
  }

  function syncAudioUI() {
    const muted = AudioManager.isMuted();
    const volPct = Math.round(AudioManager.getVolume() * 100);
    btnMute.textContent = muted ? "🔇" : "🔊";
    btnPauseMute.textContent = muted ? "🔇" : "🔊";
    const soundLabel = muted ? "🔇 Sound: OFF" : "🔊 Sound: ON";
    btnMenuMute.textContent = soundLabel;
    if (btnTitleMute) btnTitleMute.textContent = soundLabel;
    volumeSlider.value = volPct;
    pauseVolume.value = volPct;
  }

  // ==================== TITLE SCREEN (LIVE PIXEL CHASE DIORAMA) ====================
  function buildTitleDioramaAssets() {
    // Pre-render a seamless horizontal row of colorful 16-bit houses & trees for the title street backdrop
    const stripW = 960;
    const stripH = 160;
    const c = document.createElement("canvas");
    c.width = stripW;
    c.height = stripH;
    const sctx = c.getContext("2d");
    sctx.imageSmoothingEnabled = false;

    const palettes = [
      { roof: "#3b82f6", roofDark: "#1d4ed8", roofLight: "#7cb8ff", wall: "#f1f6fc", trim: "#b7c9dc", door: "#1e3a8a" },
      { roof: "#dc5a4c", roofDark: "#9e2f27", roofLight: "#f4887a", wall: "#fff5e4", trim: "#c7b199", door: "#7c2d12" },
      { roof: "#14a37f", roofDark: "#0b6e55", roofLight: "#5eead4", wall: "#fdfce8", trim: "#c9c4a3", door: "#065f46" },
      { roof: "#8b63e8", roofDark: "#5835ad", roofLight: "#c4b0ff", wall: "#f8f3ff", trim: "#c9b7e2", door: "#4c1d95" },
      { roof: "#e25c8f", roofDark: "#a82d5e", roofLight: "#f99ec0", wall: "#fff2f6", trim: "#dbb4c2", door: "#831843" },
      { roof: "#e89828", roofDark: "#a8620c", roofLight: "#fcd06b", wall: "#fff7ea", trim: "#d4b595", door: "#78350f" }
    ];
    const sprites = Sprites.getCache();

    // Draw 6 varied cottages spaced with lush cherry blossom & oak trees and streetlights
    for (let i = 0; i < 6; i++) {
      const bx = i * 160 + 18;
      Sprites.drawHouse(sctx, bx, 44, 3, 3, palettes[i % palettes.length], i === 0, i);
      const treeImg = sprites.props.trees[i % 2 === 0 ? 2 : (i % 4)];
      sctx.drawImage(treeImg, bx + 104, 92);
      sctx.drawImage(sprites.props.bush, bx - 16, 114);
      if (i % 2 === 0) {
        sctx.drawImage(sprites.props.streetlight, bx + 126, 98);
      }
    }
    titleBackdropCanvas = c;

    // 12 energetic pixel girls chasing right behind The Last Boy!
    const shouts = [
      "WAIT UP! ♥", "THE LAST BOY!!", "HIII!! ♥", "COME BACK!",
      "BRUNCH?! ♥", "HE'S CUTE!", "DON'T RUN! ♥", "MINE!! ♥"
    ];
    titleChasers = [
      { sprite: 0, relX: -125, rowY: 0, phase: 0.0, speed: 12.2, shout: shouts[0] },
      { sprite: 1, relX: -165, rowY: -22, phase: 0.7, speed: 11.8, shout: shouts[1] },
      { sprite: 2, relX: -190, rowY: 20, phase: 1.4, speed: 12.6, shout: shouts[2] },
      { sprite: 3, relX: -238, rowY: -8, phase: 2.1, speed: 11.5, shout: shouts[3] },
      { sprite: 4, relX: -268, rowY: 24, phase: 0.4, speed: 12.0, shout: shouts[4] },
      { sprite: 5, relX: -305, rowY: -26, phase: 1.9, speed: 11.7, shout: shouts[5] },
      { sprite: 6, relX: -345, rowY: 6, phase: 2.8, speed: 12.4, shout: shouts[6] },
      { sprite: 7, relX: -385, rowY: -18, phase: 1.1, speed: 11.9, shout: shouts[7] },
      { sprite: 8, relX: -420, rowY: 22, phase: 2.5, speed: 12.1, shout: "" },
      { sprite: 9, relX: -460, rowY: -4, phase: 0.2, speed: 11.6, shout: "" },
      { sprite: 0, relX: -502, rowY: -24, phase: 1.6, speed: 12.3, shout: "" },
      { sprite: 2, relX: -535, rowY: 16, phase: 2.9, speed: 11.8, shout: "" }
    ];
  }

  function showTitleScreen(endResult = null) {
    state = "TITLE";
    AudioManager.stopIntroVoice();
    AudioManager.stopBgm();
    AudioManager.setSprinting(false);
    Cutscenes.stop();
    clearIntroTimers();
    clearInputs();

    elTitle.classList.remove("hidden");
    elIntro.classList.add("hidden");
    elMenu.classList.add("hidden");
    elHud.classList.add("hidden");
    elPause.classList.add("hidden");
    elWin.classList.add("hidden");
    elLose.classList.add("hidden");
    if (btnSkipCutscene) btnSkipCutscene.classList.add("hidden");

    if (elTitleResultBanner) {
      if (endResult) {
        elTitleResultHeadline.textContent = endResult.headline;
        elTitleResultDetail.textContent = endResult.detail;
        elTitleResultBanner.classList.toggle("result-lose", !endResult.won);
        elTitleResultBanner.classList.remove("hidden");
      } else {
        elTitleResultBanner.classList.add("hidden");
      }
    }
  }

  function renderTitleScene(ctx) {
    const W = canvas.width;
    const H = canvas.height;
    const sprites = Sprites.getCache();

    // 1. Vibrant Golden-Afternoon Pixel Sky
    const skyH = Math.round(H * 0.54);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, skyH);
    skyGrad.addColorStop(0, "#1d3b72");
    skyGrad.addColorStop(0.45, "#3b82c4");
    skyGrad.addColorStop(0.82, "#7dd3fc");
    skyGrad.addColorStop(1, "#fde68a");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, skyH);

    // Warm sun glow
    const sunX = W * 0.82;
    const sunY = H * 0.24;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 140);
    sunGrad.addColorStop(0, "rgba(254, 249, 195, 0.95)");
    sunGrad.addColorStop(0.35, "rgba(253, 224, 71, 0.38)");
    sunGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 140, 0, Math.PI * 2);
    ctx.fill();

    // Drifting blocky pixel clouds
    ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
    for (let i = 0; i < 6; i++) {
      const cw = 96 + (i % 3) * 34;
      const cx = ((i * 290 - totalTime * (14 + (i % 3) * 5)) % (W + 260) + (W + 260)) % (W + 260) - 130;
      const cy = 54 + (i % 3) * 42;
      ctx.fillRect(Math.round(cx), cy, cw, 22);
      ctx.fillRect(Math.round(cx + 16), cy - 12, cw - 32, 14);
      ctx.fillStyle = "rgba(226, 238, 255, 0.55)";
      ctx.fillRect(Math.round(cx + 6), cy + 16, cw - 12, 6);
      ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
    }

    // Distant Escape Airplane soaring across the sky!
    const planeX = ((totalTime * 55) % (W + 240)) - 120;
    const planeY = Math.round(H * 0.23 + Math.sin(totalTime * 2) * 5);
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(Math.round(planeX - 90), planeY + 15, 86, 4);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprites.airplane, Math.round(planeX), planeY, 64, 42);
    ctx.restore();

    // 2. Green Meadow Horizon Strip + Scrolling 16-bit House Row
    const roadTop = Math.round(H * 0.56);
    const roadH = Math.round(H * 0.27);
    const grassBottomY = roadTop + roadH;

    // Upper grass lawn behind sidewalk
    ctx.fillStyle = "#5fb455";
    ctx.fillRect(0, roadTop - 52, W, 60);

    // Scrolling colorful houses & cherry blossom trees!
    if (titleBackdropCanvas) {
      const houseScale = Math.max(1.25, Math.min(1.85, H / 460));
      const tileW = Math.round(titleBackdropCanvas.width * houseScale);
      const tileH = Math.round(titleBackdropCanvas.height * houseScale);
      const offset = Math.round((titleScroll * 0.72) % tileW);
      const drawY = roadTop - tileH + Math.round(14 * houseScale);
      ctx.imageSmoothingEnabled = false;
      for (let sx = -offset; sx < W + tileW; sx += tileW) {
        ctx.drawImage(titleBackdropCanvas, sx, drawY, tileW, tileH);
      }
    }

    // 3. Scrolling Sidewalk, Curb & Asphalt Street
    const sidewalkH = 26;
    ctx.fillStyle = "#e6dfd1";
    ctx.fillRect(0, roadTop - sidewalkH, W, sidewalkH);
    ctx.fillStyle = "#cfc6b5";
    const slabStep = 44;
    const slabOff = Math.round(titleScroll % slabStep);
    for (let x = -slabOff; x < W + slabStep; x += slabStep) {
      ctx.fillRect(x, roadTop - sidewalkH, 2, sidewalkH);
    }
    ctx.fillStyle = "#64748b";
    ctx.fillRect(0, roadTop - 4, W, 5);

    // Asphalt street
    ctx.fillStyle = "#353d4f";
    ctx.fillRect(0, roadTop, W, roadH);
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.fillRect(0, roadTop, W, 6);

    // Scrolling yellow road centerline dashes
    const dashPeriod = 84;
    const dashOff = Math.round((titleScroll * 1.45) % dashPeriod);
    ctx.fillStyle = "#fde047";
    const midRoadY = roadTop + Math.round(roadH * 0.5) - 3;
    for (let x = -dashOff; x < W + dashPeriod; x += dashPeriod) {
      ctx.fillRect(x, midRoadY, 44, 6);
    }

    // Bottom curb + lower grass foreground
    ctx.fillStyle = "#64748b";
    ctx.fillRect(0, grassBottomY, W, 6);
    ctx.fillStyle = "#e6dfd1";
    ctx.fillRect(0, grassBottomY + 6, W, 20);
    ctx.fillStyle = "#4fa348";
    ctx.fillRect(0, grassBottomY + 26, W, H - grassBottomY);

    // 4. THE ICONIC PIXEL CHASE SCENE ("The Last Boy" with many girls behind him!)
    const charScale = Math.max(2.3, Math.min(3.3, W / 410));
    const drawW = Math.round(36 * charScale);
    const drawH = Math.round(40 * charScale);
    const boyX = Math.round(W * 0.69 + Math.sin(totalTime * 2.2) * 18);
    const laneCenterY = roadTop + Math.round(roadH * 0.52);

    // Spawn cheerful hearts & sprint dust in title scene
    if (Math.random() < 0.32) {
      titleParticles.push({
        x: boyX - 18,
        y: laneCenterY + 18 + (Math.random() - 0.5) * 10,
        vx: -110 - Math.random() * 60,
        vy: -14 - Math.random() * 18,
        kind: "dust",
        age: 0,
        life: 0.45
      });
    }
    if (Math.random() < 0.25) {
      const g = titleChasers[Math.floor(Math.random() * titleChasers.length)];
      const gx = boyX + g.relX * (charScale / 2.8);
      if (gx > -40 && gx < W) {
        titleParticles.push({
          x: gx + (Math.random() - 0.5) * 20,
          y: laneCenterY + g.rowY - drawH * 0.45,
          vx: -35 + (Math.random() - 0.5) * 24,
          vy: -38 - Math.random() * 25,
          kind: "heart",
          age: 0,
          life: 1.15
        });
      }
    }

    // Build depth-sorted runner list (all girls + the boy!)
    const runners = [];
    const activeShoutIdx = Math.floor(totalTime / 2.2) % 6;

    titleChasers.forEach((g, idx) => {
      const wobbleX = Math.sin(totalTime * 3.1 + g.phase) * 10;
      const gx = Math.round(boyX + g.relX * (charScale / 2.75) + wobbleX);
      const gy = Math.round(laneCenterY + g.rowY * (charScale / 2.8));
      if (gx < -drawW || gx > W + drawW) return;
      const frame = Math.floor(totalTime * g.speed + g.phase * 4) % 4;
      const hop = (frame === 1 || frame === 3) ? -4 : 0;
      runners.push({
        y: gy,
        draw: () => {
          const img = sprites.girls[g.sprite % sprites.girls.length].right[frame];
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(img, Math.round(gx - drawW / 2), Math.round(gy - drawH * 0.72 + hop), drawW, drawH);

          // Floating pixel heart or speech shout on select girls!
          if (idx === activeShoutIdx && g.shout) {
            drawSignPlaque(ctx, gx, gy - drawH * 0.88 + hop, g.shout, {
              bg: "rgba(255, 241, 245, 0.96)",
              border: "#ff4d79",
              textColor: "#be123c",
              fontSize: 11,
              padX: 9,
              padY: 4,
              pointer: true
            });
          } else if (idx % 3 === 0) {
            ctx.fillStyle = "#ff4d79";
            ctx.font = "bold 16px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("♥", gx, Math.round(gy - drawH * 0.76 + Math.sin(totalTime * 8 + idx) * 4));
          }
        }
      });
    });

    // The Last Boy (sprinting right in front!)
    const boyFrame = Math.floor(totalTime * 13.5) % 4;
    const boyHop = (boyFrame === 1 || boyFrame === 3) ? -5 : 0;
    const boyShouts = ["HELP!!", "STAY BACK 3m!!", "WHERE'S THE TICKET?!", "NOPE NOPE NOPE!!"];
    const boyShout = boyShouts[Math.floor(totalTime / 2.6) % boyShouts.length];

    runners.push({
      y: laneCenterY + 4,
      draw: () => {
        const img = sprites.player.right[boyFrame];
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, Math.round(boyX - drawW / 2), Math.round(laneCenterY - drawH * 0.72 + boyHop), drawW, drawH);

        // Sweating blue drops flying behind his head
        ctx.fillStyle = "#38bdf8";
        const dropPhase = (totalTime * 5) % 1;
        ctx.fillRect(Math.round(boyX - 24 - dropPhase * 18), Math.round(laneCenterY - drawH * 0.58 - Math.sin(dropPhase * Math.PI) * 12), 5, 5);

        // Panicked boy speech bubble!
        drawSignPlaque(ctx, boyX + 8, laneCenterY - drawH * 0.92 + boyHop, boyShout, {
          bg: "rgba(20, 42, 88, 0.95)",
          border: "#60a5fa",
          textColor: "#ffffff",
          fontSize: 12,
          padX: 10,
          padY: 4,
          pointer: true,
          glow: "rgba(96, 165, 250, 0.55)"
        });
      }
    });

    runners.sort((a, b) => a.y - b.y);
    for (const r of runners) r.draw();

    // Playful "3m DANGER!" dashed tape between the lead girl and the boy
    const leadGirlX = Math.round(boyX - 125 * (charScale / 2.75));
    if (boyX - leadGirlX > 70) {
      const midX = Math.round((leadGirlX + boyX) / 2);
      const lineY = laneCenterY + 14;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 77, 109, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(leadGirlX + 22, lineY);
      ctx.lineTo(boyX - 22, lineY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(120, 14, 38, 0.92)";
      ctx.fillRect(midX - 22, lineY - 10, 44, 18);
      ctx.strokeStyle = "#ff4d79";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(midX - 22, lineY - 10, 44, 18);
      ctx.fillStyle = "#ffe4ef";
      ctx.font = "800 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText("3m!", midX, lineY + 3);
      ctx.restore();
    }

    // Render title hearts & dust particles
    for (const p of titleParticles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === "heart") {
        ctx.fillStyle = "#ff4d79";
        ctx.font = "bold 16px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("♥", p.x, p.y);
      } else {
        ctx.fillStyle = "rgba(241, 245, 249, 0.8)";
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 6, 6);
      }
      ctx.restore();
    }
  }

  // ==================== INTRO SCREEN ====================
  function clearIntroTimers() {
    for (const id of introLineTimers) clearTimeout(id);
    introLineTimers = [];
    if (introAutoAdvanceTimer) {
      clearTimeout(introAutoAdvanceTimer);
      introAutoAdvanceTimer = null;
    }
  }

  function showIntroScreen(autoSpeak = true) {
    state = "INTRO";
    AudioManager.stopBgm();
    AudioManager.stopIntroVoice();
    clearIntroTimers();
    introVoiceTriggered = false;

    elTitle.classList.add("hidden");
    elHud.classList.add("hidden");
    elMenu.classList.add("hidden");
    elPause.classList.add("hidden");
    elWin.classList.add("hidden");
    elLose.classList.add("hidden");
    elIntro.classList.remove("hidden");

    if (btnIntroVoiceStyle) {
      btnIntroVoiceStyle.textContent = AudioManager.getVoicePresetInfo().label;
    }

    elIntroLines.innerHTML = "";
    const lineEls = INTRO_LINES.map((line) => {
      const p = document.createElement("p");
      p.className = `intro-line ${line.style}`.trim();
      p.textContent = line.text;
      elIntroLines.appendChild(p);
      return p;
    });

    // Fallback visual line reveal timers only if muted or autoSpeak disabled
    if (!autoSpeak || AudioManager.isMuted()) {
      lineEls.forEach((el, idx) => {
        const delay = 220 + idx * 1300;
        const tid = setTimeout(() => {
          el.classList.add("visible");
          if (idx === lineEls.length - 1) {
            elIntroVoiceHint.textContent = "Ready — click CHOOSE LEVEL to select difficulty!";
          }
        }, delay);
        introLineTimers.push(tid);
      });
      elIntroVoiceHint.textContent = AudioManager.isMuted()
        ? "Sound is muted — unmute or click CHOOSE LEVEL to continue"
        : "Click Replay Voice for AI narration";
    } else {
      triggerIntroVoice(lineEls);
    }
  }

  function triggerIntroVoice(lineEls = null) {
    if (AudioManager.isMuted()) {
      elIntroVoiceHint.textContent = "Sound is muted — unmute to hear the AI narrator";
      return;
    }
    AudioManager.ensureContext();
    introVoiceTriggered = true;
    const presetInfo = AudioManager.getVoicePresetInfo();
    elIntroVoiceHint.textContent = `${presetInfo.label} narrating...`;
    const els = lineEls || elIntroLines.querySelectorAll(".intro-line");
    clearIntroTimers();
    els.forEach((el) => el.classList.remove("visible"));

    const started = AudioManager.speakIntro(
      INTRO_LINES,
      (idx) => {
        for (let i = 0; i <= idx && i < els.length; i++) {
          els[i].classList.add("visible");
        }
      },
      () => {
        elIntroVoiceHint.textContent = "Opening Level Selection...";
        introAutoAdvanceTimer = setTimeout(() => {
          if (state === "INTRO") {
            openMainMenu();
          }
        }, 1250);
      }
    );

    if (!started) {
      els.forEach((el) => el.classList.add("visible"));
      elIntroVoiceHint.textContent = "Click CHOOSE LEVEL to pick your difficulty!";
    }
  }

  function openMainMenu() {
    state = "MENU";
    AudioManager.stopIntroVoice();
    AudioManager.stopBgm();
    AudioManager.setSprinting(false);
    Cutscenes.stop();
    clearIntroTimers();
    clearInputs();

    elTitle.classList.add("hidden");
    elIntro.classList.add("hidden");
    elHud.classList.add("hidden");
    elPause.classList.add("hidden");
    elWin.classList.add("hidden");
    elLose.classList.add("hidden");
    if (btnSkipCutscene) btnSkipCutscene.classList.add("hidden");
    elMenu.classList.remove("hidden");

    // Place camera over central town plaza for nice live backdrop
    camera.x = town.worldW * 0.5;
    camera.y = town.worldH * 0.45;
  }

  // ==================== WORLD SPAWNING & RESET ====================
  function pickTicketTile(diff) {
    const candidates = town.reachableRoadTiles.filter((t) => {
      // Keep ticket a reasonable distance from player's doorstep and not directly on airport gate
      if (t.dist < 16) return false;
      if (t.col >= 40 && t.row >= 30) return false;
      if (diff.ticketMode === "accessible") {
        // Easy: accessible mid-town main roads, not extreme corners
        return t.tile === town.TILE.ROAD && t.dist >= 16 && t.dist <= 44 &&
          t.col >= 8 && t.col <= 38 && t.row >= 6 && t.row <= 31;
      }
      if (diff.ticketMode === "hard_random") {
        // Hard: can appear anywhere reachable in town (including deep corners/alleys)
        return t.dist >= 22;
      }
      // Medium: fully randomized across reachable roads
      return t.dist >= 18;
    });

    const pool = candidates.length > 0 ? candidates : town.reachableRoadTiles;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return {
      x: (chosen.col + 0.5) * TILE_SIZE,
      y: (chosen.row + 0.5) * TILE_SIZE
    };
  }

  function spawnNpcs(diff, ticketPos) {
    const result = [];
    const safeMinTileDistFromPlayer = 12; // Never spawn on top of player!
    const validTiles = town.reachableWalkTiles.filter((t) => {
      if (t.dist < safeMinTileDistFromPlayer) return false;
      // Don't spawn directly on top of the airport gate pad
      if (t.tile === town.TILE.AIRPORT_GATE) return false;
      return true;
    });

    // Shuffle copy of valid tiles and spread NPCs evenly across the town!
    const shuffled = [...validTiles].sort(() => Math.random() - 0.5);
    const chosenSpots = [];

    for (const candidate of shuffled) {
      if (chosenSpots.length >= diff.npcCount) break;
      const cx = (candidate.col + 0.5) * TILE_SIZE;
      const cy = (candidate.row + 0.5) * TILE_SIZE;

      // Ensure NPCs don't stack directly on top of each other or right on top of the ticket
      let tooClose = false;
      if (Math.hypot(cx - ticketPos.x, cy - ticketPos.y) < TILE_SIZE * 2.5) {
        tooClose = true;
      }
      for (const s of chosenSpots) {
        if (Math.hypot(cx - s.x, cy - s.y) < TILE_SIZE * 4.5) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        chosenSpots.push({ x: cx, y: cy });
      }
    }

    // Fallback if strict spacing didn't fill all slots
    let idxFallback = 0;
    while (chosenSpots.length < diff.npcCount && idxFallback < shuffled.length) {
      const c = shuffled[idxFallback++];
      chosenSpots.push({ x: (c.col + 0.5) * TILE_SIZE, y: (c.row + 0.5) * TILE_SIZE });
    }

    // Shuffle names & sprites for variety
    const names = [...NPC_NAMES].sort(() => Math.random() - 0.5);
    chosenSpots.forEach((pos, i) => {
      result.push(new GirlNPC(i, names[i % names.length], pos.x, pos.y, i % 10, diff));
    });

    return result;
  }

  function initClouds() {
    clouds = [];
    for (let i = 0; i < 7; i++) {
      clouds.push({
        x: Math.random() * town.worldW,
        y: Math.random() * town.worldH,
        w: 110 + Math.random() * 90,
        h: 44 + Math.random() * 28,
        speed: 10 + Math.random() * 10
      });
    }
  }

  function startGame(diffKey) {
    currentDiffKey = diffKey || currentDiffKey;
    currentDiff = DIFFICULTIES[currentDiffKey] || DIFFICULTIES.medium;

    AudioManager.ensureContext();
    AudioManager.stopIntroVoice();
    Cutscenes.stop();
    if (btnSkipCutscene) btnSkipCutscene.classList.add("hidden");
    clearInputs();

    // Reset all gameplay state cleanly
    elapsedTime = 0;
    hasTicket = false;
    maxPursuers = 0;
    closestCallM = Infinity;
    catcherName = "";
    catcherSpriteIndex = 0;
    noTicketCooldown = 0;
    hardRadarTimer = currentDiff.stage2RadarInterval || 0;
    sequenceTimer = 0;
    particles = [];
    floatingTexts = [];

    player = new Player(town.playerSpawn.x, town.playerSpawn.y, currentDiff);
    const ticketPos = pickTicketTile(currentDiff);
    ticket = new PlaneTicket(ticketPos.x, ticketPos.y);
    npcs = spawnNpcs(currentDiff, ticketPos);
    airplane = new EscapeAirplane(town.airportZone);

    // Prime pathfinding flow fields
    lastPlayerTileCol = -1;
    lastPlayerTileRow = -1;
    updateFlowFields(true);

    // Snap camera to player
    camera.x = player.x;
    camera.y = player.y;
    camera.shake = 0;

    // Configure HUD
    elHudDifficulty.textContent = currentDiff.label;
    elHudDifficulty.className = `badge ${currentDiff.badgeClass}`;
    elHudTicketStatus.textContent = "🎫 NO TICKET";
    elHudTicketStatus.className = "badge badge-ticket-missing";
    elHudObjective.classList.remove("stage-two");
    elHudObjectiveText.textContent = "Find the plane ticket!";
    elHudDangerPill.classList.add("hidden");
    elToast.classList.add("hidden");

    // Switch overlays
    elTitle.classList.add("hidden");
    elIntro.classList.add("hidden");
    elMenu.classList.add("hidden");
    elPause.classList.add("hidden");
    elWin.classList.add("hidden");
    elLose.classList.add("hidden");
    elHud.classList.remove("hidden");

    state = "PLAYING";
    AudioManager.setSprinting(false);
    AudioManager.setChaseIntensity(0);
    AudioManager.startBgm();

    showToast("STAGE 1: ESCAPE THIS TOWN", "Find the hidden plane ticket! Stay > 3m away!", 2600);
  }

  function togglePause() {
    if (state === "PLAYING") {
      state = "PAUSED";
      clearInputs();
      elPause.classList.remove("hidden");
      AudioManager.setSprinting(false);
      AudioManager.stopBgm();
    } else if (state === "PAUSED") {
      state = "PLAYING";
      elPause.classList.add("hidden");
      AudioManager.startBgm();
    }
  }

  // ==================== PATHFINDING UPDATE ====================
  function updateFlowFields(force = false) {
    if (!player) return;
    const pCol = Math.floor(player.x / TILE_SIZE);
    const pRow = Math.floor(player.y / TILE_SIZE);
    if (force || pCol !== lastPlayerTileCol || pRow !== lastPlayerTileRow || fieldRecalcTimer <= 0) {
      lastPlayerTileCol = pCol;
      lastPlayerTileRow = pRow;
      fieldRecalcTimer = 0.22;
      flowFields.playerField = Pathfinding.computeDistanceField(town, pCol, pRow);
      if (currentDiff.coordinateChasing) {
        const lead = Pathfinding.findLeadTile(town, player.x, player.y, player.vx, player.vy, 5);
        flowFields.interceptField = Pathfinding.computeDistanceField(town, lead.col, lead.row);
      } else {
        flowFields.interceptField = null;
      }
    }
  }

  // ==================== STAGE 2 & WIN/LOSE TRIGGERS ====================
  function onTicketCollected() {
    hasTicket = true;
    ticket.collected = true;
    AudioManager.playTicketCollect();
    camera.shake = 7;

    // Confetti celebration burst
    for (let i = 0; i < 36; i++) {
      spawnParticle(ticket.x, ticket.y, "confetti");
    }
    spawnText(player.x, player.y - 30, "+ PLANE TICKET! ✈", "#fde047", 1.8);

    // Update HUD to Stage 2
    elHudTicketStatus.textContent = "🎫 TICKET READY ✈";
    elHudTicketStatus.className = "badge badge-ticket-found";
    elHudObjective.classList.add("stage-two");
    elHudObjectiveText.textContent = "GET TO THE AIRPORT!";

    const subText = currentDiffKey === "hard"
      ? "NIGHTMARE ALERT! The whole town knows you have the ticket!"
      : "Girls are more aggressive now — run to the bottom-right airport!";
    showToast("PLANE TICKET FOUND!", subText, 3400);

    // Alert nearest N NPCs based on difficulty so Stage 2 feels thrilling right away
    const sorted = [...npcs].sort(
      (a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y)
    );
    const count = Math.min(sorted.length, currentDiff.stage2ImmediateAlerts || 0);
    for (let i = 0; i < count; i++) {
      sorted[i].triggerAlert(player.x, player.y, true, spawnParticle, spawnText);
    }
    hardRadarTimer = currentDiff.stage2RadarInterval || 0;
  }

  function triggerCapture(catcherNpc) {
    state = "CAPTURING";
    sequenceTimer = 0;
    catcherName = catcherNpc.name;
    catcherSpriteIndex = catcherNpc.spriteIndex;
    clearInputs();
    camera.shake = 10;
    AudioManager.setSprinting(false);
    AudioManager.playCapture();

    // Face each other and burst humorous hearts
    catcherNpc.facePoint(player.x, player.y);
    const shout = CAPTURE_SHOUTS[Math.floor(Math.random() * CAPTURE_SHOUTS.length)];
    spawnText(catcherNpc.x, catcherNpc.y - 34, shout, "#ff5c8a", 1.6);
    for (let i = 0; i < 28; i++) {
      spawnParticle(player.x + (Math.random() - 0.5) * 20, player.y - 10, "heart");
    }
  }

  function startLoseCutscene() {
    state = "LOSE_CUTSCENE";
    elHud.classList.add("hidden");
    if (btnSkipCutscene) btnSkipCutscene.classList.remove("hidden");
    Cutscenes.startLose(catcherSpriteIndex, catcherName);
  }

  function finishLoseEnding() {
    const funny = FUNNY_CAPTURE_MESSAGES[Math.floor(Math.random() * FUNNY_CAPTURE_MESSAGES.length)];
    showTitleScreen({
      won: false,
      headline: `YOU GOT CAUGHT BY ${(catcherName || "A TOWN GIRL").toUpperCase()}!`,
      detail: `${funny}  (${formatTime(elapsedTime)} · ${currentDiff.label})`
    });
  }

  function finishWinEnding() {
    showTitleScreen({
      won: true,
      headline: "YOU ESCAPED THIS TOWN!",
      detail: `Time: ${formatTime(elapsedTime)} · ${currentDiff.label} · Peak Pursuers: ${maxPursuers}`
    });
  }

  function triggerVictory() {
    state = "ESCAPING";
    sequenceTimer = 0;
    clearInputs();
    player.visible = false;
    camera.shake = 4;
    AudioManager.setSprinting(false);
    AudioManager.stopBgm();
    AudioManager.playTicketCollect();

    spawnText(town.airportZone.centerX, town.airportZone.centerY - 24, "VIP LOUNGE ACCESS! ✈", "#4ade80", 1.5);
    for (let i = 0; i < 40; i++) {
      spawnParticle(town.airportZone.centerX, town.airportZone.centerY, "confetti");
    }
  }

  function startWinCutscene() {
    state = "WIN_CUTSCENE";
    elHud.classList.add("hidden");
    if (btnSkipCutscene) btnSkipCutscene.classList.remove("hidden");
    Cutscenes.startWin();
  }

  // ==================== UPDATE LOOP ====================
  function update(dt) {
    totalTime += dt;

    // Title chase animation scroll & particles
    if (state === "TITLE") {
      titleScroll += 155 * dt;
      for (const p of titleParticles) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      titleParticles = titleParticles.filter((p) => p.age < p.life);
      return;
    }

    // Drift ambient clouds
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x - c.w > town.worldW) c.x = -c.w;
    }

    // Update particles & floating texts in all visible gameplay states
    particles = particles.filter((p) => p.update(dt));
    floatingTexts = floatingTexts.filter((ft) => ft.update(dt));

    if (camera.shake > 0) {
      camera.shake = Math.max(0, camera.shake - 22 * dt);
    }

    if (state === "PLAYING") {
      elapsedTime += dt;
      fieldRecalcTimer -= dt;
      if (noTicketCooldown > 0) noTicketCooldown -= dt;

      player.update(dt, input, town, spawnParticle);
      AudioManager.setSprinting(player.isSprinting);
      ticket.update(dt, spawnParticle);
      updateFlowFields(false);

      // Hard difficulty Stage 2 periodic Town Alert radar ping!
      if (hasTicket && currentDiff.stage2RadarInterval > 0) {
        hardRadarTimer -= dt;
        if (hardRadarTimer <= 0) {
          hardRadarTimer = currentDiff.stage2RadarInterval;
          const wandering = npcs
            .filter((n) => n.state === "WANDERING")
            .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
          const pingCount = Math.min(2, wandering.length);
          for (let i = 0; i < pingCount; i++) {
            wandering[i].triggerAlert(player.x, player.y, true, spawnParticle, spawnText);
          }
          if (pingCount > 0) {
            spawnText(player.x, player.y - 34, "SPOTTED ON TOWN RADAR!", "#ff5c5c", 1.3);
          }
        }
      }

      // Update all NPCs & check 3-metre capture
      let chasingCount = 0;
      let nearestPx = Infinity;
      let capturedBy = null;

      for (const npc of npcs) {
        npc.update(dt, player, town, npcs, flowFields, hasTicket, spawnParticle, spawnText);
        if (npc.state === "CHASING" || npc.state === "ALERT") {
          chasingCount++;
        }
        const d = Math.hypot(npc.x - player.x, npc.y - player.y);
        if (d < nearestPx) nearestPx = d;
        if (d <= CAPTURE_DISTANCE_PX && !capturedBy) {
          capturedBy = npc;
        }
      }

      const nearestM = nearestPx / PIXELS_PER_METRE;
      if (nearestM < closestCallM) closestCallM = nearestM;
      if (chasingCount > maxPursuers) maxPursuers = chasingCount;

      // Dynamic music intensity
      if (chasingCount > 0) {
        AudioManager.setChaseIntensity(hasTicket ? 2 : 1);
      } else {
        AudioManager.setChaseIntensity(0);
      }

      // Capture check (3 metres!)
      if (capturedBy) {
        triggerCapture(capturedBy);
        return;
      }

      // Stage 1: Ticket collection check
      if (!hasTicket && Math.hypot(player.x - ticket.x, player.y - ticket.y) < 24) {
        onTicketCollected();
      }

      // Stage 2: Airport entrance reach check
      const az = town.airportZone;
      const inAirportGate =
        player.x >= az.x - 4 &&
        player.x <= az.x + az.w + 4 &&
        player.y >= az.y - 4 &&
        player.y <= az.y + az.h + 4;

      if (inAirportGate) {
        if (hasTicket) {
          triggerVictory();
          return;
        } else if (noTicketCooldown <= 0) {
          noTicketCooldown = 2.2;
          AudioManager.playNoTicketBuzz();
          spawnText(player.x, player.y - 30, "Need the plane ticket first!", "#fde047", 1.6);
        }
      }

      // Smooth camera follow
      const followRate = 1 - Math.exp(-8.5 * dt);
      camera.x += (player.x - camera.x) * followRate;
      camera.y += (player.y - camera.y) * followRate;

      // Update HUD DOM
      updateHud(chasingCount, nearestM);
    } else if (state === "CAPTURING") {
      sequenceTimer += dt;
      if (Math.random() < 0.25) {
        spawnParticle(player.x + (Math.random() - 0.5) * 32, player.y - 12, "heart");
      }
      if (sequenceTimer >= 1.15) {
        startLoseCutscene();
      }
    } else if (state === "LOSE_CUTSCENE") {
      if (Cutscenes.isFadingToTitle()) titleScroll += 155 * dt;
      const done = Cutscenes.update(dt);
      if (done) finishLoseEnding();
    } else if (state === "ESCAPING") {
      sequenceTimer += dt;
      if (sequenceTimer >= 0.95) {
        startWinCutscene();
      }
    } else if (state === "WIN_CUTSCENE") {
      if (Cutscenes.isFadingToTitle()) titleScroll += 155 * dt;
      const done = Cutscenes.update(dt);
      if (done) finishWinEnding();
    }
  }

  function updateHud(chasingCount, nearestM) {
    elHudTimer.textContent = formatTime(elapsedTime);
    elHudChasers.textContent = String(chasingCount);
    elHudChasersPill.classList.toggle("chasing-active", chasingCount > 0);

    // Nearest threat warning when within 6.5 metres
    if (nearestM < 6.5) {
      elHudDangerPill.classList.remove("hidden");
      elHudNearestDist.textContent = `${nearestM.toFixed(1)}m`;
    } else {
      elHudDangerPill.classList.add("hidden");
    }

    // Stamina bar
    const pct = Math.max(0, Math.min(100, (player.stamina / player.staminaMax) * 100));
    elStaminaFill.style.width = `${pct.toFixed(1)}%`;
    elStaminaFill.classList.toggle("exhausted", player.exhaustedTimer > 0);
    elStaminaFill.classList.toggle("low", pct < 28 && player.exhaustedTimer <= 0);

    if (player.exhaustedTimer > 0) {
      elStaminaState.textContent = "EXHAUSTED! CATCHING BREATH...";
      elStaminaState.style.color = "#ff7b89";
    } else if (player.isSprinting) {
      elStaminaState.textContent = "SPRINTING!";
      elStaminaState.style.color = "#4ade80";
    } else {
      elStaminaState.textContent = "HOLD SHIFT TO SPRINT";
      elStaminaState.style.color = "#8cb8ff";
    }
  }

  // ==================== RENDERING ====================
  function render() {
    if (state === "TITLE") {
      renderTitleScene(ctx);
      return;
    }
    if (state === "WIN_CUTSCENE" || state === "LOSE_CUTSCENE") {
      if (Cutscenes.isFadingToTitle()) {
        renderTitleScene(ctx);
      }
      Cutscenes.render(ctx, canvas.width, canvas.height);
      return;
    }

    ctx.fillStyle = "#141926";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!town) return;

    const zoom = camera.zoom;
    const halfW = canvas.width / (2 * zoom);
    const halfH = canvas.height / (2 * zoom);

    // Clamp camera nicely inside world bounds
    let camX = Math.max(halfW, Math.min(town.worldW - halfW, camera.x));
    let camY = Math.max(halfH, Math.min(town.worldH - halfH, camera.y));
    if (town.worldW < halfW * 2) camX = town.worldW / 2;
    if (town.worldH < halfH * 2) camY = town.worldH / 2;

    const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
    const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(canvas.width / 2 + shakeX), Math.round(canvas.height / 2 + shakeY));
    ctx.scale(zoom, zoom);
    ctx.translate(-Math.round(camX), -Math.round(camY));

    // 1. Pre-rendered static town map (grass, roads, sidewalks, houses, airport)
    ctx.drawImage(town.staticCanvas, 0, 0);

    // 2. Animated environmental details
    drawAnimatedEnvironment(ctx);

    // 3. Glowing Plane Ticket
    if (ticket && !ticket.collected) {
      ticket.draw(ctx, totalTime);
    }

    // 4. Depth-sorted dynamic objects (props, NPCs, player)
    const drawList = [];
    const sprites = Sprites.getCache();

    for (const p of town.props) {
      drawList.push({
        y: p.y + 8,
        draw: () => {
          if (p.type === "tree") {
            const sway = Math.sin(totalTime * 1.8 + p.tx * 0.7) * 1.2;
            ctx.drawImage(sprites.props.trees[p.variant % sprites.props.trees.length], Math.round(p.x - 22 + sway), Math.round(p.y - 38));
          } else if (p.type === "bush") {
            ctx.drawImage(sprites.props.bush, Math.round(p.x - 17), Math.round(p.y - 22));
          } else if (p.type === "bench") {
            ctx.drawImage(sprites.props.bench, Math.round(p.x - 18), Math.round(p.y - 14));
          }
        }
      });
    }

    for (const lamp of town.streetlights) {
      drawList.push({
        y: lamp.y + 4,
        draw: () => {
          // Warm sunlit lantern glow
          const glowR = 26 + Math.sin(totalTime * 3 + lamp.tx) * 2;
          const grad = ctx.createRadialGradient(lamp.x + 5, lamp.y - 20, 2, lamp.x + 5, lamp.y - 20, glowR);
          grad.addColorStop(0, "rgba(254, 240, 138, 0.30)");
          grad.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(lamp.x + 5, lamp.y - 20, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(sprites.props.streetlight, Math.round(lamp.x - 13), Math.round(lamp.y - 40));
        }
      });
    }

    for (const npc of npcs) {
      drawList.push({
        y: npc.y,
        draw: () => npc.draw(ctx, totalTime, player, state)
      });
    }

    if (player) {
      drawList.push({
        y: player.y,
        draw: () => player.draw(ctx, totalTime, state === "CAPTURING" || state === "LOSE")
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 5. Escape Airplane on runway / sky
    if (airplane) {
      airplane.draw(ctx, totalTime);
    }

    // 6. Particles & Floating Texts
    for (const p of particles) p.draw(ctx);
    for (const ft of floatingTexts) ft.draw(ctx);

    // 7. Soft ambient drifting cloud shadows
    ctx.fillStyle = "rgba(15, 23, 42, 0.07)";
    for (const c of clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 7.5 Subtle warm afternoon sunlit atmosphere tint
    const sunGrad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    sunGrad.addColorStop(0, "rgba(255, 238, 195, 0.07)");
    sunGrad.addColorStop(0.55, "rgba(255, 255, 255, 0)");
    sunGrad.addColorStop(1, "rgba(30, 45, 90, 0.08)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 7.6 Crisp Native-DPI World Landmark Signs (YOUR HOME, TOWN AIRPORT, CENTRAL PARK, TICKET, DEPARTURES)
    drawCrispWorldSigns(ctx, camX, camY, zoom, shakeX, shakeY);

    // 8. Stage 2 Off-screen Airport Direction Indicator (when airport is off-screen)
    if (state === "PLAYING" && hasTicket) {
      drawAirportEdgePointer(ctx, camX, camY, zoom);
    }

    // 9. Red tension vignette when a girl is very close (< 5.2m)
    if (state === "PLAYING" && player) {
      let nearestPx = Infinity;
      for (const npc of npcs) {
        const d = Math.hypot(npc.x - player.x, npc.y - player.y);
        if (d < nearestPx) nearestPx = d;
      }
      const warnPx = 5.4 * PIXELS_PER_METRE;
      if (nearestPx < warnPx) {
        const intensity = Math.max(0, 1 - (nearestPx - CAPTURE_DISTANCE_PX) / (warnPx - CAPTURE_DISTANCE_PX));
        const pulse = 0.75 + Math.sin(totalTime * 14) * 0.25;
        const grad = ctx.createRadialGradient(
          canvas.width / 2, canvas.height / 2, canvas.height * 0.3,
          canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * 0.65
        );
        grad.addColorStop(0, "rgba(255, 40, 80, 0)");
        grad.addColorStop(1, `rgba(255, 35, 75, ${(0.34 * intensity * pulse).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }

    // 10. Minimap
    if (state === "PLAYING" || state === "PAUSED" || state === "CAPTURING" || state === "ESCAPING") {
      renderMinimap();
    }
  }

  function drawAnimatedEnvironment(ctx) {
    // 1. Sparkling Central Park Fountain (col 25, row 18..19) + Fluttering Park Butterflies
    const fx = 25.5 * TILE_SIZE;
    const fy = 19 * TILE_SIZE;
    const ripple = (totalTime * 18) % 16;
    ctx.strokeStyle = "rgba(224, 242, 254, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx, fy, 4 + ripple * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    // Water spray arcs
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 6; i++) {
      const a = totalTime * 3.8 + (i * Math.PI * 2) / 6;
      const r = 4 + Math.sin(totalTime * 8 + i) * 3.5;
      ctx.fillRect(Math.round(fx + Math.cos(a) * r), Math.round(fy - 5 + Math.sin(a) * r * 0.6), 2, 2);
    }

    // Fluttering colorful butterflies over Central Park
    const butterflyColors = ["#fde047", "#f472b6", "#38bdf8", "#ffffff"];
    for (let i = 0; i < 4; i++) {
      const angle = totalTime * (0.65 + i * 0.14) + i * 1.7;
      const bx = fx + Math.cos(angle) * (46 + i * 14);
      const by = fy + Math.sin(angle * 1.4) * (32 + i * 9);
      const wing = Math.abs(Math.sin(totalTime * 16 + i)) > 0.4 ? 2 : 1;
      ctx.fillStyle = butterflyColors[i];
      ctx.fillRect(Math.round(bx - wing), Math.round(by), wing, 2);
      ctx.fillRect(Math.round(bx + 1), Math.round(by), wing, 2);
    }

    // Cozy gentle chimney smoke puffs rising from roofs
    if (town.chimneys && Math.random() < 0.12) {
      const ch = town.chimneys[Math.floor(Math.random() * town.chimneys.length)];
      spawnParticle(ch.x, ch.y, "chimney_smoke");
    }

    // 2. Airport Control Tower rotating radar dish
    const tow = town.airportZone.tower;
    const rx = (tow.col + 1.5) * TILE_SIZE;
    const ry = tow.row * TILE_SIZE - 4;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2.5;
    const dishW = Math.cos(totalTime * 3) * 11;
    ctx.beginPath();
    ctx.moveTo(-dishW, 0);
    ctx.lineTo(dishW, 0);
    ctx.stroke();
    ctx.fillStyle = Math.sin(totalTime * 7) > 0 ? "#ef4444" : "#7f1d1d";
    ctx.fillRect(-2, -5, 4, 4);
    ctx.restore();

    // 2.5 Animated flapping Airport Windsock beside runway!
    const wsX = 40.5 * TILE_SIZE;
    const wsY = 35.4 * TILE_SIZE;
    ctx.fillStyle = "#475569";
    ctx.fillRect(wsX, wsY - 14, 2, 16);
    const wave = Math.sin(totalTime * 7) * 2.2;
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(wsX + 2, wsY - 14, 4, 5);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(wsX + 6, Math.round(wsY - 14 + wave * 0.4), 4, 4);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(wsX + 10, Math.round(wsY - 13 + wave), 4, 3);

    // 3. Blinking Runway Lights
    const rw = town.airportZone.runway;
    for (let c = rw.col; c < rw.col + rw.w; c += 2) {
      const blink = Math.sin(totalTime * 5 - c * 0.6) > 0;
      ctx.fillStyle = blink ? (hasTicket ? "#4ade80" : "#fde047") : "#334155";
      ctx.fillRect(c * TILE_SIZE + 14, rw.row * TILE_SIZE + 1, 4, 4);
      ctx.fillRect(c * TILE_SIZE + 14, (rw.row + rw.h) * TILE_SIZE - 5, 4, 4);
    }

    // 4. Airport Entrance Gate glowing pad frame
    const az = town.airportZone;
    const pulse = 0.55 + Math.sin(totalTime * (hasTicket ? 8 : 3)) * 0.35;
    ctx.save();
    ctx.strokeStyle = hasTicket
      ? `rgba(74, 222, 128, ${pulse})`
      : `rgba(187, 247, 208, ${pulse * 0.65})`;
    ctx.lineWidth = hasTicket ? 3 : 2;
    ctx.strokeRect(az.x + 2, az.y + 2, az.w - 4, az.h - 4);
    ctx.restore();
  }

  // ==================== CRISP HIGH-DPI IN-WORLD SIGN PLAQUES ====================
  function drawSignPlaque(ctx, sx, sy, text, opts = {}) {
    if (sx < -140 || sx > canvas.width + 140 || sy < -60 || sy > canvas.height + 60) return;

    const {
      bg = "rgba(18, 26, 46, 0.94)",
      border = "#60a5fa",
      accentTop = "rgba(255, 255, 255, 0.16)",
      textColor = "#ffffff",
      fontSize = 11,
      padX = 11,
      padY = 5,
      pointer = true,
      glow = null
    } = opts;

    ctx.save();
    ctx.font = `800 ${fontSize}px "Fredoka", "Trebuchet MS", system-ui, sans-serif`;
    const metrics = ctx.measureText(text);
    const w = Math.ceil(metrics.width) + padX * 2;
    const h = fontSize + padY * 2;
    const x = Math.round(sx - w / 2);
    const y = Math.round(sy - h / 2);

    // Optional soft glow halo
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 14;
    }

    // Drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.fillRect(x + 2, y + 3, w, h);

    // Outer dark pixel-art frame
    ctx.fillStyle = "#121521";
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.shadowBlur = 0;

    // Colored enamel border
    ctx.fillStyle = border;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

    // Main plaque fill
    ctx.fillStyle = bg;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

    // Subtle top bevel sheen
    ctx.fillStyle = accentTop;
    ctx.fillRect(x + 2, y + 2, w - 4, 3);

    // Optional crisp pointer triangle at bottom center
    if (pointer) {
      const px = Math.round(sx);
      const py = y + h + 1;
      ctx.fillStyle = "#121521";
      ctx.beginPath();
      ctx.moveTo(px - 6, py);
      ctx.lineTo(px + 6, py);
      ctx.lineTo(px, py + 7);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = border;
      ctx.beginPath();
      ctx.moveTo(px - 4, py - 1);
      ctx.lineTo(px + 4, py - 1);
      ctx.lineTo(px, py + 5);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp text with subtle dark shadow
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillText(text, Math.round(sx) + 1, Math.round(sy) + 1.5);
    ctx.fillStyle = textColor;
    ctx.fillText(text, Math.round(sx), Math.round(sy) + 0.5);
    ctx.restore();
  }

  function drawCrispWorldSigns(ctx, camX, camY, zoom, shakeX, shakeY) {
    const toScreen = (wx, wy) => ({
      x: (wx - camX) * zoom + canvas.width / 2 + shakeX,
      y: (wy - camY) * zoom + canvas.height / 2 + shakeY
    });

    // 1. YOUR HOME plaque above player's blue-roofed home
    if (town.playerHome) {
      const ph = town.playerHome;
      const pos = toScreen((ph.col + ph.w / 2) * TILE_SIZE, ph.row * TILE_SIZE - 10);
      drawSignPlaque(ctx, pos.x, pos.y, "🏠 YOUR HOME", {
        bg: "rgba(20, 42, 86, 0.94)",
        border: "#60a5fa",
        textColor: "#f0f9ff",
        fontSize: 12,
        padX: 12,
        padY: 5,
        pointer: true,
        glow: "rgba(59, 130, 246, 0.45)"
      });
    }

    // 2. CENTRAL PARK plaque above the park plaza
    if (town.parkZone) {
      const pPos = toScreen(town.parkZone.labelX, town.parkZone.labelY - 12);
      drawSignPlaque(ctx, pPos.x, pPos.y, "🌸 CENTRAL PARK", {
        bg: "rgba(22, 54, 38, 0.90)",
        border: "#6ee7b7",
        textColor: "#ecfdf5",
        fontSize: 11,
        padX: 10,
        padY: 4,
        pointer: false
      });
    }

    // 3. TOWN AIRPORT terminal plaque + DEPARTURES / ESCAPE HERE gate beacon
    const az = town.airportZone;
    const term = az.terminal;
    const termPos = toScreen(
      (term.col + term.w / 2) * TILE_SIZE,
      (term.row + 0.55) * TILE_SIZE
    );
    drawSignPlaque(ctx, termPos.x, termPos.y, "✈ TOWN AIRPORT", {
      bg: "rgba(15, 29, 44, 0.95)",
      border: hasTicket ? "#4ade80" : "#38bdf8",
      textColor: hasTicket ? "#bbf7d0" : "#e0f2fe",
      fontSize: 13,
      padX: 14,
      padY: 6,
      pointer: false,
      glow: hasTicket ? "rgba(74, 222, 128, 0.55)" : "rgba(56, 189, 248, 0.35)"
    });

    const gateBounce = hasTicket ? Math.sin(totalTime * 7) * 6 : 0;
    const gatePos = toScreen(az.centerX, az.y - 16 + gateBounce / zoom);
    if (hasTicket) {
      drawSignPlaque(ctx, gatePos.x, gatePos.y, "✈ ESCAPE HERE!", {
        bg: "rgba(20, 83, 45, 0.96)",
        border: "#86efac",
        textColor: "#ffffff",
        fontSize: 13,
        padX: 13,
        padY: 6,
        pointer: true,
        glow: "rgba(74, 222, 128, 0.75)"
      });
    } else {
      drawSignPlaque(ctx, gatePos.x, gatePos.y, "DEPARTURES GATE", {
        bg: "rgba(22, 34, 48, 0.90)",
        border: "#94a3b8",
        textColor: "#e2e8f0",
        fontSize: 10,
        padX: 9,
        padY: 4,
        pointer: true
      });
    }

    // 4. PLANE TICKET gleaming plaque (Stage 1)
    if (ticket && !ticket.collected) {
      const bob = Math.sin(totalTime * 4.5) * 4;
      const tPos = toScreen(ticket.x, ticket.y - 24 + bob);
      drawSignPlaque(ctx, tPos.x, tPos.y, "🎫 PLANE TICKET", {
        bg: "rgba(66, 38, 6, 0.95)",
        border: "#facc15",
        textColor: "#fef08a",
        fontSize: 11,
        padX: 10,
        padY: 4,
        pointer: true,
        glow: "rgba(250, 204, 21, 0.65)"
      });
    }
  }

  function drawAirportEdgePointer(ctx, camX, camY, zoom) {
    const az = town.airportZone;
    const sx = (az.centerX - camX) * zoom + canvas.width / 2;
    const sy = (az.centerY - camY) * zoom + canvas.height / 2;
    if (sx > 60 && sx < canvas.width - 60 && sy > 60 && sy < canvas.height - 60) return;

    const angle = Math.atan2(sy - canvas.height / 2, sx - canvas.width / 2);
    const pad = 64;
    const px = Math.max(pad, Math.min(canvas.width - pad, canvas.width / 2 + Math.cos(angle) * (canvas.width * 0.42)));
    const py = Math.max(96, Math.min(canvas.height - 104, canvas.height / 2 + Math.sin(angle) * (canvas.height * 0.38)));

    const arrowChar = Math.abs(Math.cos(angle)) > Math.abs(Math.sin(angle))
      ? (Math.cos(angle) > 0 ? "→" : "←")
      : (Math.sin(angle) > 0 ? "↓" : "↑");
    drawSignPlaque(ctx, px, py, `✈ AIRPORT ${arrowChar}`, {
      bg: "rgba(15, 58, 34, 0.95)",
      border: "#4ade80",
      textColor: "#dcfce7",
      fontSize: 12,
      padX: 12,
      padY: 6,
      pointer: false,
      glow: "rgba(74, 222, 128, 0.65)"
    });
  }

  function renderMinimap() {
    const s = town.miniScale;
    mctx.clearRect(0, 0, miniCanvas.width, miniCanvas.height);
    mctx.drawImage(town.minimapBase, 0, 0);

    // Airport pulsing green beacon
    const az = town.airportZone;
    const ax = (az.centerX / TILE_SIZE) * s;
    const ay = (az.centerY / TILE_SIZE) * s;
    const apPulse = 4 + Math.sin(totalTime * (hasTicket ? 8 : 3)) * (hasTicket ? 2.5 : 1);
    mctx.fillStyle = hasTicket ? "rgba(74, 222, 128, 0.35)" : "rgba(34, 197, 94, 0.2)";
    mctx.beginPath();
    mctx.arc(ax, ay, apPulse + 3, 0, Math.PI * 2);
    mctx.fill();
    mctx.fillStyle = "#22c55e";
    mctx.beginPath();
    mctx.arc(ax, ay, 3.8, 0, Math.PI * 2);
    mctx.fill();

    // Ticket (yellow pulsing dot in Stage 1)
    if (ticket && !ticket.collected) {
      const tx = (ticket.x / TILE_SIZE) * s;
      const ty = (ticket.y / TILE_SIZE) * s;
      const tPulse = 3.5 + Math.sin(totalTime * 6) * 1.4;
      mctx.fillStyle = "rgba(250, 204, 21, 0.35)";
      mctx.beginPath();
      mctx.arc(tx, ty, tPulse + 2, 0, Math.PI * 2);
      mctx.fill();
      mctx.fillStyle = "#facc15";
      mctx.beginPath();
      mctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
      mctx.fill();
    }

    // NPCs (red dots; slightly brighter/larger when chasing!)
    for (const npc of npcs) {
      const nx = (npc.x / TILE_SIZE) * s;
      const ny = (npc.y / TILE_SIZE) * s;
      const chasing = npc.state === "CHASING" || npc.state === "ALERT";
      mctx.fillStyle = chasing ? "#ff2e63" : "#ef4444";
      mctx.beginPath();
      mctx.arc(nx, ny, chasing ? 2.9 : 2.2, 0, Math.PI * 2);
      mctx.fill();
    }

    // Player (bright blue with crisp white border)
    if (player && player.visible) {
      const px = (player.x / TILE_SIZE) * s;
      const py = (player.y / TILE_SIZE) * s;
      mctx.fillStyle = "#ffffff";
      mctx.beginPath();
      mctx.arc(px, py, 4.1, 0, Math.PI * 2);
      mctx.fill();
      mctx.fillStyle = "#3b82f6";
      mctx.beginPath();
      mctx.arc(px, py, 3.0, 0, Math.PI * 2);
      mctx.fill();
    }
  }

  // ==================== INPUT & UI EVENTS ====================
  function bindEvents() {
    window.addEventListener("resize", resizeCanvas);

    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (code === "KeyW" || code === "ArrowUp") input.up = true;
      if (code === "KeyS" || code === "ArrowDown") input.down = true;
      if (code === "KeyA" || code === "ArrowLeft") input.left = true;
      if (code === "KeyD" || code === "ArrowRight") input.right = true;
      if (code === "ShiftLeft" || code === "ShiftRight") input.sprint = true;

      if (code === "Enter" || code === "Space") {
        if (state === "TITLE") {
          e.preventDefault();
          AudioManager.ensureContext();
          AudioManager.playUiClick();
          showIntroScreen(true);
          return;
        }
        if (state === "WIN_CUTSCENE") {
          e.preventDefault();
          AudioManager.playUiClick();
          finishWinEnding();
          return;
        }
        if (state === "LOSE_CUTSCENE") {
          e.preventDefault();
          AudioManager.playUiClick();
          finishLoseEnding();
          return;
        }
      }
      if (code === "Escape" || code === "KeyP") {
        if (state === "PLAYING" || state === "PAUSED") {
          togglePause();
        } else if (code === "Escape" && state === "WIN_CUTSCENE") {
          finishWinEnding();
        } else if (code === "Escape" && state === "LOSE_CUTSCENE") {
          finishLoseEnding();
        }
      }
      if (code === "KeyM") {
        AudioManager.toggleMute();
        syncAudioUI();
      }
    });

    window.addEventListener("keyup", (e) => {
      const code = e.code;
      if (code === "KeyW" || code === "ArrowUp") input.up = false;
      if (code === "KeyS" || code === "ArrowDown") input.down = false;
      if (code === "KeyA" || code === "ArrowLeft") input.left = false;
      if (code === "KeyD" || code === "ArrowRight") input.right = false;
      if (code === "ShiftLeft" || code === "ShiftRight") input.sprint = false;
    });

    window.addEventListener("blur", clearInputs);

    // Title page Start Game button -> triggers Intro with AI voice automatically!
    document.getElementById("btnTitleStart").addEventListener("click", () => {
      AudioManager.ensureContext();
      AudioManager.playUiClick();
      showIntroScreen(true);
    });

    // Intro controls
    if (btnIntroVoiceStyle) {
      btnIntroVoiceStyle.addEventListener("click", () => {
        AudioManager.ensureContext();
        AudioManager.playUiClick();
        const next = AudioManager.cycleVoicePreset();
        btnIntroVoiceStyle.textContent = next.label;
        triggerIntroVoice();
      });
    }

    document.getElementById("btnIntroVoice").addEventListener("click", () => {
      AudioManager.ensureContext();
      AudioManager.playUiClick();
      triggerIntroVoice();
    });

    document.getElementById("btnIntroSkip").addEventListener("click", () => {
      AudioManager.playUiClick();
      openMainMenu();
    });

    document.getElementById("btnStartGame").addEventListener("click", () => {
      AudioManager.ensureContext();
      AudioManager.playUiClick();
      openMainMenu();
    });

    // Difficulty cards
    document.querySelectorAll(".diff-card").forEach((card) => {
      card.addEventListener("click", () => {
        AudioManager.ensureContext();
        AudioManager.playUiClick();
        const diff = card.getAttribute("data-difficulty");
        startGame(diff);
      });
    });

    document.getElementById("btnReplayIntro").addEventListener("click", () => {
      AudioManager.ensureContext();
      AudioManager.playUiClick();
      showIntroScreen(true);
    });

    const btnBackTitle = document.getElementById("btnBackTitle");
    if (btnBackTitle) {
      btnBackTitle.addEventListener("click", () => {
        AudioManager.playUiClick();
        showTitleScreen();
      });
    }

    // Audio controls
    const handleMuteToggle = () => {
      AudioManager.ensureContext();
      AudioManager.toggleMute();
      syncAudioUI();
    };
    if (btnTitleMute) btnTitleMute.addEventListener("click", handleMuteToggle);
    btnMute.addEventListener("click", handleMuteToggle);
    btnMenuMute.addEventListener("click", handleMuteToggle);
    btnPauseMute.addEventListener("click", handleMuteToggle);

    const handleVolumeChange = (e) => {
      AudioManager.ensureContext();
      const val = Number(e.target.value) / 100;
      AudioManager.setVolume(val);
      if (val > 0 && AudioManager.isMuted()) {
        AudioManager.setMuted(false);
      }
      syncAudioUI();
    };
    volumeSlider.addEventListener("input", handleVolumeChange);
    pauseVolume.addEventListener("input", handleVolumeChange);

    if (btnSkipCutscene) {
      btnSkipCutscene.addEventListener("click", () => {
        AudioManager.playUiClick();
        if (state === "WIN_CUTSCENE") finishWinEnding();
        else if (state === "LOSE_CUTSCENE") finishLoseEnding();
      });
    }

    // Pause / Win / Lose buttons
    document.getElementById("btnPause").addEventListener("click", () => {
      AudioManager.playUiClick();
      togglePause();
    });
    document.getElementById("btnResume").addEventListener("click", () => {
      AudioManager.playUiClick();
      togglePause();
    });
    document.getElementById("btnPauseRestart").addEventListener("click", () => {
      AudioManager.playUiClick();
      startGame(currentDiffKey);
    });
    document.getElementById("btnPauseMenu").addEventListener("click", () => {
      AudioManager.playUiClick();
      openMainMenu();
    });

    document.getElementById("btnWinRestart").addEventListener("click", () => {
      AudioManager.playUiClick();
      startGame(currentDiffKey);
    });
    document.getElementById("btnWinMenu").addEventListener("click", () => {
      AudioManager.playUiClick();
      showTitleScreen();
    });

    document.getElementById("btnLoseRetry").addEventListener("click", () => {
      AudioManager.playUiClick();
      startGame(currentDiffKey);
    });
    document.getElementById("btnLoseMenu").addEventListener("click", () => {
      AudioManager.playUiClick();
      showTitleScreen();
    });
  }

  // ==================== BOOTSTRAP ====================
  let lastFrameTime = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  function init() {
    Sprites.init();
    town = TownMap.createTown();
    buildTitleDioramaAssets();
    initClouds();
    resizeCanvas();
    syncAudioUI();
    bindEvents();
    showTitleScreen();
    requestAnimationFrame(gameLoop);
  }

  init();
})();
