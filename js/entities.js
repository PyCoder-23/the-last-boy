// Player, Girl NPC AI, Ticket, Particles, Floating Text, and Escape Airplane
window.Entities = (() => {
  const { TILE_SIZE, PIXELS_PER_METRE, CAPTURE_DISTANCE_PX } = GameConfig;

  // ==================== PLAYER ====================
  class Player {
    constructor(x, y, diff) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.radius = 9.5;
      this.dir = "down";
      this.animTimer = 0;
      this.animFrame = 0;
      this.isMoving = false;
      this.isSprinting = false;

      this.diff = diff;
      this.stamina = diff.staminaMax;
      this.staminaMax = diff.staminaMax;
      this.exhaustedTimer = 0;
      this.dustTimer = 0;
      this.sweatTimer = 0;
      this.visible = true;
      this.dizzyAngle = 0;
    }

    update(dt, input, town, spawnParticle) {
      let ix = 0;
      let iy = 0;
      if (input.left) ix -= 1;
      if (input.right) ix += 1;
      if (input.up) iy -= 1;
      if (input.down) iy += 1;

      this.isMoving = ix !== 0 || iy !== 0;

      // Stamina & Sprint logic
      if (this.exhaustedTimer > 0) {
        this.exhaustedTimer -= dt;
      }

      const wantsSprint = input.sprint && this.isMoving && this.exhaustedTimer <= 0 && this.stamina > 1;
      if (wantsSprint) {
        this.isSprinting = true;
        this.stamina = Math.max(0, this.stamina - this.diff.staminaDrain * dt);
        if (this.stamina <= 0.1) {
          this.stamina = 0;
          this.isSprinting = false;
          this.exhaustedTimer = this.diff.staminaExhaustCooldown;
        }
      } else {
        this.isSprinting = false;
        const regenMult = this.isMoving ? 1.0 : 1.35;
        this.stamina = Math.min(this.staminaMax, this.stamina + this.diff.staminaRegen * regenMult * dt);
      }

      if (!this.isMoving) {
        this.vx = 0;
        this.vy = 0;
        this.animFrame = 0;
        this.animTimer = 0;
        return;
      }

      // Normalize diagonal input
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;

      // Update facing direction
      if (Math.abs(ix) > Math.abs(iy)) {
        this.dir = ix < 0 ? "left" : "right";
      } else {
        this.dir = iy < 0 ? "up" : "down";
      }

      const speed = this.isSprinting ? this.diff.playerSprintSpeed : this.diff.playerWalkSpeed;
      const moveX = ix * speed * dt;
      const moveY = iy * speed * dt;

      const prevX = this.x;
      const prevY = this.y;

      // Smooth axis-separated movement with corner sliding!
      this.moveWithCornerSlide(moveX, moveY, town);

      this.vx = (this.x - prevX) / Math.max(0.001, dt);
      this.vy = (this.y - prevY) / Math.max(0.001, dt);

      // Walk/sprint animation
      this.animTimer += dt * (this.isSprinting ? 12 : 7.5);
      this.animFrame = Math.floor(this.animTimer) % 4;

      // Footsteps (when walking) & sprint dust puffs (HUSS loop handles sprint audio!)
      if (Math.hypot(this.vx, this.vy) > 15) {
        if (!this.isSprinting) {
          AudioManager.playFootstep(false, dt);
        } else {
          this.dustTimer -= dt;
          if (this.dustTimer <= 0) {
            this.dustTimer = 0.11;
            spawnParticle(this.x + (Math.random() - 0.5) * 6, this.y + 8, "dust");
          }
        }
      }

      if (this.exhaustedTimer > 0) {
        this.sweatTimer -= dt;
        if (this.sweatTimer <= 0) {
          this.sweatTimer = 0.25;
          spawnParticle(this.x + (Math.random() - 0.5) * 10, this.y - 14, "sweat");
        }
      }
    }

    moveWithCornerSlide(dx, dy, town) {
      const nudgeMax = 11;

      // Attempt X movement
      if (dx !== 0) {
        if (!town.collidesCircle(this.x + dx, this.y, this.radius)) {
          this.x += dx;
        } else if (Math.abs(dy) < 0.01) {
          // Corner slide vertically if near an open alley/corner
          for (let offset = 2; offset <= nudgeMax; offset += 2) {
            if (!town.collidesCircle(this.x + dx, this.y - offset, this.radius)) {
              this.y -= Math.min(Math.abs(dx) * 0.85, offset);
              break;
            }
            if (!town.collidesCircle(this.x + dx, this.y + offset, this.radius)) {
              this.y += Math.min(Math.abs(dx) * 0.85, offset);
              break;
            }
          }
        }
      }

      // Attempt Y movement
      if (dy !== 0) {
        if (!town.collidesCircle(this.x, this.y + dy, this.radius)) {
          this.y += dy;
        } else if (Math.abs(dx) < 0.01) {
          // Corner slide horizontally if near an open alley/corner
          for (let offset = 2; offset <= nudgeMax; offset += 2) {
            if (!town.collidesCircle(this.x - offset, this.y + dy, this.radius)) {
              this.x -= Math.min(Math.abs(dy) * 0.85, offset);
              break;
            }
            if (!town.collidesCircle(this.x + offset, this.y + dy, this.radius)) {
              this.x += Math.min(Math.abs(dy) * 0.85, offset);
              break;
            }
          }
        }
      }
    }

    draw(ctx, time, isCaught = false) {
      if (!this.visible) return;
      const sheet = Sprites.getCache().player;
      const frame = sheet[this.dir][this.animFrame];

      ctx.save();
      ctx.translate(Math.round(this.x), Math.round(this.y));

      if (isCaught) {
        // Comedic wobble/spin while caught
        const wobble = Math.sin(time * 24) * 0.22;
        ctx.rotate(wobble);
      }

      ctx.drawImage(frame, -18, -28);

      // Cute dizzy stars when captured
      if (isCaught) {
        for (let i = 0; i < 3; i++) {
          const a = time * 6 + (i * Math.PI * 2) / 3;
          const sx = Math.cos(a) * 14;
          const sy = -28 + Math.sin(a) * 5;
          ctx.fillStyle = "#fde047";
          ctx.fillRect(sx - 2, sy - 2, 4, 4);
        }
      }
      ctx.restore();
    }
  }

  // ==================== GIRL NPC AI ====================
  class GirlNPC {
    constructor(id, name, x, y, spriteIndex, diff) {
      this.id = id;
      this.name = name;
      this.x = x;
      this.y = y;
      this.radius = 9.0;
      this.spriteIndex = spriteIndex;
      this.diff = diff;

      // Distinct personality speed & pathing bias so girls never move identically
      this.speedFactor = 0.91 + Math.random() * 0.18;
      this.flankBias = id % 2 === 0 ? 1 : -1;
      this.role = id % 3 === 0 ? "interceptor" : "pursuer";

      this.state = "WANDERING"; // "WANDERING" | "ALERT" | "CHASING"
      this.dir = ["down", "up", "left", "right"][id % 4];
      this.animTimer = Math.random() * 4;
      this.animFrame = 0;

      // Wandering navigation
      this.wanderTarget = null;
      this.lastTileCol = Math.floor(x / TILE_SIZE);
      this.lastTileRow = Math.floor(y / TILE_SIZE);
      this.wanderPauseTimer = Math.random() * 0.6;
      this.lastDirVec = { dx: 0, dy: 0 };

      // Alert & Chase timers
      this.alertTimer = 0;
      this.alertBubbleTimer = 0;
      this.questionTimer = 0;
      this.chaseMemoryTimer = 0;
      this.shoutCooldown = 0;
      this.heartTrailTimer = 0;

      // Anti-stuck tracker
      this.stuckCheckTimer = 0.45;
      this.stuckOriginX = x;
      this.stuckOriginY = y;
    }

    triggerAlert(playerX, playerY, isSocial = false, spawnParticle, spawnText) {
      if (this.state === "CHASING" || this.state === "ALERT") return;
      this.state = "ALERT";
      this.alertTimer = isSocial
        ? this.diff.alertReactionTime * 0.7
        : this.diff.alertReactionTime;
      this.alertBubbleTimer = 1.1;
      this.chaseMemoryTimer = this.diff.chaseMemorySec;
      this.facePoint(playerX, playerY);

      if (isSocial) {
        AudioManager.playGroupAlert();
      } else {
        AudioManager.playAlert();
      }
      spawnParticle(this.x, this.y - 18, "alert_ring");
      spawnText(this.x, this.y - 28, isSocial ? "♥!" : "!", "#ff4d79");
    }

    facePoint(tx, ty) {
      const dx = tx - this.x;
      const dy = ty - this.y;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.dir = dx < 0 ? "left" : "right";
      } else {
        this.dir = dy < 0 ? "up" : "down";
      }
    }

    update(dt, player, town, allNpcs, fields, stage2Active, spawnParticle, spawnText) {
      if (this.alertBubbleTimer > 0) this.alertBubbleTimer -= dt;
      if (this.questionTimer > 0) this.questionTimer -= dt;
      if (this.shoutCooldown > 0) this.shoutCooldown -= dt;

      const dxP = player.x - this.x;
      const dyP = player.y - this.y;
      const distToPlayer = Math.hypot(dxP, dyP);

      const detectMult = stage2Active ? this.diff.stage2DetectMult : 1.0;
      const speedMult = stage2Active ? this.diff.stage2SpeedMult : 1.0;

      const detectPx = this.diff.detectRadiusM * PIXELS_PER_METRE * detectMult;
      const hearPx = this.diff.sprintHearingRadiusM * PIXELS_PER_METRE * detectMult;
      const losePx = this.diff.loseInterestRadiusM * PIXELS_PER_METRE * (stage2Active ? 1.25 : 1.0);
      const shoutPx = this.diff.shoutRadiusM * PIXELS_PER_METRE;

      // Detection checks
      let canSeePlayer = false;
      if (distToPlayer <= detectPx) {
        canSeePlayer = Pathfinding.hasLineOfSight(town, this.x, this.y, player.x, player.y);
      }
      const canHearSprint = player.isSprinting && distToPlayer <= hearPx;

      // State transitions
      if (this.state === "WANDERING") {
        if (canSeePlayer || canHearSprint) {
          this.triggerAlert(player.x, player.y, false, spawnParticle, spawnText);
          this.alertNearby(allNpcs, shoutPx, player.x, player.y, spawnParticle, spawnText);
        } else if (this.diff.canJoinExistingChase) {
          // Join nearby active chase!
          for (const other of allNpcs) {
            if (other !== this && other.state === "CHASING") {
              const dOther = Math.hypot(other.x - this.x, other.y - this.y);
              if (dOther <= shoutPx * 0.72) {
                this.triggerAlert(player.x, player.y, true, spawnParticle, spawnText);
                break;
              }
            }
          }
        }
      } else if (this.state === "ALERT") {
        this.facePoint(player.x, player.y);
        this.alertTimer -= dt;
        this.animFrame = 0;
        if (this.alertTimer <= 0) {
          this.state = "CHASING";
          this.chaseMemoryTimer = this.diff.chaseMemorySec;
          this.alertNearby(allNpcs, shoutPx, player.x, player.y, spawnParticle, spawnText);
        }
        return;
      } else if (this.state === "CHASING") {
        if (canSeePlayer || canHearSprint || distToPlayer < detectPx * 0.7) {
          this.chaseMemoryTimer = this.diff.chaseMemorySec;
          // Periodically shout to pull nearby girls into the chase
          if (this.shoutCooldown <= 0 && this.diff.shoutRadiusM > 0) {
            this.shoutCooldown = 2.6;
            this.alertNearby(allNpcs, shoutPx * 0.85, player.x, player.y, spawnParticle, spawnText);
          }
        } else if (distToPlayer > losePx || !canSeePlayer) {
          const decay = distToPlayer > losePx ? 1.5 : 0.75;
          this.chaseMemoryTimer -= dt * decay;
          if (this.chaseMemoryTimer <= 0 && distToPlayer > detectPx * 1.1) {
            this.state = "WANDERING";
            this.wanderTarget = null;
            this.questionTimer = 1.2;
            spawnText(this.x, this.y - 26, "?", "#fde047");
            return;
          }
        }
      }

      // Movement by state
      if (this.state === "WANDERING") {
        this.updateWandering(dt, town, speedMult);
      } else if (this.state === "CHASING") {
        this.updateChasing(dt, player, town, allNpcs, fields, speedMult, spawnParticle);
      }

      // Anti-stuck safeguard
      this.stuckCheckTimer -= dt;
      if (this.stuckCheckTimer <= 0) {
        this.stuckCheckTimer = 0.45;
        const moved = Math.hypot(this.x - this.stuckOriginX, this.y - this.stuckOriginY);
        if (moved < 5 && this.wanderPauseTimer <= 0) {
          // Gently recenter toward current tile center to clear any snag
          const tc = Math.floor(this.x / TILE_SIZE);
          const tr = Math.floor(this.y / TILE_SIZE);
          if (!town.isSolidTile(tc, tr)) {
            const cx = (tc + 0.5) * TILE_SIZE;
            const cy = (tr + 0.5) * TILE_SIZE;
            this.x += (cx - this.x) * 0.45;
            this.y += (cy - this.y) * 0.45;
          }
          this.wanderTarget = null;
        }
        this.stuckOriginX = this.x;
        this.stuckOriginY = this.y;
      }
    }

    alertNearby(allNpcs, shoutPx, playerX, playerY, spawnParticle, spawnText) {
      for (const other of allNpcs) {
        if (other === this || other.state !== "WANDERING") continue;
        const d = Math.hypot(other.x - this.x, other.y - this.y);
        if (d <= shoutPx) {
          other.triggerAlert(playerX, playerY, true, spawnParticle, spawnText);
        }
      }
    }

    updateWandering(dt, town, speedMult) {
      if (this.wanderPauseTimer > 0) {
        this.wanderPauseTimer -= dt;
        this.animFrame = 0;
        return;
      }

      const curCol = Math.floor(this.x / TILE_SIZE);
      const curRow = Math.floor(this.y / TILE_SIZE);

      if (!this.wanderTarget || Math.hypot(this.wanderTarget.x - this.x, this.wanderTarget.y - this.y) < 5) {
        // Occasionally pause briefly to look around (natural street life)
        if (this.wanderTarget && Math.random() < 0.14) {
          this.wanderPauseTimer = 0.35 + Math.random() * 0.75;
          this.wanderTarget = null;
          return;
        }

        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const valid = [];
        for (const [dx, dy] of dirs) {
          const nc = curCol + dx;
          const nr = curRow + dy;
          if (!town.isSolidTile(nc, nr)) {
            const tile = town.grid[nr][nc];
            // Prefer staying on roads/sidewalks/park paths
            const isReverse = dx === -this.lastDirVec.dx && dy === -this.lastDirVec.dy;
            const isForward = dx === this.lastDirVec.dx && dy === this.lastDirVec.dy;
            let weight = tile === town.TILE.ROAD ? 3.0 : 1.5;
            if (isForward) weight *= 2.4;
            if (isReverse) weight *= 0.15;
            valid.push({ nc, nr, dx, dy, weight });
          }
        }

        if (valid.length > 0) {
          let totalW = 0;
          for (const v of valid) totalW += v.weight;
          let pick = Math.random() * totalW;
          let chosen = valid[0];
          for (const v of valid) {
            pick -= v.weight;
            if (pick <= 0) {
              chosen = v;
              break;
            }
          }
          this.lastDirVec = { dx: chosen.dx, dy: chosen.dy };
          this.wanderTarget = {
            x: (chosen.nc + 0.5) * TILE_SIZE,
            y: (chosen.nr + 0.5) * TILE_SIZE
          };
        } else {
          return;
        }
      }

      const speed = this.diff.npcWanderSpeed * this.speedFactor * (1 + (speedMult - 1) * 0.5);
      this.steerToward(this.wanderTarget.x, this.wanderTarget.y, speed, dt, town, null);
    }

    updateChasing(dt, player, town, allNpcs, fields, speedMult, spawnParticle) {
      const speed = this.diff.npcChaseSpeed * this.speedFactor * speedMult;
      const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);

      let targetX = player.x;
      let targetY = player.y;

      // Direct smooth pursuit if close and unobstructed
      const canWalkDirect = distToPlayer < TILE_SIZE * 5 &&
        Pathfinding.hasClearWalkPath(town, this.x, this.y, player.x, player.y, this.radius);

      if (!canWalkDirect && fields) {
        const curCol = Math.floor(this.x / TILE_SIZE);
        const curRow = Math.floor(this.y / TILE_SIZE);
        // Coordinated flanking: interceptors use the lead flow field when far enough to cut off intersections!
        const useIntercept = this.diff.coordinateChasing &&
          this.role === "interceptor" &&
          distToPlayer > TILE_SIZE * 5.5 &&
          fields.interceptField;

        const field = useIntercept ? fields.interceptField : fields.playerField;
        const nextStep = Pathfinding.getNextStep(town, field, curCol, curRow, this.flankBias);
        if (nextStep) {
          targetX = nextStep.x;
          targetY = nextStep.y;
        }
      }

      this.steerToward(targetX, targetY, speed, dt, town, allNpcs);

      // Cute floating hearts while chasing!
      this.heartTrailTimer -= dt;
      if (this.heartTrailTimer <= 0) {
        this.heartTrailTimer = 0.55 + Math.random() * 0.45;
        spawnParticle(this.x + (Math.random() - 0.5) * 10, this.y - 16, "heart_small");
      }
    }

    steerToward(tx, ty, speed, dt, town, allNpcs) {
      let dx = tx - this.x;
      let dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.5) return;

      dx /= dist;
      dy /= dist;

      // Soft separation from other chasing girls so they don't overlap completely
      if (allNpcs) {
        let sepX = 0;
        let sepY = 0;
        for (const other of allNpcs) {
          if (other === this) continue;
          const ox = this.x - other.x;
          const oy = this.y - other.y;
          const od = Math.hypot(ox, oy);
          if (od > 0.1 && od < 22) {
            const push = (22 - od) / 22;
            sepX += (ox / od) * push;
            sepY += (oy / od) * push;
          }
        }
        dx += sepX * 0.45;
        dy += sepY * 0.45;
        const nLen = Math.hypot(dx, dy);
        if (nLen > 0.01) {
          dx /= nLen;
          dy /= nLen;
        }
      }

      const stepX = dx * speed * dt;
      const stepY = dy * speed * dt;

      // Axis-separated movement with corner nudge
      if (!town.collidesCircle(this.x + stepX, this.y, this.radius)) {
        this.x += stepX;
      } else {
        // Try sliding around a tight corner
        const slide = Math.abs(stepX) * 0.7;
        if (!town.collidesCircle(this.x + stepX, this.y - 6, this.radius)) this.y -= slide;
        else if (!town.collidesCircle(this.x + stepX, this.y + 6, this.radius)) this.y += slide;
      }

      if (!town.collidesCircle(this.x, this.y + stepY, this.radius)) {
        this.y += stepY;
      } else {
        const slide = Math.abs(stepY) * 0.7;
        if (!town.collidesCircle(this.x - 6, this.y + stepY, this.radius)) this.x -= slide;
        else if (!town.collidesCircle(this.x + 6, this.y + stepY, this.radius)) this.x += slide;
      }

      // Direction & walk animation
      if (Math.abs(dx) > Math.abs(dy)) {
        this.dir = dx < 0 ? "left" : "right";
      } else {
        this.dir = dy < 0 ? "up" : "down";
      }
      this.animTimer += dt * (this.state === "CHASING" ? 11.5 : 6.2);
      this.animFrame = Math.floor(this.animTimer) % 4;
    }

    draw(ctx, time, player, gameState) {
      const sheet = Sprites.getCache().girls[this.spriteIndex % Sprites.getCache().girls.length];
      const frame = sheet[this.dir][this.animFrame];

      // Draw subtle 3-metre danger ring around chasing NPC when close to player!
      if (gameState === "PLAYING" && this.state === "CHASING" && player) {
        const dist = Math.hypot(player.x - this.x, player.y - this.y);
        if (dist < CAPTURE_DISTANCE_PX * 2.1) {
          const urgency = Math.max(0, 1 - (dist - CAPTURE_DISTANCE_PX) / (CAPTURE_DISTANCE_PX * 1.1));
          ctx.save();
          ctx.strokeStyle = `rgba(255, 68, 108, ${0.22 + urgency * 0.55})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(this.x, this.y, CAPTURE_DISTANCE_PX, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      const hop = this.state === "ALERT" ? -Math.abs(Math.sin(time * 22)) * 6 : 0;
      const cheerHop = gameState === "CAPTURING" ? -Math.abs(Math.sin(time * 14 + this.id)) * 7 : 0;

      ctx.drawImage(frame, Math.round(this.x - 18), Math.round(this.y - 28 + hop + cheerHop));

      // Cute pixel-art speech bubble indicators above head
      if (this.state === "ALERT" || (this.state === "CHASING" && this.alertBubbleTimer > 0)) {
        const bx = Math.round(this.x);
        const by = Math.round(this.y - 44 + hop);
        ctx.save();
        // Bubble outline + fill + pointer tail
        ctx.fillStyle = "#1e162a";
        ctx.fillRect(bx - 10, by - 1, 20, 16);
        ctx.fillRect(bx - 3, by + 15, 6, 3);
        ctx.fillStyle = "#ff2e63";
        ctx.fillRect(bx - 8, by + 1, 16, 12);
        ctx.fillRect(bx - 2, by + 13, 4, 3);
        ctx.fillStyle = "#ff7aa2";
        ctx.fillRect(bx - 7, by + 2, 14, 2);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText("!", bx, by + 11);
        ctx.restore();
      } else if (this.state === "CHASING" && gameState === "PLAYING") {
        const bob = Math.sin(time * 10 + this.id) * 2;
        const bx = Math.round(this.x);
        const by = Math.round(this.y - 42 + bob);
        ctx.save();
        ctx.fillStyle = "#1e162a";
        ctx.fillRect(bx - 9, by, 18, 14);
        ctx.fillRect(bx - 2, by + 14, 4, 2);
        ctx.fillStyle = "#fff1f5";
        ctx.fillRect(bx - 7, by + 2, 14, 10);
        ctx.fillStyle = "#ff2e63";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("♥", bx, by + 10);
        ctx.restore();
      } else if (gameState === "ESCAPING") {
        const bx = Math.round(this.x);
        const by = Math.round(this.y - 42);
        ctx.save();
        ctx.fillStyle = "#1e162a";
        ctx.fillRect(bx - 13, by, 26, 14);
        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(bx - 11, by + 2, 22, 10);
        ctx.fillStyle = "#0284c7";
        ctx.font = "bold 9px monospace";
        ctx.textAlign = "center";
        ctx.fillText("T_T", bx, by + 10);
        ctx.restore();
      }
    }
  }

  // ==================== TICKET ====================
  class PlaneTicket {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.collected = false;
      this.sparkleTimer = 0;
    }

    update(dt, spawnParticle) {
      if (this.collected) return;
      this.sparkleTimer -= dt;
      if (this.sparkleTimer <= 0) {
        this.sparkleTimer = 0.24;
        spawnParticle(
          this.x + (Math.random() - 0.5) * 24,
          this.y + (Math.random() - 0.5) * 18,
          "sparkle"
        );
      }
    }

    draw(ctx, time) {
      if (this.collected) return;
      const bob = Math.sin(time * 4.5) * 4;
      const pulse = 0.55 + Math.sin(time * 6) * 0.25;

      // Glowing golden starburst halo on the road
      ctx.save();
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.28})`;
      ctx.beginPath();
      ctx.arc(this.x, this.y + 4, 20 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      const img = Sprites.getCache().ticket;
      ctx.drawImage(img, Math.round(this.x - 18), Math.round(this.y - 16 + bob));
      ctx.restore();
    }
  }

  // ==================== ESCAPE AIRPLANE ====================
  class EscapeAirplane {
    constructor(airportZone) {
      this.baseX = (airportZone.runway.col + 3.4) * TILE_SIZE;
      this.baseY = (airportZone.runway.row + 1.85) * TILE_SIZE;
      this.x = this.baseX;
      this.y = this.baseY;
      this.vx = 0;
      this.altitude = 0;
      this.scale = 1;
      this.takingOff = false;
      this.takeoffTimer = 0;
    }

    startTakeoff() {
      this.takingOff = true;
      this.takeoffTimer = 0;
    }

    update(dt, spawnParticle) {
      if (!this.takingOff) return;
      this.takeoffTimer += dt;
      const accel = 260;
      this.vx = Math.min(540, this.vx + accel * dt);
      this.x += this.vx * dt;
      if (this.takeoffTimer > 0.65) {
        this.altitude += (this.takeoffTimer - 0.65) * 145 * dt;
        this.scale = 1 + Math.min(0.45, this.altitude / 240);
      }
      if (Math.random() < 0.75) {
        spawnParticle(this.x - 42, this.y - this.altitude + (Math.random() - 0.5) * 10, "jet_smoke");
      }
    }

    draw(ctx, time) {
      const img = Sprites.getCache().airplane;
      ctx.save();
      ctx.translate(Math.round(this.x), Math.round(this.y - this.altitude));
      const tilt = this.takeoffTimer > 0.65 ? -0.14 : 0;
      ctx.rotate(tilt);
      ctx.scale(this.scale, this.scale);
      const vib = this.takingOff ? Math.sin(time * 60) * 1.2 : Math.sin(time * 8) * 0.4;
      ctx.drawImage(img, -56, -37 + vib);
      ctx.restore();
    }
  }

  // ==================== PARTICLES & FLOATING TEXT ====================
  class Particle {
    constructor(x, y, kind) {
      this.x = x;
      this.y = y;
      this.kind = kind;
      this.age = 0;

      if (kind === "dust") {
        this.life = 0.35;
        this.vx = (Math.random() - 0.5) * 20;
        this.vy = -8 - Math.random() * 14;
        this.size = 4 + Math.random() * 3;
        this.color = "rgba(226, 232, 240, 0.7)";
      } else if (kind === "sweat") {
        this.life = 0.45;
        this.vx = (Math.random() - 0.5) * 24;
        this.vy = -22;
        this.size = 4;
        this.color = "#38bdf8";
      } else if (kind === "sparkle") {
        this.life = 0.6;
        this.vx = (Math.random() - 0.5) * 18;
        this.vy = -18 - Math.random() * 14;
        this.size = 4;
        this.color = Math.random() < 0.5 ? "#fde047" : "#ffffff";
      } else if (kind === "confetti") {
        this.life = 1.1 + Math.random() * 0.5;
        const a = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 115;
        this.vx = Math.cos(a) * sp;
        this.vy = Math.sin(a) * sp - 45;
        this.size = 5;
        const colors = ["#fde047", "#4ade80", "#38bdf8", "#f472b6", "#fb923c"];
        this.color = colors[Math.floor(Math.random() * colors.length)];
      } else if (kind === "heart" || kind === "heart_small") {
        this.life = kind === "heart" ? 1.1 : 0.65;
        this.vx = (Math.random() - 0.5) * (kind === "heart" ? 90 : 18);
        this.vy = kind === "heart" ? -40 - Math.random() * 70 : -24;
        this.size = kind === "heart" ? 14 : 9;
        this.color = Math.random() < 0.5 ? "#ff4d79" : "#ff85a2";
      } else if (kind === "alert_ring") {
        this.life = 0.45;
        this.vx = 0;
        this.vy = 0;
        this.size = 8;
        this.color = "#ff4d79";
      } else if (kind === "jet_smoke") {
        this.life = 0.55;
        this.vx = -60 - Math.random() * 40;
        this.vy = (Math.random() - 0.5) * 20;
        this.size = 8;
        this.color = "rgba(241, 245, 249, 0.75)";
      } else if (kind === "chimney_smoke") {
        this.life = 1.65;
        this.vx = 7 + Math.random() * 6;
        this.vy = -14 - Math.random() * 8;
        this.size = 5 + Math.random() * 3;
        this.color = "rgba(255, 252, 245, 0.45)";
      }
    }

    update(dt) {
      this.age += dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.kind === "confetti") {
        this.vy += 180 * dt;
      }
      return this.age < this.life;
    }

    draw(ctx) {
      const alpha = Math.max(0, 1 - this.age / this.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (this.kind === "heart" || this.kind === "heart_small") {
        ctx.fillStyle = this.color;
        ctx.font = `bold ${this.size}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("♥", this.x, this.y);
      } else if (this.kind === "alert_ring") {
        const r = 10 + (this.age / this.life) * 42;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = this.color;
        ctx.fillRect(Math.round(this.x - this.size / 2), Math.round(this.y - this.size / 2), this.size, this.size);
      }
      ctx.restore();
    }
  }

  class FloatingText {
    constructor(x, y, text, color = "#ffffff", duration = 1.0) {
      this.x = x;
      this.y = y;
      this.text = text;
      this.color = color;
      this.age = 0;
      this.life = duration;
    }

    update(dt) {
      this.age += dt;
      this.y -= 24 * dt;
      return this.age < this.life;
    }

    draw(ctx) {
      const alpha = Math.max(0, 1 - this.age / this.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(0,0,0,0.75)";
      ctx.fillText(this.text, Math.round(this.x + 1), Math.round(this.y + 1));
      ctx.fillStyle = this.color;
      ctx.fillText(this.text, Math.round(this.x), Math.round(this.y));
      ctx.restore();
    }
  }

  return {
    Player,
    GirlNPC,
    PlaneTicket,
    EscapeAirplane,
    Particle,
    FloatingText
  };
})();
