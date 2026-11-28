// Rich 16-Bit Pixel-Art Cinematic Ending Cutscenes:
// 1. WIN  -> Scene 1: VIP Airport Lounge (coffee -> "hope I don't get lonely" -> 3 girls spot & chase him!)
//            Scene 2: Airport Tarmac (runs & climbs plane ladder -> ladder crashes down -> plane flies off -> girls ";-;")
//            Scene 3: "YOU ESCAPED!" card slowly fading back to Main Start Page
// 2. LOSE -> Act I: Bustling Shopping Mall (exact catching girl + mountain of bags)
//            Act II: Cozy Bean & Boba Café (exact girl + iced matcha tray run)
//            Act III: Silly Wedding (Old female priest + ridiculous groom vows + bride "hehehe I'll chill!" + "IDEAL WEDDING!")
//            Act IV: 50 Years Later (wall packed with silly couple photos + Grandpa talk "ESCAPE THIS TOWN." + both crying 😭)
//            Act V: "YOU LOST" card slowly fading back to Main Start Page
window.Cutscenes = (() => {
  let active = false;
  let type = null; // "win" | "lose"
  let t = 0;
  let duration = 0;
  let catcherIdx = 0;
  let catcherName = "Chloe";

  // One-shot audio cue flags
  let cues = {};
  let fxParticles = [];

  function startWin() {
    active = true;
    type = "win";
    t = 0;
    duration = 17.8;
    cues = {};
    fxParticles = [];
    AudioManager.startLoungeMusic();
  }

  function startLose(girlSpriteIndex, girlName) {
    active = true;
    type = "lose";
    t = 0;
    duration = 42.4;
    catcherIdx = girlSpriteIndex || 0;
    catcherName = girlName || "Chloe";
    cues = {};
    fxParticles = [];
    AudioManager.startRomanceLoseMusic();
  }

  function stop() {
    active = false;
    type = null;
    fxParticles = [];
    AudioManager.stopCutsceneMusic();
    if (AudioManager.stopBgm) AudioManager.stopBgm();
  }

  function isActive() {
    return active;
  }

  // Returns true during the final slow fade-out so game.js can render the live Title Page underneath!
  function isFadingToTitle() {
    if (!active) return false;
    if (type === "win") return t >= 16.4;
    if (type === "lose") return t >= 40.8;
    return false;
  }

  function update(dt) {
    if (!active) return false;
    t += dt;

    if (type === "win") {
      if (!cues.loungeAlert && t >= 4.9) {
        cues.loungeAlert = true;
        AudioManager.stopCutsceneMusic();
        AudioManager.playAlert();
        AudioManager.setChaseIntensity(2);
        AudioManager.startBgm();
      }
      if (!cues.ladderFall && t >= 10.25) {
        cues.ladderFall = true;
        AudioManager.playLadderCrash();
      }
      if (!cues.planeTakeoff && t >= 11.4) {
        cues.planeTakeoff = true;
        AudioManager.playVictory();
      }
    } else if (type === "lose") {
      // Switch to distinct music per Act!
      if (!cues.coffeeMusic && t >= 4.0) {
        cues.coffeeMusic = true;
        AudioManager.startCutsceneTrack("coffee_intense");
      }
      if (!cues.weddingMusic && t >= 7.8) {
        cues.weddingMusic = true;
        AudioManager.startCutsceneTrack("wedding_march");
        AudioManager.playWeddingBells();
      }
      if (!cues.weddingBells && t >= 23.4) {
        cues.weddingBells = true;
        AudioManager.playWeddingBells();
      }
      if (!cues.silence50 && t >= 29.4) {
        cues.silence50 = true;
        AudioManager.stopCutsceneMusic();
      }
      if (!cues.grandpaMusic && t >= 30.8) {
        cues.grandpaMusic = true;
        AudioManager.startCutsceneTrack("grandpa_serious");
      }
      if (!cues.escapeDrop && t >= 35.4) {
        cues.escapeDrop = true;
        AudioManager.playDramaticEscapeDrop();
      }
      if (!cues.sadLost && t >= 39.2) {
        cues.sadLost = true;
        AudioManager.playSadLostChord();
      }
    }

    for (const p of fxParticles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    fxParticles = fxParticles.filter((p) => p.age < p.life);

    if (t >= duration) {
      active = false;
      return true;
    }
    return false;
  }

  // ==================== SHARED PIXEL ART HELPERS ====================
  // Supports multiline text (\n) AND locks the pointer tail directly onto the speaker's exact X coordinate!
  function drawBubble(ctx, cx, cy, text, opts = {}) {
    const {
      bg = "#ffffff",
      border = "#1e1b2e",
      textColor = "#1e1b2e",
      fontSize = 14,
      thought = false,
      pointerDir = "down",
      tailX = null,
      bold = true,
      glow = null
    } = opts;

    const lines = String(text).split("\n");
    const lineH = Math.round(fontSize * 1.32);

    ctx.save();
    ctx.font = `${bold ? "800" : "600"} ${fontSize}px "Fredoka", "Trebuchet MS", system-ui, sans-serif`;
    let maxW = 0;
    for (const ln of lines) {
      maxW = Math.max(maxW, ctx.measureText(ln).width);
    }

    const padX = 15;
    const padY = 9;
    const w = Math.ceil(maxW) + padX * 2;
    const h = lines.length * lineH + padY * 2 - 4;

    const canvasW = (ctx.canvas && ctx.canvas.width) ? ctx.canvas.width : 1280;
    const clampedCx = Math.max(w / 2 + 14, Math.min(canvasW - w / 2 - 14, cx));
    const x = Math.round(clampedCx - w / 2);
    const y = Math.round(cy - h / 2);
    const ptrX = Math.round(
      Math.max(x + 14, Math.min(x + w - 14, tailX !== null ? tailX : cx))
    );

    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 18;
    }

    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.fillRect(x + 4, y + 5, w, h);

    ctx.fillStyle = border;
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.shadowBlur = 0;

    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(x + 2, y + 2, w - 4, 4);

    if (thought) {
      ctx.fillStyle = border;
      ctx.fillRect(ptrX - 5, y + h + 6, 10, 10);
      ctx.fillStyle = bg;
      ctx.fillRect(ptrX - 3, y + h + 8, 6, 6);
      ctx.fillStyle = border;
      ctx.fillRect(ptrX - 9, y + h + 20, 7, 7);
      ctx.fillStyle = bg;
      ctx.fillRect(ptrX - 7, y + h + 22, 3, 3);
    } else if (pointerDir === "down") {
      ctx.fillStyle = border;
      ctx.beginPath();
      ctx.moveTo(ptrX - 8, y + h + 2);
      ctx.lineTo(ptrX + 8, y + h + 2);
      ctx.lineTo(ptrX, y + h + 12);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(ptrX - 5, y + h);
      ctx.lineTo(ptrX + 5, y + h);
      ctx.lineTo(ptrX, y + h + 8);
      ctx.closePath();
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = textColor;
    lines.forEach((ln, i) => {
      const ly = y + padY + lineH * (i + 0.5) - 2;
      ctx.fillText(ln, Math.round(clampedCx), Math.round(ly));
    });
    ctx.restore();
  }

  function drawFairyLights(ctx, x1, x2, y, sag, count, time, colors = ["#fef08a", "#fda4af", "#bae6fd", "#fde047"]) {
    ctx.save();
    ctx.strokeStyle = "rgba(30, 27, 46, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const f = i / 20;
      const px = x1 + (x2 - x1) * f;
      const py = y + Math.sin(f * Math.PI) * sag;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    for (let i = 1; i < count; i++) {
      const f = i / count;
      const px = Math.round(x1 + (x2 - x1) * f);
      const py = Math.round(y + Math.sin(f * Math.PI) * sag);
      const col = colors[i % colors.length];
      const pulse = 0.65 + Math.sin(time * 4 + i * 1.1) * 0.35;
      ctx.fillStyle = col;
      ctx.globalAlpha = pulse * 0.35;
      ctx.beginPath();
      ctx.arc(px, py + 3, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillRect(px - 3, py + 1, 6, 6);
    }
    ctx.restore();
  }

  function drawPottedPlant(ctx, x, y, scale = 1) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale, scale);
    ctx.fillStyle = "#1e1b2e";
    ctx.fillRect(-16, -24, 32, 26);
    ctx.fillStyle = "#c2410c";
    ctx.fillRect(-14, -22, 28, 22);
    ctx.fillStyle = "#ea580c";
    ctx.fillRect(-17, -26, 34, 7);
    ctx.fillStyle = "#166534";
    ctx.fillRect(-20, -48, 40, 24);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(-16, -56, 32, 24);
    ctx.fillRect(-24, -44, 14, 12);
    ctx.fillRect(10, -44, 14, 12);
    ctx.fillStyle = "#86efac";
    ctx.fillRect(-10, -52, 10, 8);
    ctx.fillRect(4, -48, 8, 8);
    ctx.restore();
  }

  function drawLetterbox(ctx, W, H, chapterText = "", subtitle = "") {
    const barH = Math.max(46, Math.round(H * 0.082));
    ctx.fillStyle = "#080a10";
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);

    if (chapterText) {
      ctx.fillStyle = "#fde68a";
      ctx.font = '800 13px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(chapterText, 24, barH / 2);
    }

    if (subtitle) {
      ctx.fillStyle = "#f1f5f9";
      ctx.font = '700 15px "Fredoka", "Trebuchet MS", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(subtitle, W / 2, H - barH / 2);
    }
  }

  // ==================== SCENARIO 1: WIN (2 SCENES + FADE TO TITLE) ====================
  function renderWin(ctx, W, H) {
    ctx.imageSmoothingEnabled = false;
    if (t < 8.2) {
      renderWinScene1LoungeChase(ctx, W, H, t);
    } else if (t < 15.2) {
      renderWinScene2PlaneLadder(ctx, W, H, t - 8.2);
    } else {
      renderEndCardFade(
        ctx, W, H, t - 15.2, 2.6,
        "YOU ESCAPED!",
        "#4ade80",
        "First-class flight out of town. Barely made it!"
      );
    }

    // Crisp quick cuts between Scene 1 -> Scene 2 -> End Card
    const cuts = [0.0, 8.2, 15.2];
    for (const c of cuts) {
      const dist = Math.abs(t - c);
      if (dist < 0.22) {
        ctx.fillStyle = `rgba(0, 0, 0, ${(1 - dist / 0.22).toFixed(2)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  // WIN SCENE 1: VIP Airport Lounge -> "hope I don't get lonely..." -> 3 airport girls spot & chase him!
  function renderWinScene1LoungeChase(ctx, W, H, lt) {
    const sprites = Sprites.getCache();
    const winTop = Math.round(H * 0.11);
    const winBot = Math.round(H * 0.62);
    const winH = winBot - winTop;

    // 1. Sunset Airport Skyline
    const sky = ctx.createLinearGradient(0, winTop, 0, winBot);
    sky.addColorStop(0, "#151f4a");
    sky.addColorStop(0.28, "#5b2b6b");
    sky.addColorStop(0.62, "#f06558");
    sky.addColorStop(1, "#fde293");
    ctx.fillStyle = sky;
    ctx.fillRect(0, winTop, W, winH);

    ctx.fillStyle = "#fef9c3";
    for (let i = 0; i < 14; i++) {
      const sx = (i * 197 + 40) % W;
      const sy = winTop + 14 + ((i * 53) % Math.max(30, Math.round(winH * 0.25)));
      if (Math.sin(lt * 3 + i) > -0.2) ctx.fillRect(sx, sy, 3, 3);
    }

    const sunX = W * 0.64;
    const sunY = winBot - winH * 0.27;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 14, sunX, sunY, 165);
    sunGlow.addColorStop(0, "rgba(255, 250, 215, 0.96)");
    sunGlow.addColorStop(0.38, "rgba(253, 186, 116, 0.45)");
    sunGlow.addColorStop(1, "rgba(253, 186, 116, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 165, 0, Math.PI * 2);
    ctx.fill();

    const tarmacY = winBot - Math.round(winH * 0.24);
    ctx.fillStyle = "#2b2546";
    for (let bx = 0; bx < W; bx += 46) {
      const bh = 18 + ((bx * 37) % 34);
      ctx.fillRect(bx, tarmacY - bh, 42, bh);
    }
    ctx.fillStyle = "#242a3c";
    ctx.fillRect(0, tarmacY, W, winBot - tarmacY);
    for (let rx = 18; rx < W; rx += 56) {
      ctx.fillStyle = Math.sin(lt * 5 + rx * 0.05) > 0 ? "#4ade80" : "#1e293b";
      ctx.fillRect(rx, tarmacY + 4, 5, 5);
    }

    // Outside planes
    const p1X = W * 0.14 + lt * (W * 0.09);
    const p1Alt = Math.max(0, (lt - 1.2) * 28);
    ctx.save();
    ctx.translate(Math.round(p1X), Math.round(tarmacY - 12 - p1Alt));
    ctx.rotate(lt > 1.2 ? -0.18 : 0);
    ctx.drawImage(sprites.airplane, -48, -32, 96, 64);
    ctx.restore();
    ctx.drawImage(sprites.airplane, Math.round(W * 0.62), tarmacY - 26, 74, 48);

    // Window mullions
    ctx.fillStyle = "#1c2236";
    for (let mx = Math.round(W * 0.18); mx < W; mx += Math.round(W * 0.21)) {
      ctx.fillRect(mx - 4, winTop, 8, winH);
    }

    // 2. VIP Lounge Interior
    ctx.fillStyle = "#191522";
    ctx.fillRect(0, 0, W, winTop + 6);
    ctx.fillStyle = "#d97706";
    ctx.fillRect(0, winTop + 4, W, 4);

    for (const lx of [W * 0.18, W * 0.50, W * 0.82]) {
      ctx.fillStyle = "#92400e";
      ctx.fillRect(lx - 2, winTop + 6, 4, 24);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(lx - 14, winTop + 28, 28, 10);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(lx - 8, winTop + 38, 16, 5);
    }

    ctx.fillStyle = "#361828";
    ctx.fillRect(0, winBot, W, H - winBot);
    ctx.fillStyle = "#481f35";
    for (let fx = 0; fx < W; fx += 48) {
      ctx.fillRect(fx, winBot + 8, 24, H - winBot);
    }
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, winBot - 6, W, 12);

    // VIP Bar (left) + Flight Board (right) + Gate Exit Sign (far right)
    const barX = 24;
    const barY = winBot + 24;
    const barW = Math.round(W * 0.21);
    drawBubble(ctx, barX + barW / 2, winTop + 56, "VIP LOUNGE  ·  FIRST CLASS", {
      bg: "#171321", border: "#f59e0b", textColor: "#fde68a", fontSize: 11, pointerDir: "none"
    });
    ctx.fillStyle = "#1e1b2e"; ctx.fillRect(barX - 2, barY, barW + 4, 60);
    ctx.fillStyle = "#5c2b1e"; ctx.fillRect(barX, barY + 2, barW, 56);
    ctx.fillStyle = "#f59e0b"; ctx.fillRect(barX - 4, barY - 4, barW + 8, 9);
    ctx.fillStyle = "#94a3b8"; ctx.fillRect(barX + 14, barY - 26, 26, 22);

    const boardW = Math.min(196, Math.round(W * 0.20));
    const boardX = W - boardW - 24;
    const boardY = winTop + 44;
    ctx.fillStyle = "#0f172a"; ctx.fillRect(boardX - 4, boardY - 4, boardW + 8, 84);
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2; ctx.strokeRect(boardX - 4, boardY - 4, boardW + 8, 84);
    ctx.fillStyle = "#facc15"; ctx.font = '800 10px "JetBrains Mono", monospace'; ctx.textAlign = "left";
    ctx.fillText("BOARDING  ·  GATE 01A", boardX + 8, boardY + 16);
    ctx.fillStyle = "#4ade80";
    ctx.fillText("FLIGHT TO FREEDOM  NOW", boardX + 8, boardY + 40);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("EXIT TO TARMAC  >>>", boardX + 8, boardY + 64);

    drawPottedPlant(ctx, W * 0.27, winBot + 40, 0.9);
    drawPottedPlant(ctx, W - 44, winBot + 50, 1.0);

    // Plush VIP Armchair & side table (center)
    const chairX = Math.round(W * 0.48);
    const chairY = winBot + Math.round((H - winBot) * 0.36);

    ctx.fillStyle = "#1c1317"; ctx.fillRect(chairX - 48, chairY - 62, 96, 90);
    ctx.fillStyle = "#7c2d12"; ctx.fillRect(chairX - 44, chairY - 58, 88, 82);
    ctx.fillStyle = "#9a3412"; ctx.fillRect(chairX - 36, chairY - 50, 72, 46);

    const tabX = chairX + 94;
    const tabY = chairY + 6;
    ctx.fillStyle = "#1e1b2e"; ctx.fillRect(tabX - 38, tabY - 12, 76, 14);
    ctx.fillStyle = "#b45309"; ctx.fillRect(tabX - 35, tabY - 10, 70, 10);
    ctx.fillStyle = "#78350f"; ctx.fillRect(tabX - 5, tabY, 10, 34);
    ctx.drawImage(sprites.ticket, tabX - 24, tabY - 26, 36, 26);

    // 3. ACTORS: Before 4.9s he chills; at 4.9s, 3 Airport Girls recognize him and CHASE him out to the plane!
    const spotted = lt >= 4.9;
    const chaseT = Math.max(0, lt - 5.45);
    const loungeGirls = [
      { idx: 1, baseX: barX + barW * 0.55, baseY: barY + 12, offset: 0 },
      { idx: 4, baseX: W * 0.32, baseY: chairY + 18, offset: 48 },
      { idx: 6, baseX: W * 0.22, baseY: chairY + 34, offset: 96 }
    ];

    if (!spotted) {
      // Peaceful Boy sipping coffee in chair!
      ctx.drawImage(sprites.player.right[0], chairX - 44, chairY - 86, 92, 102);
      ctx.fillStyle = "#7c2d12";
      ctx.fillRect(chairX - 48, chairY - 6, 22, 34);
      ctx.fillRect(chairX + 26, chairY - 6, 22, 34);

      const sipLift = (lt > 1.0 && lt < 2.3) ? -12 : 0;
      const mugX = chairX + 26;
      const mugY = chairY - 36 + sipLift;
      ctx.fillStyle = "#1e1b2e"; ctx.fillRect(mugX - 2, mugY - 2, 16, 16);
      ctx.fillStyle = "#f8fafc"; ctx.fillRect(mugX, mugY, 12, 12);
      ctx.fillStyle = "#78350f"; ctx.fillRect(mugX + 2, mugY + 1, 8, 3);
      if (Math.random() < 0.25) {
        fxParticles.push({ x: mugX + 6, y: mugY - 4, vx: 5, vy: -20, kind: "steam", age: 0, life: 1.0 });
      }

      // 3 Airport girls casually hanging out on left side of lounge
      loungeGirls.forEach((g) => {
        ctx.drawImage(sprites.girls[g.idx].down[0], Math.round(g.baseX - 34), Math.round(g.baseY - 76), 72, 82);
      });

      if (lt > 0.5 && lt < 2.6) {
        drawBubble(ctx, chairX + 20, chairY - 122, "Ah... peace and quiet. First class freedom.", {
          bg: "#f8fafc", border: "#2563eb", textColor: "#1e293b", fontSize: 14, thought: true, tailX: chairX
        });
      } else if (lt >= 2.7) {
        drawBubble(ctx, chairX + 36, chairY - 126, "Man... I hope I don't get lonely out there...", {
          bg: "#fefce8", border: "#d97706", textColor: "#451a03", fontSize: 15, thought: true, tailX: chairX
        });
      }
    } else {
      // SPOTTED!! Boy leaps up & sprints right off-screen toward the tarmac while 3 girls chase!
      const boyX = Math.round(chairX + chaseT * (W * 0.27));
      const boyFrame = chaseT > 0 ? Math.floor(lt * 15) % 4 : 0;
      const boyJump = chaseT === 0 ? -Math.abs(Math.sin(lt * 20)) * 12 : 0;

      // Spilled coffee mug on the floor!
      ctx.fillStyle = "#78350f";
      ctx.fillRect(chairX + 20, chairY + 26, 26, 7);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(chairX + 34, chairY + 18, 12, 10);

      // 3 Girls pop "!" and sprint right after him!
      loungeGirls.forEach((g, i) => {
        const gx = Math.round(g.baseX + chaseT * (W * 0.25) + (chaseT > 0 ? 18 : 0));
        const gy = Math.round(chairY + 10 + (i - 1) * 18);
        const gf = chaseT > 0 ? Math.floor(lt * 13 + i) % 4 : 0;
        ctx.drawImage(sprites.girls[g.idx].right[gf], gx - 42, gy - 84, 84, 96);

        // Red "!" alert badge above each girl
        ctx.fillStyle = "#ff2e63";
        ctx.fillRect(gx - 10, gy - 106, 20, 18);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px monospace";
        ctx.textAlign = "center";
        ctx.fillText("!", gx, gy - 93);
      });

      // Lead girl shouts!
      const leadG = Math.round(loungeGirls[1].baseX + chaseT * (W * 0.25));
      drawBubble(ctx, leadG, chairY - 134, "WAIT... IS THAT THE LAST BOY?! ♥", {
        bg: "#fff1f2", border: "#ff2e63", textColor: "#be123c", fontSize: 13, tailX: leadG
      });

      // Boy sprinting for his life!
      if (boyX < W + 60) {
        ctx.drawImage(sprites.player.right[boyFrame], boyX - 46, chairY - 88 + boyJump, 92, 104);
        drawBubble(ctx, boyX, chairY - 122 + boyJump, "SPOKE TOO SOON!! RUN!!", {
          bg: "#eff6ff", border: "#2563eb", textColor: "#1e3a8a", fontSize: 14, tailX: boyX
        });
      }
    }

    for (const p of fxParticles) {
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - p.age / p.life) * 0.6})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 5, 5);
    }

    drawLetterbox(
      ctx, W, H,
      "ENDING SCENE 1  ·  VIP AIRPORT LOUNGE",
      spotted ? "They recognized you at the airport!! Run for the plane!" : "Finally relaxing in first class..."
    );
  }

  // WIN SCENE 2: Tarmac sprint -> Boy climbs boarding ladder into plane -> Ladder falls -> Plane flies off -> Girls ";-;"!
  function renderWinScene2PlaneLadder(ctx, W, H, lt) {
    const sprites = Sprites.getCache();

    const runwayY = Math.round(H * 0.62);
    // 1. Vibrant Sunset Tarmac Sky & Horizon
    const sky = ctx.createLinearGradient(0, 0, 0, runwayY);
    sky.addColorStop(0, "#1d3572");
    sky.addColorStop(0.45, "#7e3b7a");
    sky.addColorStop(0.8, "#f97360");
    sky.addColorStop(1, "#fde68a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, runwayY);

    // Sunset sun & clouds
    ctx.fillStyle = "rgba(254, 240, 138, 0.85)";
    ctx.beginPath();
    ctx.arc(W * 0.78, runwayY - 76, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 224, 210, 0.45)";
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 310 + lt * 16) % (W + 200)) - 100;
      ctx.fillRect(Math.round(cx), Math.round(H * 0.16) + (i % 2) * 38, 110, 16);
    }

    // Distant Airport Terminal & Control Tower silhouette
    ctx.fillStyle = "#1f273d";
    ctx.fillRect(24, runwayY - 76, Math.round(W * 0.34), 76);
    ctx.fillStyle = "#38bdf8";
    for (let gx = 42; gx < W * 0.33; gx += 34) {
      ctx.fillRect(gx, runwayY - 56, 20, 26);
    }
    // Tower
    const tx = Math.round(W * 0.40);
    ctx.fillStyle = "#181e30";
    ctx.fillRect(tx, runwayY - 118, 28, 118);
    ctx.fillRect(tx - 12, runwayY - 138, 52, 24);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(tx - 6, runwayY - 132, 40, 10);

    // Asphalt Runway + Markings + Blinking Lights
    ctx.fillStyle = "#262d3f";
    ctx.fillRect(0, runwayY, W, H - runwayY);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(0, runwayY + 4, W, 4);
    ctx.fillStyle = "rgba(248, 250, 252, 0.65)";
    for (let rx = 30; rx < W; rx += 90) {
      ctx.fillRect(rx, runwayY + Math.round((H - runwayY) * 0.42), 48, 6);
    }
    for (let rx = 20; rx < W; rx += 64) {
      ctx.fillStyle = Math.sin(lt * 7 + rx * 0.05) > 0 ? "#4ade80" : "#334155";
      ctx.fillRect(rx, runwayY + 12, 6, 6);
    }

    // 2. THE BIG ESCAPE JET ON THE TARMAC!
    // Timeline inside Scene 2 (0..7.0s):
    // 0.0..1.4s: Boy sprints across tarmac to ladder; 3 girls chase right behind
    // 1.4..2.05s: Boy climbs UP the ladder into cabin door!
    // 2.05..3.0s: Boarding ladder TIPS OVER & CRASHES flat on tarmac! Cabin door closes!
    // 3.15..7.0s: Jet fires engines, accelerates right, and FLIES INTO THE SKY! Girls stop & show ";-;"!
    const planeBaseX = Math.round(W * 0.60);
    const planeBaseY = runwayY + 26;
    const takeoffT = Math.max(0, lt - 3.15);
    const planeX = Math.round(planeBaseX + takeoffT * takeoffT * 195 + takeoffT * 90);
    const planeLift = takeoffT > 0.7 ? (takeoffT - 0.7) * (takeoffT - 0.7) * 95 : 0;
    const planeTilt = takeoffT > 0.7 ? -Math.min(0.28, (takeoffT - 0.7) * 0.16) : 0;

    // Emit jet smoke while revving & taking off!
    if (lt >= 3.0 && planeX < W + 220 && Math.random() < 0.85) {
      fxParticles.push({
        x: planeX - 95,
        y: planeBaseY - planeLift - 16 + (Math.random() - 0.5) * 14,
        vx: -120 - Math.random() * 60,
        vy: (Math.random() - 0.5) * 24,
        kind: "smoke",
        age: 0,
        life: 0.75
      });
    }

    // Draw big detailed pixel jet (scaled 2.1x!)
    ctx.save();
    ctx.translate(planeX, Math.round(planeBaseY - planeLift));
    ctx.rotate(planeTilt);
    const vib = lt >= 2.9 ? Math.sin(lt * 60) * 1.5 : 0;
    ctx.drawImage(sprites.airplane, -124, -84 + vib, 248, 162);
    // Open cabin door rectangle while boy is boarding (closed once ladder falls!)
    if (lt < 2.25) {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-16, -24, 18, 28);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(-14, -22, 14, 24);
    }
    ctx.restore();

    // 3. BOARDING LADDER (Stands up to cabin door, then TIPS OVER & FALLS onto tarmac at lt = 2.05s!)
    const ladBaseX = planeBaseX - 42;
    const ladBaseY = planeBaseY + 24;
    const fallProg = Math.max(0, Math.min(1, (lt - 2.05) / 0.52));
    // Smooth gravity tip-over rotation (-90 degrees onto ground!)
    const fallAngle = -(fallProg * fallProg) * (Math.PI * 0.48);

    // Crash dust burst right as ladder hits the ground!
    if (lt > 2.52 && lt < 2.75 && Math.random() < 0.75) {
      fxParticles.push({
        x: ladBaseX - 55 + (Math.random() - 0.5) * 35,
        y: ladBaseY + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 70,
        vy: -25 - Math.random() * 35,
        kind: "smoke",
        age: 0,
        life: 0.55
      });
    }

    ctx.save();
    ctx.translate(ladBaseX, ladBaseY);
    ctx.rotate(fallAngle);
    // Crisp yellow & steel boarding staircase ladder (drawn vertically upward from pivot)
    ctx.fillStyle = "#475569";
    ctx.fillRect(-6, -74, 6, 74);
    ctx.fillRect(22, -74, 6, 74);
    ctx.fillStyle = "#facc15";
    for (let sy = -68; sy <= -10; sy += 11) {
      ctx.fillRect(-4, sy, 30, 4);
    }
    // Top platform & wheels
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(-8, -78, 38, 7);
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.arc(22, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. OUR BLUE BOY: Sprints across tarmac -> climbs up ladder -> disappears inside plane!
    const boyYGround = planeBaseY + 28;
    if (lt < 1.4) {
      const p = lt / 1.4;
      const bx = Math.round(W * 0.16 + p * (ladBaseX - 18 - W * 0.16));
      const bf = Math.floor(lt * 16) % 4;
      ctx.drawImage(sprites.player.right[bf], bx - 44, boyYGround - 88, 88, 98);
      drawBubble(ctx, bx, boyYGround - 118, "ALMOST THERE!!", {
        bg: "#eff6ff", border: "#2563eb", textColor: "#1e3a8a", fontSize: 13, tailX: bx
      });
    } else if (lt < 2.08) {
      // Climbing UP the ladder right into the jet cabin!
      const cp = (lt - 1.4) / 0.68;
      const bx = Math.round(ladBaseX + 12 + cp * 14);
      const by = Math.round(boyYGround - cp * 66);
      const bf = Math.floor(lt * 16) % 4;
      ctx.drawImage(sprites.player.up[bf], bx - 40, by - 82, 80, 90);
    } else if (planeX < W + 80) {
      // Boy inside the flying plane shouting goodbye!
      drawBubble(ctx, planeX + 20, Math.round(planeBaseY - planeLift - 96), "FREEDOM!! SEE YA!!", {
        bg: "#dcfce7", border: "#16a34a", textColor: "#14532d", fontSize: 15, tailX: planeX + 20
      });
    }

    // 5. THE 3 CHASING GIRLS: Race across tarmac -> skid to a stop by the fallen ladder -> look up ";-;"!
    const stopX = ladBaseX - 96;
    const girls = [
      { idx: 1, offX: 0, offY: -6 },
      { idx: 4, offX: -62, offY: 16 },
      { idx: 6, offX: -120, offY: -12 }
    ];
    girls.forEach((g, i) => {
      const runProg = Math.min(1, lt / 2.45);
      const gx = Math.round(W * 0.04 + runProg * (stopX - W * 0.04) + g.offX);
      const gy = Math.round(boyYGround + g.offY);
      const stopped = lt >= 2.45;
      const gf = stopped ? 0 : Math.floor(lt * 14 + i) % 4;
      const dir = stopped ? "right" : "right";
      ctx.drawImage(sprites.girls[g.idx][dir][gf], gx - 42, gy - 84, 84, 96);

      if (!stopped && i === 0 && lt < 2.1) {
        drawBubble(ctx, gx, gy - 116, "WAIT FOR US!! ♥", {
          bg: "#fff1f2", border: "#ff2e63", textColor: "#be123c", fontSize: 13, tailX: gx
        });
      } else if (lt >= 2.75) {
        // Girls staring up at the flying plane like ";-;" with little blue teardrops!
        drawBubble(ctx, gx, gy - 110, ";-;", {
          bg: "#e0f2fe", border: "#0284c7", textColor: "#0369a1", fontSize: 16, tailX: gx
        });
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(gx - 10, gy - 54 + ((lt * 32 + i * 7) % 14), 4, 6);
        ctx.fillRect(gx + 6, gy - 54 + ((lt * 32 + i * 7 + 5) % 14), 4, 6);
      }
    });

    // Render jet smoke & ladder crash dust
    for (const p of fxParticles) {
      const a = Math.max(0, 1 - p.age / p.life) * 0.75;
      ctx.fillStyle = `rgba(241, 245, 249, ${a.toFixed(2)})`;
      ctx.fillRect(Math.round(p.x - 6), Math.round(p.y - 6), 14, 14);
    }

    drawLetterbox(
      ctx, W, H,
      "ENDING SCENE 2  ·  RUNWAY ESCAPE",
      lt >= 3.15 ? "Ladder down, engines up — you actually escaped!" : "Climb the plane ladder before they catch up!"
    );
  }

  // ==================== SCENARIO 2: LOSE (4 ACTS + "YOU LOST" FADE TO TITLE) ====================
  function renderLose(ctx, W, H) {
    ctx.imageSmoothingEnabled = false;

    if (t < 4.0) {
      renderAct1Mall(ctx, W, H, t);
    } else if (t < 7.8) {
      renderAct2Coffee(ctx, W, H, t - 4.0);
    } else if (t < 29.4) {
      renderAct3SillyWedding(ctx, W, H, t - 7.8);
    } else if (t < 30.8) {
      render50YearsCard(ctx, W, H, t - 29.4);
    } else if (t < 39.2) {
      renderAct4GrandpaTalk(ctx, W, H, t - 30.8);
    } else {
      renderEndCardFade(
        ctx, W, H, t - 39.2, 3.2,
        "YOU LOST",
        "#ff5c8a",
        `Caught by ${catcherName} · The cycle continues...`
      );
    }

    const cuts = [0.0, 4.0, 7.8, 29.4, 30.8, 39.2];
    for (const c of cuts) {
      const dist = Math.abs(t - c);
      if (dist < 0.22) {
        ctx.fillStyle = `rgba(0, 0, 0, ${(1 - dist / 0.22).toFixed(2)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  // Smooth End Card ("YOU LOST" / "YOU ESCAPED!") that holds briefly then SLOWLY fades away to reveal the Main Start Page underneath!
  function renderEndCardFade(ctx, W, H, lt, totalDur, title, color, sub) {
    const holdDur = totalDur * 0.55;
    const fadeDur = totalDur - holdDur;
    const alpha = lt < holdDur ? 1 : Math.max(0, 1 - (lt - holdDur) / fadeDur);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#06080f";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '400 44px "Press Start 2P", monospace';
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillText(title, W / 2 + 4, H / 2 - 14);
    ctx.fillStyle = color;
    ctx.fillText(title, W / 2, H / 2 - 18);

    ctx.font = '700 17px "Fredoka", "Trebuchet MS", sans-serif';
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(sub, W / 2, H / 2 + 34);
    ctx.restore();
  }

  // ACT 1: BUSTLING PASTEL MALL
  function renderAct1Mall(ctx, W, H, lt) {
    const sprites = Sprites.getCache();
    const girlSheet = sprites.girls[catcherIdx % sprites.girls.length];
    const floorY = Math.round(H * 0.59);
    const upperY = Math.round(H * 0.23);

    const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
    wallGrad.addColorStop(0, "#e0f2fe");
    wallGrad.addColorStop(0.28, "#fdf2f8");
    wallGrad.addColorStop(1, "#fce7f3");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, floorY);

    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    for (let sx = 80; sx < W; sx += 260) {
      ctx.beginPath();
      ctx.moveTo(sx, 0); ctx.lineTo(sx + 80, 0); ctx.lineTo(sx - 20, floorY); ctx.lineTo(sx - 100, floorY);
      ctx.closePath(); ctx.fill();
    }

    ctx.fillStyle = "#f1f5f9"; ctx.fillRect(0, upperY - 8, W, 18);
    ctx.fillStyle = "#cbd5e1"; ctx.fillRect(0, upperY + 8, W, 5);
    for (let i = 0; i < 4; i++) {
      const gIdx = (catcherIdx + i + 2) % sprites.girls.length;
      const ux = ((i * 310 + lt * (i % 2 === 0 ? 22 : -18)) % (W + 80) + (W + 80)) % (W + 80) - 40;
      const uFrame = Math.floor(lt * 6 + i) % 4;
      ctx.drawImage(sprites.girls[gIdx][i % 2 === 0 ? "right" : "left"][uFrame], Math.round(ux), upperY - 46, 40, 44);
    }
    ctx.fillStyle = "rgba(186, 230, 253, 0.45)"; ctx.fillRect(0, upperY - 24, W, 18);
    ctx.fillStyle = "#f59e0b"; ctx.fillRect(0, upperY - 26, W, 4);
    drawFairyLights(ctx, 20, W - 20, upperY + 14, 18, 16, lt);

    const stores = [
      { label: "GLAM BOUTIQUE", accent: "#ec4899", sub: "SALE 50%", kind: "dresses" },
      { label: "LUXE HANDBAGS", accent: "#8b5cf6", sub: "NEW ARRIVALS", kind: "bags" },
      { label: "STAR SHOES", accent: "#f43f5e", sub: "BUY 2 GET 1", kind: "shoes" }
    ];
    const storeW = Math.round((W - 72) / 3);
    stores.forEach((st, i) => {
      const sx = 18 + i * (storeW + 18);
      const sy = upperY + 28;
      const sh = floorY - sy - 8;
      ctx.fillStyle = "#1e1b2e"; ctx.fillRect(sx - 3, sy - 3, storeW + 6, sh + 6);
      ctx.fillStyle = "#fff7fa"; ctx.fillRect(sx, sy, storeW, sh);
      for (let ax = 0; ax < storeW; ax += 16) {
        ctx.fillStyle = ((ax / 16) % 2 === 0) ? st.accent : "#ffffff";
        ctx.fillRect(sx + ax, sy, Math.min(16, storeW - ax), 22);
      }
      ctx.fillStyle = "#1e1b2e"; ctx.fillRect(sx + 16, sy + 22, storeW - 32, 22);
      ctx.fillStyle = "#fef08a"; ctx.font = '800 11px "Fredoka", sans-serif'; ctx.textAlign = "center";
      ctx.fillText(st.label, sx + storeW / 2, sy + 37);

      const wx = sx + 12, wy = sy + 48, ww = storeW - 24, wh = sh - 56;
      ctx.fillStyle = "#fef9f0"; ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 2; ctx.strokeRect(wx, wy, ww, wh);
      if (st.kind === "dresses") {
        ["#ec4899", "#facc15", "#38bdf8"].forEach((dc, m) => {
          const mx = wx + Math.round((m + 0.5) * (ww / 3));
          const my = wy + wh - 12;
          ctx.fillStyle = "#e2e8f0"; ctx.fillRect(mx - 14, my - 8, 28, 10);
          ctx.fillStyle = "#94a3b8"; ctx.fillRect(mx - 2, my - 46, 4, 38);
          ctx.fillStyle = dc; ctx.fillRect(mx - 10, my - 38, 20, 14); ctx.fillRect(mx - 15, my - 24, 30, 14);
        });
      } else if (st.kind === "bags") {
        const bagCols = ["#ec4899", "#a855f7", "#f59e0b", "#14b8a6", "#f43f5e", "#60a5fa"];
        for (let row = 0; row < 2; row++) {
          const ry = wy + Math.round(wh * (0.45 + row * 0.36));
          ctx.fillStyle = "#cbd5e1"; ctx.fillRect(wx + 8, ry, ww - 16, 4);
          for (let b = 0; b < 3; b++) {
            const bx = wx + 18 + b * Math.round((ww - 44) / 2.4);
            ctx.fillStyle = bagCols[(row * 3 + b) % bagCols.length]; ctx.fillRect(bx, ry - 16, 18, 16);
          }
        }
      } else {
        const shoeCols = ["#ef4444", "#f472b6", "#facc15", "#38bdf8", "#a855f7", "#22c55e"];
        for (let row = 0; row < 2; row++) {
          const ry = wy + Math.round(wh * (0.45 + row * 0.36));
          ctx.fillStyle = "#cbd5e1"; ctx.fillRect(wx + 8, ry, ww - 16, 4);
          for (let s = 0; s < 3; s++) {
            const sxx = wx + 16 + s * Math.round((ww - 42) / 2.4);
            ctx.fillStyle = shoeCols[(row * 3 + s) % shoeCols.length];
            ctx.fillRect(sxx, ry - 9, 18, 9); ctx.fillRect(sxx, ry - 14, 9, 6);
          }
        }
      }
      ctx.fillStyle = "#ef4444"; ctx.fillRect(wx + ww - 58, wy + 6, 52, 16);
      ctx.fillStyle = "#fef08a"; ctx.font = '800 8px monospace'; ctx.textAlign = "center";
      ctx.fillText(st.sub, wx + ww - 32, wy + 17);
    });

    const tile = 38;
    for (let y = floorY; y < H; y += tile) {
      for (let x = 0; x < W; x += tile) {
        ctx.fillStyle = ((Math.floor(x / tile) + Math.floor(y / tile)) % 2 === 0) ? "#f8fafc" : "#fbcfe8";
        ctx.fillRect(x, y, tile, tile);
      }
    }
    drawPottedPlant(ctx, 28, floorY + 12, 0.85);
    drawPottedPlant(ctx, W * 0.34, floorY + 10, 0.8);
    drawPottedPlant(ctx, W * 0.67, floorY + 10, 0.8);
    drawPottedPlant(ctx, W - 28, floorY + 12, 0.85);

    const bgShoppers = [
      { idx: (catcherIdx + 1) % 10, x: W * 0.14, y: floorY + 26, dir: "up", bag: "#facc15" },
      { idx: (catcherIdx + 3) % 10, x: W * 0.21, y: floorY + 32, dir: "right", bag: "#ec4899" },
      { idx: (catcherIdx + 5) % 10, x: W * 0.54, y: floorY + 24, dir: "up", bag: "#a855f7" },
      { idx: (catcherIdx + 6) % 10, x: W * 0.83, y: floorY + 28, dir: "left", bag: "#38bdf8" },
      { idx: (catcherIdx + 8) % 10, x: W * 0.90, y: floorY + 38, dir: "left", bag: "#f43f5e" }
    ];
    bgShoppers.forEach((s, i) => {
      const bob = Math.sin(lt * 4 + i) * 2;
      ctx.drawImage(sprites.girls[s.idx][s.dir][0], Math.round(s.x - 32), Math.round(s.y - 62 + bob), 64, 72);
      ctx.fillStyle = s.bag; ctx.fillRect(Math.round(s.x + 18), Math.round(s.y - 16 + bob), 14, 16);
    });

    const walkProgress = lt / 4.0;
    const girlX = Math.round(W * 0.36 + walkProgress * W * 0.36);
    const boyX = girlX - 156;
    const charY = floorY + Math.round((H - floorY) * 0.44);

    const gFrame = Math.floor(lt * 10) % 4;
    const gHop = -Math.abs(Math.sin(lt * 10)) * 12;
    ctx.drawImage(girlSheet.right[gFrame], girlX - 50, charY - 96 + gHop, 100, 112);

    const bFrame = Math.floor(lt * 4.5) % 4;
    const wobble = Math.sin(lt * 14) * 2.5;
    const boyDrawX = boyX + wobble;

    // Helper: draw a detailed 3D-feel pixel shopping bag actually hanging from a gripping hand!
    const drawHeldBag = (handX, handY, offsetX, dropLen, w, h, mainCol, sideCol, tissueCol, logoChar, sway) => {
      ctx.save();
      ctx.translate(Math.round(handX), Math.round(handY));
      ctx.rotate(sway);

      const bx = Math.round(offsetX - w / 2);
      const by = Math.round(dropLen);

      // Curved ribbon loop handles gripping right around his hand!
      ctx.strokeStyle = "#1e1b2e";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx + 5, by + 2);
      ctx.quadraticCurveTo(0, -5, bx + w - 8, by + 2);
      ctx.stroke();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx + 5, by + 2);
      ctx.quadraticCurveTo(0, -5, bx + w - 8, by + 2);
      ctx.stroke();

      // Fluffy ruffled tissue paper peeking out of the open top!
      ctx.fillStyle = tissueCol;
      ctx.fillRect(bx + 3, by - 5, 7, 7);
      ctx.fillRect(bx + 9, by - 7, 8, 8);
      ctx.fillRect(bx + w - 13, by - 4, 6, 6);

      // Tapered 3D bag body silhouette (dark pixel outline + front face + darker side gusset!)
      ctx.fillStyle = "#1e1b2e";
      ctx.beginPath();
      ctx.moveTo(bx - 1, by - 1);
      ctx.lineTo(bx + w + 1, by - 1);
      ctx.lineTo(bx + w + 4, by + h + 2);
      ctx.lineTo(bx - 4, by + h + 2);
      ctx.closePath();
      ctx.fill();

      // Front face of shopping bag
      ctx.fillStyle = mainCol;
      ctx.beginPath();
      ctx.moveTo(bx + 1, by + 1);
      ctx.lineTo(bx + w - 5, by + 1);
      ctx.lineTo(bx + w - 3, by + h);
      ctx.lineTo(bx - 2, by + h);
      ctx.closePath();
      ctx.fill();

      // 3D folded side gusset panel
      ctx.fillStyle = sideCol;
      ctx.beginPath();
      ctx.moveTo(bx + w - 5, by + 1);
      ctx.lineTo(bx + w - 1, by + 1);
      ctx.lineTo(bx + w + 2, by + h);
      ctx.lineTo(bx + w - 3, by + h);
      ctx.closePath();
      ctx.fill();

      // Top folded cuff rim
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.fillRect(bx + 1, by + 1, w - 6, 4);

      // Cute boutique logo emblem on bag front
      if (logoChar) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.font = "bold 9px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(logoChar, bx + (w - 4) / 2, by + h * 0.56);
      }

      ctx.restore();
    };

    // Hand positions (left trailing arm & right forward arm stretched under the heavy load!)
    const leftHandX = boyDrawX - 38;
    const leftHandY = charY - 34;
    const rightHandX = boyDrawX + 38;
    const rightHandY = charY - 34;
    const swayA = Math.sin(lt * 7.5) * 0.11;
    const swayB = -Math.sin(lt * 7.5 + 0.8) * 0.11;

    // Back-layer dangling bags (behind arms for depth!)
    drawHeldBag(leftHandX, leftHandY, -14, 10, 22, 26, "#a855f7", "#7e22ce", "#fdf4ff", "★", swayB);
    drawHeldBag(leftHandX, leftHandY, 10, 14, 24, 28, "#38bdf8", "#0284c7", "#ffffff", "♥", swayA * 0.8);
    drawHeldBag(rightHandX, rightHandY, -10, 12, 24, 28, "#facc15", "#ca8a04", "#fffbeb", "★", swayA);
    drawHeldBag(rightHandX, rightHandY, 15, 10, 22, 26, "#4ade80", "#15803d", "#f0fdf4", "✦", swayB * 0.8);

    // Draw our Blue Boy in the middle
    ctx.drawImage(sprites.player.right[bFrame], Math.round(boyDrawX - 50), charY - 94, 100, 112);

    // Outstretched strained blue hoodie arms & clenched pixel hands holding the bag handles!
    // Left arm stretching back-left
    ctx.fillStyle = "#1e1b2e";
    ctx.fillRect(Math.round(leftHandX - 4), Math.round(leftHandY - 8), 28, 13);
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(Math.round(leftHandX), Math.round(leftHandY - 6), 24, 9);
    ctx.fillStyle = "#ffd7ba"; // clenched left hand
    ctx.fillRect(Math.round(leftHandX - 5), Math.round(leftHandY - 6), 10, 10);

    // Right arm stretching forward-right
    ctx.fillStyle = "#1e1b2e";
    ctx.fillRect(Math.round(rightHandX - 24), Math.round(rightHandY - 8), 28, 13);
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(Math.round(rightHandX - 24), Math.round(rightHandY - 6), 24, 9);
    ctx.fillStyle = "#ffd7ba"; // clenched right hand
    ctx.fillRect(Math.round(rightHandX - 5), Math.round(rightHandY - 6), 10, 10);

    // Front-layer dangling designer bags hanging right from his clenched hands!
    drawHeldBag(leftHandX, leftHandY, -2, 16, 26, 30, "#ec4899", "#be185d", "#fff1f2", "♥", swayA);
    drawHeldBag(leftHandX, leftHandY, -20, 18, 22, 24, "#fb923c", "#c2410c", "#fef9c3", "✿", swayB);
    drawHeldBag(rightHandX, rightHandY, 2, 16, 26, 30, "#f43f5e", "#be123c", "#ffe4e6", "♥", swayB);
    drawHeldBag(rightHandX, rightHandY, 20, 18, 22, 24, "#f472b6", "#db2777", "#ffffff", "★", swayA);

    // Sweat drops flying from boy's forehead from the heavy weight!
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(Math.round(boyDrawX - 10), charY - 88 + ((lt * 38) % 16), 5, 7);

    if (lt < 1.8) {
      drawBubble(ctx, girlX, charY - 130, "Ooh, just 12 more stores! ♥", {
        bg: "#fff1f2", border: "#ec4899", textColor: "#9d174d", fontSize: 14, tailX: girlX
      });
    } else {
      drawBubble(ctx, boyX, charY - 130, "My arms... I can't feel my fingers...", {
        bg: "#f1f5f9", border: "#2563eb", textColor: "#1e293b", fontSize: 13, tailX: boyX
      });
    }

    drawLetterbox(ctx, W, H, `ACT I  ·  CAPTURED BY ${catcherName.toUpperCase()}`, "Step 1: Mandatory 6-hour shopping spree.");
  }

  // ACT 2: COZY BUSTLING CAFÉ
  function renderAct2Coffee(ctx, W, H, lt) {
    const sprites = Sprites.getCache();
    const girlSheet = sprites.girls[catcherIdx % sprites.girls.length];
    const floorY = Math.round(H * 0.56);

    ctx.fillStyle = "#fef3c7"; ctx.fillRect(0, 0, W, floorY);
    ctx.fillStyle = "#fde68a";
    for (let x = 0; x < W; x += 40) ctx.fillRect(x, 0, 16, floorY);
    ctx.fillStyle = "#b45309"; ctx.fillRect(0, floorY - 24, W, 24);
    drawFairyLights(ctx, 20, W - 20, Math.round(H * 0.12), 24, 18, lt);

    const winX = Math.round(W * 0.43), winY = Math.round(H * 0.17), winW = Math.round(W * 0.25), winH = floorY - winY - 38;
    ctx.fillStyle = "#451a03"; ctx.fillRect(winX - 5, winY - 5, winW + 10, winH + 10);
    ctx.fillStyle = "#bae6fd"; ctx.fillRect(winX, winY, winW, winH);
    ctx.fillStyle = "#65b75a"; ctx.fillRect(winX, winY + winH - 28, winW, 28);
    ctx.drawImage(sprites.props.trees[2], winX + 18, winY + winH - 76, 56, 66);
    ctx.drawImage(sprites.props.trees[0], winX + winW - 76, winY + winH - 76, 56, 66);
    ctx.fillStyle = "#78350f"; ctx.fillRect(winX + winW / 2 - 2, winY, 4, winH); ctx.fillRect(winX, winY + winH / 2 - 2, winW, 4);

    const barW = Math.round(W * 0.36);
    ctx.fillStyle = "#1e293b"; ctx.fillRect(24, Math.round(H * 0.15), barW - 24, 68);
    ctx.strokeStyle = "#d97706"; ctx.lineWidth = 3; ctx.strokeRect(24, Math.round(H * 0.15), barW - 24, 68);
    ctx.fillStyle = "#fef08a"; ctx.font = '800 13px "Fredoka", sans-serif'; ctx.textAlign = "center";
    ctx.fillText("BEAN & BOBA CAFÉ", 24 + (barW - 24) / 2, Math.round(H * 0.15) + 22);
    ctx.fillStyle = "#86efac"; ctx.font = '700 10px monospace';
    ctx.fillText("OAT MATCHA  $11  ·  BOBA  $9", 24 + (barW - 24) / 2, Math.round(H * 0.15) + 42);

    ctx.drawImage(sprites.girls[(catcherIdx + 2) % 10].down[0], 66, floorY - 104, 66, 74);
    ctx.drawImage(sprites.girls[(catcherIdx + 7) % 10].down[0], barW - 106, floorY - 104, 66, 74);

    ctx.fillStyle = "#5c2b16"; ctx.fillRect(14, floorY - 56, barW, 60);
    ctx.fillStyle = "#d97706"; ctx.fillRect(10, floorY - 60, barW + 8, 10);
    ctx.fillStyle = "#94a3b8"; ctx.fillRect(32, floorY - 88, 34, 28);
    const caseX = barW - 102;
    ctx.fillStyle = "rgba(224, 242, 254, 0.72)"; ctx.fillRect(caseX, floorY - 90, 96, 30);
    ctx.fillStyle = "#f59e0b"; ctx.fillRect(caseX + 8, floorY - 72, 18, 9);
    ctx.fillStyle = "#f472b6"; ctx.fillRect(caseX + 34, floorY - 74, 16, 11);
    ctx.fillStyle = "#fef08a"; ctx.fillRect(caseX + 58, floorY - 76, 16, 13);

    ctx.fillStyle = "#92400e"; ctx.fillRect(0, floorY, W, H - floorY);
    ctx.fillStyle = "#78350f";
    for (let y = floorY + 24; y < H; y += 26) ctx.fillRect(0, y, W, 3);

    const bgT1X = Math.round(W * 0.50), bgT1Y = floorY + 26;
    ctx.drawImage(sprites.girls[(catcherIdx + 4) % 10].right[0], bgT1X - 66, bgT1Y - 62, 62, 70);
    ctx.drawImage(sprites.girls[(catcherIdx + 9) % 10].left[0], bgT1X + 4, bgT1Y - 62, 62, 70);
    ctx.fillStyle = "#fffbeb"; ctx.fillRect(bgT1X - 26, bgT1Y - 16, 52, 8);
    ctx.fillStyle = "#451a03"; ctx.fillRect(bgT1X - 4, bgT1Y - 8, 8, 28);

    const bgT2X = Math.round(W * 0.88), bgT2Y = floorY + 34;
    ctx.drawImage(sprites.girls[(catcherIdx + 6) % 10].left[0], bgT2X - 10, bgT2Y - 62, 62, 70);
    ctx.fillStyle = "#fffbeb"; ctx.fillRect(bgT2X - 34, bgT2Y - 16, 40, 8);
    ctx.fillStyle = "#451a03"; ctx.fillRect(bgT2X - 18, bgT2Y - 8, 8, 28);
    drawPottedPlant(ctx, W * 0.39, floorY + 12, 0.8);
    drawPottedPlant(ctx, W - 26, floorY + 14, 0.85);

    const tableX = Math.round(W * 0.69);
    const charY = floorY + Math.round((H - floorY) * 0.45);
    const girlHeadX = tableX + 76;
    ctx.drawImage(girlSheet.left[0], tableX + 26, charY - 98, 100, 112);

    ctx.fillStyle = "#1e1b2e"; ctx.fillRect(tableX - 48, charY - 34, 96, 16);
    ctx.fillStyle = "#fff1f2"; ctx.fillRect(tableX - 45, charY - 32, 90, 12);
    ctx.fillStyle = "#f472b6";
    for (let tx = tableX - 45; tx < tableX + 40; tx += 18) ctx.fillRect(tx, charY - 32, 9, 12);
    ctx.fillStyle = "#451a03"; ctx.fillRect(tableX - 6, charY - 18, 12, 46); ctx.fillRect(tableX - 28, charY + 24, 56, 8);

    const boyX = Math.round(W * 0.24 + Math.min(1, lt / 2.5) * (W * 0.31));
    const running = lt < 2.5;
    ctx.drawImage(sprites.player.right[running ? Math.floor(lt * 12) % 4 : 0], boyX - 50, charY - 96, 100, 112);
    const trayX = boyX + 36, trayY = charY - 46 + (running ? Math.sin(lt * 18) * 3 : 0);
    ctx.fillStyle = "#cbd5e1"; ctx.fillRect(trayX - 26, trayY, 58, 6);
    ["#d97706", "#86efac", "#f9a8d4"].forEach((cc, c) => {
      const cx = trayX - 20 + c * 17;
      ctx.fillStyle = cc; ctx.fillRect(cx, trayY - 22, 12, 22);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 1, trayY - 26, 14, 5);
      ctx.fillStyle = "#16a34a"; ctx.fillRect(cx + 5, trayY - 35, 2, 11);
    });

    if (lt < 1.9) {
      drawBubble(ctx, girlHeadX, charY - 130, "Iced caramel oat matcha, extra foam! ♥", {
        bg: "#fff1f2", border: "#ec4899", textColor: "#9d174d", fontSize: 14, tailX: girlHeadX
      });
    } else {
      drawBubble(ctx, boyX, charY - 130, "Yes dear... coming right up...", {
        bg: "#f1f5f9", border: "#2563eb", textColor: "#1e293b", fontSize: 13, tailX: boyX
      });
    }

    drawLetterbox(ctx, W, H, "ACT II  ·  PERSONAL BARISTA", "Step 2: Fetch fancy iced matcha on command.");
  }

  // ACT 3: GRAND CIRCULAR AUDITORIUM ROYAL WEDDING — 3 Tiered Circular Rings of 55+ Town Girls + Escalating Matriarchal Vows!
  function renderAct3SillyWedding(ctx, W, H, lt) {
    const sprites = Sprites.getCache();
    const girlSheet = sprites.girls[catcherIdx % sprites.girls.length];
    const cx = Math.round(W / 2);
    const stageY = Math.round(H * 0.55);
    const isMarried = lt >= 15.6;
    const brideQueenCrown = lt >= 12.8;

    // 1. Grand Royal Garden Amphitheatre Backdrop
    const bgGrad = ctx.createRadialGradient(cx, stageY, 80, cx, stageY, Math.max(W, H) * 0.72);
    bgGrad.addColorStop(0, "#68bc5e");
    bgGrad.addColorStop(0.55, "#4c9a45");
    bgGrad.addColorStop(1, "#2a5d32");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Top sunlit garden sky peeking behind the outer stadium rim
    const skyH = Math.round(H * 0.16);
    const sky = ctx.createLinearGradient(0, 0, 0, skyH);
    sky.addColorStop(0, "#3b82f6");
    sky.addColorStop(1, "#bae6fd");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, skyH);

    // Framing Cherry Blossom Trees & Golden Pillars around the stadium rim
    const rimTrees = [0.04, 0.15, 0.85, 0.96];
    rimTrees.forEach((f, i) => {
      ctx.drawImage(sprites.props.trees[i % 2 === 0 ? 2 : 1], Math.round(W * f - 40), skyH - 54, 80, 94);
    });

    // 2. THREE CONCENTRIC CIRCULAR AUDITORIUM TIERS (Outer Tier 3 -> Middle Tier 2 -> Inner VIP Tier 1)
    const rxScale = Math.min(1, W / 1180);
    const ryScale = Math.min(1, H / 680);
    const tiers = [
      { rx: Math.round(520 * rxScale), ry: Math.round(270 * ryScale), count: 24, seatBg: "#e2e8f0", rim: "#cbd5e1", sprW: 44, sprH: 50 },
      { rx: Math.round(395 * rxScale), ry: Math.round(212 * ryScale), count: 18, seatBg: "#fce7f3", rim: "#f9a8d4", sprW: 50, sprH: 56 },
      { rx: Math.round(275 * rxScale), ry: Math.round(154 * ryScale), count: 12, seatBg: "#fffbeb", rim: "#fde68a", sprW: 56, sprH: 64 }
    ];

    // Draw stepped amphitheatre marble/rose ring platforms (outer to inner!)
    tiers.forEach((tier, ti) => {
      ctx.save();
      // Outer stepped wall shadow
      ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
      ctx.beginPath();
      ctx.ellipse(cx, stageY + 10, tier.rx + 28, tier.ry + 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Auditorium curved tier deck
      ctx.fillStyle = tier.seatBg;
      ctx.beginPath();
      ctx.ellipse(cx, stageY, tier.rx + 24, tier.ry + 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gold/pastel tier rim
      ctx.strokeStyle = tier.rim;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Curved seating bench arc
      ctx.strokeStyle = ti === 2 ? "#f59e0b" : "#94a3b8";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(cx, stageY, tier.rx, tier.ry, 0, Math.PI * 0.68, Math.PI * 2.32);
      ctx.stroke();
      ctx.restore();
    });

    // Inner circular royal garden floor inside Ring 1
    ctx.fillStyle = "#5fb555";
    ctx.beginPath();
    ctx.ellipse(cx, stageY, Math.round(220 * rxScale), Math.round(120 * ryScale), 0, 0, Math.PI * 2);
    ctx.fill();

    // Red & Gold Royal Carpet Aisle entering from the bottom straight into the center dais!
    ctx.fillStyle = "#be123c";
    ctx.fillRect(cx - 52, stageY + 10, 104, H - stageY);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(cx - 52, stageY + 10, 5, H - stageY);
    ctx.fillRect(cx + 47, stageY + 10, 5, H - stageY);

    // Circular Marble & Gold Wedding Dais right in the center!
    const daisRx = Math.round(145 * rxScale);
    const daisRy = Math.round(78 * ryScale);
    ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
    ctx.beginPath();
    ctx.ellipse(cx, stageY + 12, daisRx + 6, daisRy + 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.ellipse(cx, stageY + 4, daisRx, daisRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 4;
    ctx.stroke();
    // Red velvet circular rug on dais
    ctx.fillStyle = "#be123c";
    ctx.beginPath();
    ctx.ellipse(cx, stageY + 4, daisRx - 16, daisRy - 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. COLLECT ALL 54+ AMPHITHEATRE GIRL SPECTATORS & DEPTH-SORT THEM CLEANLY (Back to Front!)
    const audienceBack = [];
    const audienceFront = [];
    tiers.forEach((tier, ti) => {
      // Sweep around the entire auditorium circle EXCEPT the bottom red-carpet aisle gap (0.34*PI .. 0.66*PI)
      const startAng = Math.PI * 0.68;
      const endAng = Math.PI * 2.32;
      for (let i = 0; i < tier.count; i++) {
        const frac = i / (tier.count - 1);
        const ang = startAng + frac * (endAng - startAng);
        const gx = Math.round(cx + Math.cos(ang) * tier.rx);
        const gy = Math.round(stageY + Math.sin(ang) * tier.ry);
        if (gx < 16 || gx > W - 16 || gy < skyH - 8 || gy > H - 46) continue;

        // Skip seats right behind the floral arch pillar tops so the arch stays crisp
        if (ti === 2 && Math.abs(gx - cx) < 115 && gy < stageY - 40) continue;

        const gIdx = (catcherIdx + ti * 7 + i * 3 + 1) % sprites.girls.length;
        // Face inward toward the wedding in the center!
        let dir = "down";
        if (gy > stageY + 36) dir = "up";
        else if (gx < cx - 120) dir = "right";
        else if (gx > cx + 120) dir = "left";

        const item = { gx, gy, gIdx, dir, sprW: tier.sprW, sprH: tier.sprH, seed: ti * 31 + i };
        if (gy < stageY + 34) audienceBack.push(item);
        else audienceFront.push(item);
      }
    });

    const drawAudienceList = (list) => {
      list.sort((a, b) => a.gy - b.gy);
      for (const s of list) {
        const cheer = isMarried
          ? -Math.abs(Math.sin(lt * 11 + s.seed)) * 10
          : (lt >= 12.8 && lt < 15.6 && s.seed % 3 === 0)
            ? -Math.abs(Math.sin(lt * 8 + s.seed)) * 5
            : Math.sin(lt * 3 + s.seed) * 1.2;
        ctx.drawImage(
          sprites.girls[s.gIdx][s.dir][0],
          Math.round(s.gx - s.sprW / 2),
          Math.round(s.gy - s.sprH * 0.78 + cheer),
          s.sprW,
          s.sprH
        );
        // Cheering hearts & random paparazzi camera flashes around the amphitheatre!
        if (isMarried && s.seed % 2 === 0) {
          ctx.fillStyle = "#ff4d79";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("♥", s.gx, Math.round(s.gy - s.sprH * 0.85 + cheer));
        }
        if (Math.sin(lt * 9 + s.seed * 3.7) > 0.96) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
          ctx.beginPath();
          ctx.arc(s.gx + 8, s.gy - s.sprH * 0.5, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // Draw back-half of the circular amphitheatre crowd FIRST (behind the wedding arch!)
    drawAudienceList(audienceBack);

    // 4. GRAND FLORAL WEDDING ARCH & 3-TIER CAKE BESIDE DAIS
    const archY = stageY - 10;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, archY - 28, 98, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - 105, archY - 28, 14, 72);
    ctx.fillRect(cx + 91, archY - 28, 14, 72);
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (i / 12) * Math.PI;
      const rx = cx + Math.cos(a) * 98, ry = archY - 28 + Math.sin(a) * 98;
      ctx.fillStyle = "#22c55e"; ctx.fillRect(rx - 9, ry - 9, 18, 18);
      ctx.fillStyle = i % 2 === 0 ? "#fb7185" : "#fde047"; ctx.fillRect(rx - 5, ry - 5, 10, 10);
    }

    // Fairy light garlands draped from top rim across the grand auditorium
    drawFairyLights(ctx, 20, W - 20, skyH + 8, 22, 22, lt, ["#fef08a", "#ffffff", "#fda4af"]);

    // 5. ELDERLY FEMALE PRIEST (Center-back on the circular dais!)
    const priestX = cx;
    const priestY = stageY - 6;
    ctx.drawImage(sprites.girls[(catcherIdx + 3) % 10].down[0], priestX - 36, priestY - 72, 72, 82);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(priestX - 19, priestY - 64, 38, 14);
    ctx.fillRect(priestX - 10, priestY - 74, 20, 11);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(priestX - 6, priestY - 72, 12, 6);
    ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
    ctx.strokeRect(priestX - 12, priestY - 49, 8, 6);
    ctx.strokeRect(priestX + 3, priestY - 49, 8, 6);
    ctx.fillStyle = "#1e1b2e"; ctx.fillRect(priestX - 17, priestY - 32, 34, 30);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(priestX - 6, priestY - 32, 12, 6);
    ctx.fillStyle = "#fef08a"; ctx.fillRect(priestX - 10, priestY - 17, 20, 11);

    // 6. MAIN COUPLE ON CENTER DAIS: Groom (left) & Exact Bride (right)
    const groomX = cx - 64;
    const brideX = cx + 64;
    const coupleY = stageY + 46;

    // Groom (our Blue Boy — the ONLY boy in the entire stadium!) in tuxedo & red bowtie
    ctx.drawImage(sprites.player.right[0], groomX - 46, coupleY - 92, 92, 104);
    ctx.fillStyle = "#0f172a"; ctx.fillRect(groomX - 17, coupleY - 36, 34, 28);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(groomX - 6, coupleY - 34, 12, 20);
    ctx.fillStyle = "#ef4444"; ctx.fillRect(groomX - 8, coupleY - 32, 16, 6);

    // Sweating harder during his ridiculous endless promises!
    if (lt >= 2.2 && lt < 8.4) {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(groomX - 18, coupleY - 80 + ((lt * 40) % 16), 5, 7);
      if (lt >= 5.2) {
        ctx.fillRect(groomX + 12, coupleY - 78 + ((lt * 44 + 6) % 16), 5, 7);
      }
    }

    // Exact Bride in flowing white veil, bridal gown, bouquet + sparkling Queen Crown when declaring her rule!
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.fillRect(brideX - 32, coupleY - 82, 64, 52);
    ctx.drawImage(girlSheet.left[0], brideX - 46, coupleY - 92, 92, 104);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(brideX - 22, coupleY - 30, 44, 26);
    ctx.fillStyle = "#f472b6"; ctx.fillRect(brideX - 18, coupleY - 28, 12, 10);
    ctx.fillStyle = "#fde047"; ctx.fillRect(brideX - 12, coupleY - 32, 8, 8);
    if (brideQueenCrown) {
      // Tiny golden Queen crown pops onto her head!
      ctx.fillStyle = "#1e1b2e"; ctx.fillRect(brideX - 14, coupleY - 98, 28, 13);
      ctx.fillStyle = "#facc15"; ctx.fillRect(brideX - 12, coupleY - 94, 24, 7);
      ctx.fillRect(brideX - 12, coupleY - 98, 5, 5);
      ctx.fillRect(brideX - 3, coupleY - 100, 6, 7);
      ctx.fillRect(brideX + 7, coupleY - 98, 5, 5);
      ctx.fillStyle = "#ef4444"; ctx.fillRect(brideX - 2, coupleY - 92, 4, 4);
    }

    // Draw front-half of the circular amphitheatre crowd IN FRONT of the lower dais edges!
    drawAudienceList(audienceFront);

    // Giant celebration heart & petal/confetti storm once married!
    if (isMarried) {
      ctx.fillStyle = "#ff2e63"; ctx.font = "bold 40px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("♥", cx, coupleY - 64 + Math.sin(lt * 8) * 5);
      if (Math.random() < 0.9) {
        fxParticles.push({
          x: Math.random() * W, y: H * 0.08,
          vx: (Math.random() - 0.5) * 65, vy: 70 + Math.random() * 68,
          kind: Math.random() < 0.55 ? "petal" : "gold", age: 0, life: 2.3
        });
      }
    }
    for (const p of fxParticles) {
      ctx.fillStyle = p.kind === "petal" ? "#fda4af" : "#fde047";
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 7, 7);
    }

    // 7. GRAND ESCALATING MULTI-ROUND SILLY VOWS (21.6s — exact speaker pointer lock!)
    if (lt < 2.2) {
      drawBubble(ctx, priestX, priestY - 106, "Groom, before this entire town...\nwhat are your solemn promises?", {
        bg: "#fef9c3", border: "#78350f", textColor: "#451a03", fontSize: 14, tailX: priestX
      });
    } else if (lt < 5.2) {
      drawBubble(
        ctx, groomX - 115, coupleY - 126,
        "I'll cook every meal, clean the whole house,\nwash all dishes & fold all the laundry...",
        { bg: "#eff6ff", border: "#2563eb", textColor: "#1e3a8a", fontSize: 13, tailX: groomX }
      );
    } else if (lt < 8.2) {
      drawBubble(
        ctx, groomX - 120, coupleY - 126,
        "...work 3 jobs, earn ALL the money, raise the kids,\nAND carry 40 shopping bags without complaining!",
        { bg: "#eff6ff", border: "#2563eb", textColor: "#1e3a8a", fontSize: 13, tailX: groomX }
      );
    } else if (lt < 10.2) {
      drawBubble(ctx, priestX, priestY - 106, "Hmm, decent start. Now Bride...\nwhat do YOU promise to do?", {
        bg: "#fef9c3", border: "#78350f", textColor: "#451a03", fontSize: 14, tailX: priestX
      });
    } else if (lt < 12.8) {
      drawBubble(
        ctx, brideX + 110, coupleY - 126,
        "Hehehe... literally NOTHING!\nI'll just chill, nap & get my nails done! ♥",
        { bg: "#fff1f2", border: "#ec4899", textColor: "#9d174d", fontSize: 14, tailX: brideX }
      );
    } else if (lt < 15.6) {
      drawBubble(
        ctx, brideX + 115, coupleY - 130,
        "Oh—and I'll spend ALL his money at the mall\nwhile he brings me iced oat matcha! ♥",
        { bg: "#fff1f2", border: "#ec4899", textColor: "#9d174d", fontSize: 14, tailX: brideX, glow: "rgba(236, 72, 153, 0.35)" }
      );
    } else if (lt < 18.2) {
      drawBubble(
        ctx, priestX, priestY - 108,
        "TEARS IN MY EYES... AN IDEAL WEDDING!!\nI now pronounce you husband & QUEEN!",
        { bg: "#fef08a", border: "#b45309", textColor: "#451a03", fontSize: 15, tailX: priestX, glow: "rgba(250, 204, 21, 0.55)" }
      );
    } else {
      drawBubble(ctx, brideX + 86, coupleY - 126, "BEST DAY EVER!! ♥", {
        bg: "#fff1f2", border: "#ec4899", textColor: "#be123c", fontSize: 15, tailX: brideX
      });
      drawBubble(ctx, groomX - 88, coupleY - 122, "Somebody save my wallet...", {
        bg: "#eff6ff", border: "#2563eb", textColor: "#1e3a8a", fontSize: 13, tailX: groomX
      });
    }

    drawLetterbox(
      ctx, W, H,
      "ACT III  ·  THE ROYAL TOWN WEDDING",
      isMarried
        ? `The whole town stadium celebrates your marriage to Queen ${catcherName}!`
        : "The entire town gathered in the grand amphitheatre for these vows..."
    );
  }

  // INTERTITLE: "50 YEARS LATER..."
  function render50YearsCard(ctx, W, H, lt) {
    ctx.fillStyle = "#06070c";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = Math.min(1, lt * 2.5);
    ctx.fillStyle = "#fde68a";
    ctx.font = '800 42px "Fredoka", "Trebuchet MS", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("50 YEARS LATER...", W / 2, H / 2);
    ctx.restore();
  }

  // Helper to draw a silly framed pixel couple photo on Grandpa's memory wall!
  function drawCouplePhoto(ctx, x, y, w, h, kind, sprites) {
    const girlImg = sprites.girls[catcherIdx % sprites.girls.length].down[0];
    const boyImg = sprites.player.down[0];

    ctx.fillStyle = "#1e1b2e"; ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
    ctx.fillStyle = "#b45309"; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);

    if (kind === "wedding") {
      ctx.fillStyle = "#fef9c3"; ctx.fillRect(x, y, w, h);
      ctx.drawImage(boyImg, x + 4, y + 10, 28, 32);
      ctx.drawImage(girlImg, x + w - 32, y + 10, 28, 32);
      ctx.fillStyle = "#ff4d79"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("♥", x + w / 2, y + 14);
    } else if (kind === "mall") {
      ctx.fillStyle = "#fce7f3"; ctx.fillRect(x, y, w, h);
      ctx.drawImage(boyImg, x + 4, y + 12, 26, 30);
      ctx.fillStyle = "#facc15"; ctx.fillRect(x + 2, y + 24, 9, 10);
      ctx.fillStyle = "#ec4899"; ctx.fillRect(x + 24, y + 22, 9, 10);
      ctx.drawImage(girlImg, x + w - 30, y + 10, 26, 30);
    } else if (kind === "beach") {
      ctx.fillStyle = "#7dd3fc"; ctx.fillRect(x, y, w, h * 0.6);
      ctx.fillStyle = "#fde68a"; ctx.fillRect(x, y + h * 0.6, w, h * 0.4);
      ctx.fillStyle = "#ef4444"; ctx.fillRect(x + w - 26, y + 6, 20, 7); // beach umbrella
      ctx.drawImage(boyImg, x + 4, y + 14, 24, 28);
      ctx.drawImage(girlImg, x + w - 28, y + 14, 24, 28);
    } else if (kind === "coffee") {
      ctx.fillStyle = "#fef3c7"; ctx.fillRect(x, y, w, h);
      ctx.drawImage(boyImg, x + 4, y + 12, 26, 30);
      ctx.fillStyle = "#86efac"; ctx.fillRect(x + w / 2 - 4, y + 20, 8, 12); // giant matcha
      ctx.drawImage(girlImg, x + w - 30, y + 12, 26, 30);
    } else if (kind === "ticket") {
      ctx.fillStyle = "#1e293b"; ctx.fillRect(x, y, w, h);
      ctx.drawImage(sprites.ticket, x + Math.round((w - 36) / 2), y + Math.round((h - 26) / 2), 36, 26);
    } else if (kind === "family") {
      ctx.fillStyle = "#dcfce7"; ctx.fillRect(x, y, w, h);
      ctx.drawImage(boyImg, x + 2, y + 10, 24, 28);
      ctx.drawImage(boyImg, x + w / 2 - 9, y + 20, 18, 22); // tiny baby boy!
      ctx.drawImage(girlImg, x + w - 26, y + 10, 24, 28);
    }
  }

  // ACT 4: 50 YEARS LATER — Wall packed with silly couple photos + Grandpa's advice + BOTH crying 😭!
  function renderAct4GrandpaTalk(ctx, W, H, lt) {
    const sprites = Sprites.getCache();
    const isDrop = lt >= 4.6;

    ctx.save();
    if (isDrop) {
      const zoomAmt = 1 + Math.min(0.09, (lt - 4.6) * 0.07);
      const shakeAmt = Math.max(0, 7 - (lt - 4.6) * 6);
      ctx.translate(W / 2 + (Math.random() - 0.5) * shakeAmt, H / 2 + (Math.random() - 0.5) * shakeAmt);
      ctx.scale(zoomAmt, zoomAmt);
      ctx.translate(-W / 2, -H / 2);
    }

    const floorY = Math.round(H * 0.62);

    // 1. Striped Nostalgic Living Room Wall + Wainscoting
    ctx.fillStyle = "#463532"; ctx.fillRect(0, 0, W, floorY);
    ctx.fillStyle = "#56413d";
    for (let x = 0; x < W; x += 36) ctx.fillRect(x, 0, 14, floorY - 36);
    ctx.fillStyle = "#36231c"; ctx.fillRect(0, floorY - 38, W, 38);
    ctx.fillStyle = "#78350f"; ctx.fillRect(0, floorY - 40, W, 5);

    // 2. Cozy Stone Fireplace with Flickering Flames (Far Left)
    const fpX = Math.round(W * 0.04);
    const fpW = Math.min(126, Math.round(W * 0.12));
    ctx.fillStyle = "#475569"; ctx.fillRect(fpX, Math.round(H * 0.27), fpW, floorY - Math.round(H * 0.27));
    ctx.fillStyle = "#78350f"; ctx.fillRect(fpX - 8, Math.round(H * 0.26), fpW + 16, 12);
    // Hearth fire
    ctx.fillStyle = "#0f172a"; ctx.fillRect(fpX + 18, floorY - 62, fpW - 36, 62);
    const fH = 22 + Math.sin(lt * 16) * 5;
    ctx.fillStyle = "#ea580c"; ctx.fillRect(fpX + 26, floorY - fH - 6, fpW - 52, fH + 6);
    ctx.fillStyle = "#facc15"; ctx.fillRect(fpX + 34, floorY - fH * 0.65 - 4, fpW - 68, fH * 0.65 + 2);

    // 3. WALL PACKED WITH 6 SILLY COUPLE PICTURES!
    const galleryStart = fpX + fpW + 28;
    const row1Y = Math.round(H * 0.16);
    const row2Y = Math.round(H * 0.34);
    const colGap = Math.max(88, Math.round((W * 0.44) / 3));
    drawCouplePhoto(ctx, galleryStart, row1Y, 72, 50, "wedding", sprites);
    drawCouplePhoto(ctx, galleryStart + colGap, row1Y - 4, 70, 50, "mall", sprites);
    drawCouplePhoto(ctx, galleryStart + colGap * 2, row1Y + 2, 70, 50, "beach", sprites);
    drawCouplePhoto(ctx, galleryStart + 10, row2Y, 68, 46, "coffee", sprites);
    drawCouplePhoto(ctx, galleryStart + colGap + 4, row2Y + 4, 62, 44, "ticket", sprites);
    drawCouplePhoto(ctx, galleryStart + colGap * 2 - 4, row2Y - 2, 72, 48, "family", sprites);

    // 4. Sunlit Window looking at the Town + Tall Bookshelf (Right)
    const wx = Math.round(W * 0.63);
    const wy = Math.round(H * 0.17);
    const ww = 136, wh = 104;
    ctx.fillStyle = "#1e1b2e"; ctx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
    ctx.fillStyle = "#7dd3fc"; ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = "#65b75a"; ctx.fillRect(wx, wy + 66, ww, 38);
    ctx.fillStyle = "#dc5a4c"; ctx.fillRect(wx + 16, wy + 44, 34, 20);
    ctx.fillStyle = "#fff5e4"; ctx.fillRect(wx + 20, wy + 62, 26, 18);
    ctx.drawImage(sprites.props.trees[2], wx + 82, wy + 34, 40, 46);
    ctx.fillStyle = "#b91c1c"; ctx.fillRect(wx, wy, 12, wh); ctx.fillRect(wx + ww - 12, wy, 12, wh);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh); ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);

    // Tall Bookshelf
    const bsX = Math.round(W * 0.82), bsY = Math.round(H * 0.18), bsW = Math.min(112, Math.round(W * 0.13)), bsH = floorY - bsY;
    ctx.fillStyle = "#451a03"; ctx.fillRect(bsX, bsY, bsW, bsH);
    ctx.fillStyle = "#2d1102"; ctx.fillRect(bsX + 6, bsY + 6, bsW - 12, bsH - 12);
    const bookColors = ["#ef4444", "#3b82f6", "#22c55e", "#facc15", "#a855f7", "#f97316", "#ec4899"];
    for (let row = 0; row < 4; row++) {
      const sy = bsY + 14 + row * Math.round((bsH - 22) / 4);
      ctx.fillStyle = "#78350f"; ctx.fillRect(bsX + 6, sy + 20, bsW - 12, 5);
      for (let bx = bsX + 10; bx < bsX + bsW - 18; bx += 11) {
        ctx.fillStyle = bookColors[(row * 5 + Math.floor(bx / 11)) % bookColors.length];
        ctx.fillRect(bx, sy + 2, 8, 18);
      }
    }

    // Hardwood floor + cozy rug
    ctx.fillStyle = "#78350f"; ctx.fillRect(0, floorY, W, H - floorY);
    ctx.fillStyle = "#991b1b"; ctx.fillRect(Math.round(W * 0.21), floorY + 18, Math.round(W * 0.58), 104);
    ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 3;
    ctx.strokeRect(Math.round(W * 0.21) + 8, floorY + 26, Math.round(W * 0.58) - 16, 88);
    drawPottedPlant(ctx, W * 0.78, floorY + 16, 0.9);

    // 5. MAIN CHARACTERS: Grandpa (Aged Blue Boy) & Young Boy (Grandson!)
    const grandpaX = Math.round(W * 0.42);
    const boyX = Math.round(W * 0.58);
    const charY = floorY + 62;

    // Grandpa
    ctx.drawImage(sprites.player.right[0], grandpaX - 54, charY - 110, 108, 122);
    ctx.fillStyle = "#cbd5e1"; ctx.fillRect(grandpaX - 25, charY - 100, 50, 22);
    ctx.fillStyle = "#f1f5f9"; ctx.fillRect(grandpaX - 18, charY - 96, 36, 9);
    ctx.fillStyle = "#e2e8f0"; ctx.fillRect(grandpaX + 4, charY - 64, 17, 6); // silver mustache
    ctx.fillStyle = "#94a3b8"; ctx.fillRect(grandpaX + 4, charY - 75, 14, 4); // glasses
    ctx.fillStyle = "#92400e"; ctx.fillRect(grandpaX - 23, charY - 48, 46, 36); // cardigan
    ctx.fillStyle = "#fef3c7"; ctx.fillRect(grandpaX - 4, charY - 46, 10, 32);

    // Young Boy (Grandson in mini blue hoodie)
    ctx.drawImage(sprites.player.left[0], boyX - 36, charY - 70, 72, 80);

    // Animated pixel teardrop waterfalls when crying!
    if (lt >= 5.3) {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(boyX - 12, charY - 46 + ((lt * 42) % 16), 4, 8);
      ctx.fillRect(boyX - 4, charY - 46 + ((lt * 42 + 6) % 16), 4, 8);
    }
    if (lt >= 6.0) {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(grandpaX + 10, charY - 66 + ((lt * 40) % 18), 5, 9);
      ctx.fillRect(grandpaX + 18, charY - 66 + ((lt * 40 + 7) % 18), 5, 9);
    }

    if (isDrop) {
      const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.16, W / 2, H / 2, W * 0.65);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(0, 0, 0, 0.72)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    // 6. SEQUENTIAL EMOTIONAL/HILARIOUS DIALOGUE
    if (lt < 2.2) {
      drawBubble(ctx, boyX + 16, charY - 104, "Grandpa, what should I do with my life?", {
        bg: "#eff6ff", border: "#2563eb", textColor: "#1e3a8a", fontSize: 14, tailX: boyX
      });
    } else if (lt < 4.6) {
      drawBubble(
        ctx, grandpaX - 10, charY - 146,
        "Son, if I give you one advice...\nthe most important of them all...",
        { bg: "#fef9c3", border: "#78350f", textColor: "#451a03", fontSize: 14, tailX: grandpaX }
      );
    } else {
      // Dramatic "ESCAPE THIS TOWN." + crying emojis!
      if (lt < 6.0) {
        drawBubble(ctx, grandpaX, charY - 148, "ESCAPE THIS TOWN.", {
          bg: "#1a0a10", border: "#ef4444", textColor: "#fde047", fontSize: 22, tailX: grandpaX, glow: "rgba(239, 68, 68, 0.85)"
        });
      } else {
        // Grandpa starts crying too!
        drawBubble(ctx, grandpaX, charY - 148, "ESCAPE THIS TOWN. 😭", {
          bg: "#1a0a10", border: "#ef4444", textColor: "#fde047", fontSize: 21, tailX: grandpaX, glow: "rgba(239, 68, 68, 0.85)"
        });
      }

      if (lt >= 5.3) {
        drawBubble(ctx, boyX + 18, charY - 104, "😭", {
          bg: "#e0f2fe", border: "#0284c7", textColor: "#0f172a", fontSize: 24, tailX: boyX
        });
      }
    }

    ctx.restore();

    drawLetterbox(
      ctx, W, H,
      "ACT IV  ·  50 YEARS LATER",
      isDrop ? "The only advice that truly matters..." : "A quiet talk with Grandpa."
    );
  }

  function render(ctx, W, H) {
    if (!active) return;
    if (type === "win") {
      renderWin(ctx, W, H);
    } else if (type === "lose") {
      renderLose(ctx, W, H);
    }
  }

  return {
    startWin,
    startLose,
    stop,
    isActive,
    isFadingToTitle,
    update,
    render
  };
})();
