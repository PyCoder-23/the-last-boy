// Procedural 16-bit Pixel-Art Sprite & Architecture Renderer (offscreen canvases)
window.Sprites = (() => {
  const cache = {
    player: null,
    girls: [],
    props: {},
    ticket: null,
    airplane: null
  };

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return { canvas: c, ctx };
  }

  // Helper to paint crisp pixel-art blocks (scale = 2px per art pixel)
  function px(ctx, x, y, w, h, color, s = 2) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x * s), Math.round(y * s), Math.round(w * s), Math.round(h * s));
  }

  // Add a clean 1-pixel (2px scaled) dark outline around non-transparent pixels of a character canvas
  function applyPixelOutline(srcCanvas, outlineColor = "#1f1829") {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const { canvas, ctx } = makeCanvas(w, h);
    const sctx = srcCanvas.getContext("2d");
    if (typeof sctx.getImageData !== "function") {
      ctx.drawImage(srcCanvas, 0, 0);
      return canvas;
    }
    const img = sctx.getImageData(0, 0, w, h).data;

    // Sample at 2px art-pixel grid to draw crisp 2px outline
    ctx.fillStyle = outlineColor;
    const isOpaque = (x, y) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return false;
      return img[(y * w + x) * 4 + 3] > 180;
    };

    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        if (isOpaque(x, y)) continue;
        if (
          isOpaque(x - 2, y) || isOpaque(x + 2, y) ||
          isOpaque(x, y - 2) || isOpaque(x, y + 2)
        ) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    ctx.drawImage(srcCanvas, 0, 0);
    return canvas;
  }

  // Build 4-direction x 4-frame outlined 16-bit character sprite sheet (36x40 px)
  function buildCharacterFrames(palette) {
    const dirs = ["down", "up", "left", "right"];
    const frames = {};
    for (const dir of dirs) {
      frames[dir] = [];
      for (let f = 0; f < 4; f++) {
        // Draw body onto temp canvas so shadow isn't outlined
        const body = makeCanvas(36, 40);
        const bctx = body.ctx;
        const ox = 1; // 1 art-pixel padding for outline
        const oy = 1;

        const bob = (f === 1 || f === 3) ? -0.7 : 0;
        const leftLeg = f === 1 ? -1 : f === 3 ? 1 : 0;
        const rightLeg = -leftLeg;
        const armSwing = f === 1 ? 1 : f === 3 ? -1 : 0;

        const skin = palette.skin || "#ffd7ba";
        const skinShade = palette.skinShade || "#e5ad89";
        const hair = palette.hair;
        const hairHi = palette.hairHi || hair;
        const hairDark = palette.hairDark || hair;
        const outfit = palette.outfit;
        const outfitShade = palette.outfitShade;
        const outfitHi = palette.outfitHi || outfit;
        const bottom = palette.bottom || "#334155";
        const shoe = palette.shoe || "#ffffff";
        const accent = palette.accent || "#ffffff";

        // Legs / shoes
        if (dir === "down" || dir === "up") {
          px(bctx, ox + 5, oy + 13 + Math.min(0, leftLeg), 2, 3, bottom);
          px(bctx, ox + 9, oy + 13 + Math.min(0, rightLeg), 2, 3, bottom);
          px(bctx, ox + 5, oy + 15 + Math.max(0, leftLeg * 0.5), 2, 1.5, shoe);
          px(bctx, ox + 9, oy + 15 + Math.max(0, rightLeg * 0.5), 2, 1.5, shoe);
        } else {
          px(bctx, ox + 7 + leftLeg, oy + 13, 2, 3, bottom);
          px(bctx, ox + 7 + rightLeg, oy + 13, 2, 3, bottom);
          px(bctx, ox + 7 + leftLeg, oy + 15, 2.5, 1.5, shoe);
          px(bctx, ox + 7 + rightLeg, oy + 15, 2.5, 1.5, shoe);
        }

        // Skirt / Dress flare for girls
        if (palette.isGirl) {
          px(bctx, ox + 4, oy + 11 + bob, 8, 3, outfit);
          px(bctx, ox + 4, oy + 13 + bob, 8, 1, outfitShade);
          px(bctx, ox + 5, oy + 11.5 + bob, 6, 1, outfitHi);
        }

        // Torso
        px(bctx, ox + 4.5, oy + 8 + bob, 7, 5, outfit);
        px(bctx, ox + 5.5, oy + 8.5 + bob, 5, 1.5, outfitHi);
        px(bctx, ox + 4.5, oy + 11.5 + bob, 7, 1.5, outfitShade);

        // Outfit details
        if (!palette.isGirl) {
          if (dir === "down") {
            px(bctx, ox + 6.5, oy + 8.5 + bob, 0.9, 2.5, accent);
            px(bctx, ox + 8.6, oy + 8.5 + bob, 0.9, 2.5, accent);
            px(bctx, ox + 5.5, oy + 11 + bob, 5, 1.4, outfitShade);
          } else if (dir === "up") {
            px(bctx, ox + 5, oy + 8 + bob, 6, 2.5, outfitShade);
            px(bctx, ox + 6, oy + 8.5 + bob, 4, 1, outfitHi);
          }
        } else if (dir === "down") {
          px(bctx, ox + 6.5, oy + 8.4 + bob, 3, 1.2, accent);
        }

        // Arms
        if (dir === "down" || dir === "up") {
          px(bctx, ox + 3, oy + 8.5 + bob + armSwing * 0.5, 1.6, 3.5, outfit);
          px(bctx, ox + 3, oy + 11.5 + bob + armSwing * 0.5, 1.6, 1, skin);
          px(bctx, ox + 11.4, oy + 8.5 + bob - armSwing * 0.5, 1.6, 3.5, outfit);
          px(bctx, ox + 11.4, oy + 11.5 + bob - armSwing * 0.5, 1.6, 1, skin);
        } else {
          px(bctx, ox + 7 + armSwing, oy + 8.5 + bob, 2, 3.5, outfitShade);
          px(bctx, ox + 7 + armSwing, oy + 11.5 + bob, 2, 1, skin);
        }

        // Back hair styles
        if (palette.hairStyle === "long" && dir !== "up") {
          px(bctx, ox + 3.2, oy + 4 + bob, 9.6, 7.5, hairDark);
          px(bctx, ox + 3.8, oy + 4 + bob, 8.4, 6.5, hair);
        } else if (palette.hairStyle === "twintails") {
          px(bctx, ox + 1.8, oy + 5 + bob + (f % 2) * 0.4, 2.2, 6.5, hair);
          px(bctx, ox + 12, oy + 5 + bob + ((f + 1) % 2) * 0.4, 2.2, 6.5, hair);
          px(bctx, ox + 2.4, oy + 4.5 + bob, 1.2, 1.2, accent);
          px(bctx, ox + 12.4, oy + 4.5 + bob, 1.2, 1.2, accent);
        } else if (palette.hairStyle === "buns") {
          px(bctx, ox + 2.2, oy + 1.8 + bob, 2.8, 2.8, hair);
          px(bctx, ox + 11, oy + 1.8 + bob, 2.8, 2.8, hair);
          px(bctx, ox + 3.2, oy + 2.8 + bob, 1, 1, accent);
          px(bctx, ox + 11.8, oy + 2.8 + bob, 1, 1, accent);
        } else if (palette.hairStyle === "ponytail" && dir !== "down") {
          const pxX = dir === "left" ? 11.5 : dir === "right" ? 2.2 : 6.5;
          px(bctx, ox + pxX, oy + 4 + bob, 2.6, 6, hair);
        }

        // Head
        px(bctx, ox + 4.5, oy + 2.5 + bob, 7, 6, skin);
        px(bctx, ox + 4.5, oy + 7.5 + bob, 7, 1, skinShade);

        // Hair top + bangs + shine
        if (dir === "up") {
          px(bctx, ox + 3.8, oy + 1.4 + bob, 8.4, 7.2, hair);
          px(bctx, ox + 5, oy + 2.2 + bob, 6, 1.4, hairHi);
          if (palette.hairStyle === "long") {
            px(bctx, ox + 3.8, oy + 8 + bob, 8.4, 3.8, hair);
          }
        } else {
          px(bctx, ox + 3.8, oy + 1.4 + bob, 8.4, 2.8, hair);
          px(bctx, ox + 5, oy + 2 + bob, 5.5, 1.1, hairHi);
          px(bctx, ox + 3.6, oy + 3 + bob, 1.3, palette.isGirl ? 4.8 : 2.6, hair);
          px(bctx, ox + 11.1, oy + 3 + bob, 1.3, palette.isGirl ? 4.8 : 2.6, hair);
          if (!palette.isGirl) {
            px(bctx, ox + 4.8, oy + 0.7 + bob, 2.2, 1.1, hair);
            px(bctx, ox + 8, oy + 0.5 + bob, 2.6, 1.3, hair);
          } else {
            px(bctx, ox + 5, oy + 3.6 + bob, 2, 1, hair);
            px(bctx, ox + 9, oy + 3.6 + bob, 2, 1, hair);
            if (palette.bow) {
              px(bctx, ox + 6.2, oy + 0.8 + bob, 3.6, 1.4, palette.bow);
            }
          }
        }

        // Eyes & blush
        if (dir === "down") {
          px(bctx, ox + 5.5, oy + 5 + bob, 1.3, 1.8, "#1b1429");
          px(bctx, ox + 9.2, oy + 5 + bob, 1.3, 1.8, "#1b1429");
          px(bctx, ox + 5.5, oy + 5 + bob, 0.6, 0.6, "#ffffff");
          px(bctx, ox + 9.2, oy + 5 + bob, 0.6, 0.6, "#ffffff");
          if (palette.isGirl) {
            px(bctx, ox + 4.7, oy + 6.6 + bob, 1.1, 0.8, "#ff99b8");
            px(bctx, ox + 10.2, oy + 6.6 + bob, 1.1, 0.8, "#ff99b8");
          }
        } else if (dir === "left") {
          px(bctx, ox + 5.1, oy + 5 + bob, 1.3, 1.8, "#1b1429");
          px(bctx, ox + 5.1, oy + 5 + bob, 0.6, 0.6, "#ffffff");
          if (palette.isGirl) px(bctx, ox + 6.3, oy + 6.6 + bob, 1.1, 0.8, "#ff99b8");
        } else if (dir === "right") {
          px(bctx, ox + 9.6, oy + 5 + bob, 1.3, 1.8, "#1b1429");
          px(bctx, ox + 9.6, oy + 5 + bob, 0.6, 0.6, "#ffffff");
          if (palette.isGirl) px(bctx, ox + 8.6, oy + 6.6 + bob, 1.1, 0.8, "#ff99b8");
        }

        const outlined = applyPixelOutline(body.canvas, "#1e162a");

        // Final composite with soft ground shadow beneath outlined sprite
        const finalC = makeCanvas(36, 40);
        finalC.ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
        finalC.ctx.beginPath();
        finalC.ctx.ellipse(18, 35, 10, 4, 0, 0, Math.PI * 2);
        finalC.ctx.fill();
        finalC.ctx.drawImage(outlined, 0, 0);

        frames[dir].push(finalC.canvas);
      }
    }
    return frames;
  }

  function buildTicketSprite() {
    const { canvas, ctx } = makeCanvas(36, 26);
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(18, 22, 13, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp dark outline + golden boarding pass
    px(ctx, 1, 2, 16, 9, "#422006");
    px(ctx, 2, 3, 14, 7, "#fef08a");
    px(ctx, 2, 3, 14, 2, "#2563eb");
    px(ctx, 3, 3.5, 6, 1, "#93c5fd");
    // Perforated stub line
    px(ctx, 11.5, 3, 1, 7, "#d97706");
    // Tiny plane emblem
    px(ctx, 4, 6.5, 5, 1, "#1d4ed8");
    px(ctx, 6, 5.5, 1, 3, "#1d4ed8");
    // Barcode
    px(ctx, 13.5, 5.5, 1, 3.5, "#334155");
    px(ctx, 14.8, 5.5, 0.7, 3.5, "#334155");
    return canvas;
  }

  function buildAirplaneSprite() {
    const { canvas, ctx } = makeCanvas(112, 74);
    // Soft tarmac shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.30)";
    ctx.beginPath();
    ctx.ellipse(56, 56, 42, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = makeCanvas(112, 74);
    const bctx = body.ctx;

    // Swept wings with turbine pods
    px(bctx, 20, 5, 10, 26, "#cbd5e1");
    px(bctx, 22, 6, 7, 24, "#f8fafc");
    px(bctx, 23, 5, 4, 2, "#ef4444"); // port light
    px(bctx, 23, 29, 4, 2, "#22c55e"); // starboard light
    // Engines under wings
    px(bctx, 24, 10, 6, 3, "#64748b");
    px(bctx, 24, 23, 6, 3, "#64748b");
    px(bctx, 29, 10.5, 1.5, 2, "#0f172a");
    px(bctx, 29, 23.5, 1.5, 2, "#0f172a");

    // Tail stabilizer & vertical fin
    px(bctx, 6, 10, 7, 16, "#1d4ed8");
    px(bctx, 8, 12, 4, 12, "#60a5fa");

    // Fuselage
    px(bctx, 9, 13, 36, 10, "#f8fafc");
    px(bctx, 11, 12, 32, 2, "#ffffff");
    px(bctx, 11, 22, 32, 2, "#94a3b8");
    // Rounded nose cone
    px(bctx, 45, 14, 4, 8, "#f8fafc");
    px(bctx, 49, 15.5, 3, 5, "#e2e8f0");
    // Stylish sky-blue & gold airline cheatline
    px(bctx, 10, 18.5, 37, 2, "#2563eb");
    px(bctx, 10, 20.5, 36, 1, "#facc15");
    // Cockpit windshield
    px(bctx, 40, 14.5, 5, 3.5, "#38bdf8");
    px(bctx, 41, 15, 2.5, 1.2, "#e0f2fe");
    // Passenger windows
    for (let i = 0; i < 7; i++) {
      px(bctx, 16 + i * 3.1, 15.2, 1.8, 2, "#1e293b");
      px(bctx, 16 + i * 3.1, 15.2, 0.8, 0.8, "#7dd3fc");
    }

    const outlined = applyPixelOutline(body.canvas, "#1e293b");
    ctx.drawImage(outlined, 0, 0);
    return canvas;
  }

  // Lush 4-shade pixel trees (oak, emerald, cherry blossom, warm golden)
  function buildTreeSprite(variant = 0) {
    const { canvas, ctx } = makeCanvas(44, 52);
    const palettes = [
      { outline: "#143522", dark: "#166534", mid: "#22a854", hi: "#6ee787", flower: null },
      { outline: "#143828", dark: "#157a49", mid: "#34c77b", hi: "#9ae6b4", flower: null },
      { outline: "#4a1930", dark: "#be185d", mid: "#f472b6", hi: "#fbcfe8", flower: "#ffffff" }, // Cherry blossom!
      { outline: "#452310", dark: "#b45309", mid: "#f59e0b", hi: "#fde68a", flower: null }         // Warm golden autumn!
    ];
    const p = palettes[variant % palettes.length];

    // Dappled shadow
    ctx.fillStyle = "rgba(15, 28, 18, 0.25)";
    ctx.beginPath();
    ctx.ellipse(22, 44, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = makeCanvas(44, 52);
    const bctx = body.ctx;

    // Trunk with root flare & bark highlight
    px(bctx, 9, 15, 4, 7.5, "#6b3410");
    px(bctx, 9.5, 15, 1.5, 7, "#92400e");
    px(bctx, 8, 21.5, 6, 1.5, "#5a270b");

    // Multi-cluster lush canopy
    px(bctx, 4, 7, 14, 9, p.dark);
    px(bctx, 3, 9, 16, 6, p.dark);
    px(bctx, 5.5, 4, 11, 11, p.mid);
    px(bctx, 4, 7.5, 14, 6.5, p.mid);
    // Sunlit leafy clusters
    px(bctx, 6.5, 4.5, 6, 4, p.hi);
    px(bctx, 11, 6, 4.5, 3, p.hi);
    px(bctx, 5, 8.5, 4, 2.5, p.hi);
    // Deep foliage pocket accents
    px(bctx, 8, 12.5, 6, 2, p.dark);
    px(bctx, 13, 10.5, 3, 2, p.dark);

    if (p.flower) {
      px(bctx, 6.5, 7, 1.2, 1.2, p.flower);
      px(bctx, 13, 8, 1.2, 1.2, p.flower);
      px(bctx, 10, 10, 1.2, 1.2, p.flower);
    }

    const outlined = applyPixelOutline(body.canvas, p.outline);
    ctx.drawImage(outlined, 0, 0);
    return canvas;
  }

  function buildBushSprite() {
    const { canvas, ctx } = makeCanvas(34, 34);
    ctx.fillStyle = "rgba(15, 28, 18, 0.22)";
    ctx.beginPath();
    ctx.ellipse(17, 27, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = makeCanvas(34, 34);
    const bctx = body.ctx;
    px(bctx, 3, 8, 11, 5.5, "#166534");
    px(bctx, 4, 6, 9, 6, "#22a854");
    px(bctx, 5.5, 6.8, 5, 2.6, "#86efac");
    // Colorful garden blossoms
    px(bctx, 5, 9.5, 1.3, 1.3, "#f472b6");
    px(bctx, 10.5, 8.2, 1.3, 1.3, "#fde047");
    px(bctx, 8, 11, 1.3, 1.3, "#fb7185");
    px(bctx, 11.5, 10.5, 1.1, 1.1, "#ffffff");

    ctx.drawImage(applyPixelOutline(body.canvas, "#143522"), 0, 0);
    return canvas;
  }

  function buildStreetlightSprite() {
    const { canvas, ctx } = makeCanvas(28, 52);
    ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
    ctx.beginPath();
    ctx.ellipse(13, 46, 6.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Classic vintage iron lamppost
    px(ctx, 4.5, 20.5, 4, 2.5, "#1e293b");
    px(ctx, 5.5, 19, 2, 2, "#334155");
    px(ctx, 6, 5, 1.2, 15, "#334155");
    px(ctx, 6.4, 5, 0.5, 15, "#64748b");
    // Curved bracket arm
    px(ctx, 6, 4.5, 4.5, 1, "#1e293b");
    px(ctx, 9.5, 4.5, 1, 2, "#1e293b");
    // Warm glass lantern
    px(ctx, 8, 5.5, 4, 1, "#0f172a");
    px(ctx, 8.5, 6.5, 3, 3.2, "#fef08a");
    px(ctx, 9.2, 7.2, 1.5, 1.8, "#ffffff");
    px(ctx, 8.5, 9.5, 3, 0.8, "#1e293b");
    return canvas;
  }

  function buildBenchSprite() {
    const { canvas, ctx } = makeCanvas(36, 24);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(4, 18, 28, 4);
    px(ctx, 2, 3, 14, 1.5, "#451a03");
    px(ctx, 2.5, 3.5, 13, 2, "#b45309");
    px(ctx, 2.5, 6, 13, 2.2, "#d97706");
    px(ctx, 3, 8.2, 1.5, 2.5, "#1e293b");
    px(ctx, 13.5, 8.2, 1.5, 2.5, "#1e293b");
    return canvas;
  }

  function buildHydrantSprite() {
    const { canvas, ctx } = makeCanvas(20, 24);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(10, 20, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    px(ctx, 3.5, 4, 3, 6, "#dc2626");
    px(ctx, 4, 3, 2, 1.5, "#ef4444");
    px(ctx, 2.5, 5.5, 5, 1.5, "#b91c1c");
    px(ctx, 3, 9.5, 4, 1, "#991b1b");
    px(ctx, 4.2, 4.5, 0.8, 3, "#fca5a5");
    return canvas;
  }

  function buildCarSprite(color = "#ef4444") {
    const { canvas, ctx } = makeCanvas(48, 32);
    ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
    ctx.beginPath();
    ctx.ellipse(24, 26, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const body = makeCanvas(48, 32);
    const bctx = body.ctx;
    // Wheels
    px(bctx, 4.5, 11, 3.2, 2.5, "#0f172a");
    px(bctx, 16, 11, 3.2, 2.5, "#0f172a");
    px(bctx, 5.5, 11.7, 1.2, 1.2, "#cbd5e1");
    px(bctx, 17, 11.7, 1.2, 1.2, "#cbd5e1");
    // Chassis & cabin
    px(bctx, 2.5, 6.2, 19, 5.5, color);
    px(bctx, 5.5, 2.8, 12, 4.2, color);
    px(bctx, 6.5, 3, 10, 1, "rgba(255,255,255,0.35)");
    // Windows
    px(bctx, 6.5, 3.8, 4.5, 2.6, "#7dd3fc");
    px(bctx, 12, 3.8, 4.5, 2.6, "#7dd3fc");
    px(bctx, 7, 4.2, 1.5, 1.2, "#e0f2fe");
    // Bumpers & lights
    px(bctx, 20.5, 7, 1, 2.2, "#fef08a");
    px(bctx, 2.5, 7, 1, 2.2, "#fca5a5");
    px(bctx, 3, 10.5, 18, 1, "rgba(0,0,0,0.22)");

    ctx.drawImage(applyPixelOutline(body.canvas, "#1e1b2e"), 0, 0);
    return canvas;
  }

  // ==================== UPGRADED 16-BIT PIXEL-ART HOUSES ====================
  // Three charming architectural styles with crisp outlines, shaded tiles, gables, awnings, porches, flowerbeds & mailboxes!
  function drawHouse(ctx, x, y, wTiles, hTiles, palette, isPlayerHome = false, styleSeed = 0) {
    const T = GameConfig.TILE_SIZE;
    const w = wTiles * T;
    const h = hTiles * T;
    const style = isPlayerHome ? 0 : (styleSeed % 3); // 0: Cottage w/ Dormer, 1: Gabled Tudor, 2: Awning Suburban
    const outline = "#241b2c";

    // Soft ambient ground shadow (right + bottom)
    ctx.fillStyle = "rgba(18, 28, 22, 0.28)";
    ctx.fillRect(x + 6, y + 10, w, h - 2);
    ctx.fillRect(x + 3, y + h, w - 2, 5);

    const roofH = Math.round(h * 0.54);
    const wallY = y + roofH - 4;
    const wallH = h - roofH + 4;

    // 1. Exterior Walls with crisp pixel outline & brick/stone foundation
    ctx.fillStyle = outline;
    ctx.fillRect(x + 2, wallY - 2, w - 4, wallH + 2);
    ctx.fillStyle = palette.wall;
    ctx.fillRect(x + 4, wallY, w - 8, wallH - 2);

    // Subtle sunlit side vs shadow side shading
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.fillRect(x + 4, wallY, 5, wallH - 10);
    ctx.fillStyle = "rgba(30, 20, 40, 0.10)";
    ctx.fillRect(x + w - 10, wallY, 6, wallH - 10);

    // Clapboard horizontal wood siding lines
    ctx.fillStyle = "rgba(80, 60, 45, 0.09)";
    for (let sy = wallY + 7; sy < y + h - 10; sy += 6) {
      ctx.fillRect(x + 4, sy, w - 8, 2);
    }

    // Stone / brick foundation plinth
    ctx.fillStyle = palette.trim;
    ctx.fillRect(x + 4, y + h - 10, w - 8, 8);
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fillRect(x + 4, y + h - 10, w - 8, 2);
    for (let bx = x + 8; bx < x + w - 10; bx += 10) {
      ctx.fillRect(bx, y + h - 8, 2, 6);
    }

    // Deep eave shadow directly beneath roof overhang
    ctx.fillStyle = "rgba(20, 15, 35, 0.26)";
    ctx.fillRect(x + 4, wallY, w - 8, 7);

    // 2. Sculpted Pitched Pixel Roof with beveled stepped top & layered shingles
    // Outer roof silhouette outline
    ctx.fillStyle = outline;
    ctx.fillRect(x - 2, y + 6, w + 4, roofH - 4);
    ctx.fillRect(x + 2, y + 2, w - 4, roofH);
    ctx.fillRect(x + 6, y, w - 12, 8);

    // Roof base (dark eave)
    ctx.fillStyle = palette.roofDark;
    ctx.fillRect(x, y + 8, w, roofH - 8);
    // Main roof slope
    ctx.fillStyle = palette.roof;
    ctx.fillRect(x + 2, y + 4, w - 4, roofH - 10);
    // Upper sunlit roof band
    ctx.fillStyle = palette.roofLight;
    ctx.fillRect(x + 6, y + 3, w - 12, 9);
    // Crisp ridge cap trim
    ctx.fillStyle = "#fff7ed";
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x + 8, y + 3, w - 16, 3);
    ctx.globalAlpha = 1;

    // Alternating scalloped pixel roof shingles
    for (let ry = y + 12; ry < y + roofH - 6; ry += 7) {
      const stagger = ((ry - y) % 14 === 0) ? 0 : 6;
      for (let rx = x + 4 + stagger; rx < x + w - 10; rx += 12) {
        ctx.fillStyle = palette.roofDark;
        ctx.fillRect(rx, ry + 2, 8, 3);
        ctx.fillStyle = palette.roofLight;
        ctx.globalAlpha = 0.38;
        ctx.fillRect(rx + 1, ry, 6, 2);
        ctx.globalAlpha = 1;
      }
    }

    // Roof trim fascia board along bottom edge of roof
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, y + roofH - 4, w, 3);
    ctx.fillStyle = outline;
    ctx.fillRect(x - 2, y + roofH - 1, w + 4, 2);

    // 3. Architectural Style Details
    // Cozy Brick Chimney
    const chimX = style === 1 ? x + 12 : x + w - 22;
    ctx.fillStyle = outline;
    ctx.fillRect(chimX - 2, y - 6, 16, 18);
    ctx.fillStyle = "#9a3412";
    ctx.fillRect(chimX, y - 4, 12, 14);
    ctx.fillStyle = "#c2410c";
    ctx.fillRect(chimX, y - 4, 5, 14);
    // Chimney cap
    ctx.fillStyle = outline;
    ctx.fillRect(chimX - 4, y - 8, 20, 6);
    ctx.fillStyle = "#d6d3d1";
    ctx.fillRect(chimX - 2, y - 6, 16, 3);

    if (style === 0) {
      // Style A: Cute attic dormer window nestled in the roof!
      const dx = Math.round(x + w / 2 - 11);
      const dy = y + 10;
      ctx.fillStyle = outline;
      ctx.fillRect(dx - 2, dy - 2, 26, 22);
      ctx.fillStyle = palette.roofDark;
      ctx.fillRect(dx - 3, dy - 4, 28, 7);
      ctx.fillStyle = palette.roofLight;
      ctx.fillRect(dx, dy - 2, 22, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(dx, dy + 3, 22, 15);
      ctx.fillStyle = isPlayerHome ? "#fde68a" : "#7dd3fc";
      ctx.fillRect(dx + 3, dy + 6, 16, 10);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(dx + 10, dy + 6, 2, 10);
      ctx.fillRect(dx + 3, dy + 10, 16, 2);
    } else if (style === 1) {
      // Style B: Charming center front gable peak over the doorway
      const gx = Math.round(x + w / 2);
      ctx.fillStyle = outline;
      for (let i = 0; i < 16; i += 2) {
        ctx.fillRect(gx - 22 + i, y + roofH - 4 - i, 44 - i * 2, 3);
      }
      ctx.fillStyle = palette.wall;
      for (let i = 0; i < 12; i += 2) {
        ctx.fillRect(gx - 17 + i, y + roofH - 4 - i, 34 - i * 2, 3);
      }
      // Circular attic vent window
      ctx.fillStyle = outline;
      ctx.fillRect(gx - 5, y + roofH - 13, 10, 8);
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(gx - 3, y + roofH - 11, 6, 4);
    }

    // 4. Front Door, Porch Awning, Warm Lantern & Welcome Mat
    const doorW = 16;
    const doorH = 23;
    const doorX = Math.round(x + w / 2 - doorW / 2);
    const doorY = y + h - doorH - 2;

    // Door frame
    ctx.fillStyle = outline;
    ctx.fillRect(doorX - 3, doorY - 3, doorW + 6, doorH + 3);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(doorX - 1, doorY - 1, doorW + 2, doorH + 1);
    ctx.fillStyle = isPlayerHome ? "#2563eb" : palette.door;
    ctx.fillRect(doorX, doorY, doorW, doorH);
    // Door panel recesses
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fillRect(doorX + 3, doorY + 3, 10, 6);
    ctx.fillRect(doorX + 3, doorY + 12, 10, 7);
    // Tiny door glass & brass knob
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(doorX + 5, doorY + 4, 6, 4);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(doorX + doorW - 5, doorY + 12, 3, 3);

    // Striped porch canopy over door (Style 2 or Player Home)
    if (style === 2 || isPlayerHome) {
      const awX = doorX - 6;
      const awY = doorY - 6;
      const awW = doorW + 12;
      ctx.fillStyle = outline;
      ctx.fillRect(awX - 1, awY - 1, awW + 2, 9);
      for (let s = 0; s < awW; s += 4) {
        ctx.fillStyle = (s / 4) % 2 === 0 ? palette.roof : "#ffffff";
        ctx.fillRect(awX + s, awY, Math.min(4, awW - s), 7);
      }
    }

    // Stone stoop & cute welcome mat
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(doorX - 5, y + h - 2, doorW + 10, 5);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(doorX - 4, y + h - 2, doorW + 8, 2);
    ctx.fillStyle = isPlayerHome ? "#3b82f6" : "#d97706";
    ctx.fillRect(doorX + 1, y + h - 1, doorW - 2, 3);

    // Porch lantern beside door
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(doorX + doorW + 4, doorY + 4, 4, 6);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(doorX + doorW + 5, doorY + 5, 2, 4);

    // 5. Shuttered Sunlit Windows + Overflowing Flowerboxes
    const winY = wallY + 9;
    const winPositions = wTiles >= 4
      ? [x + 12, x + w - 28]
      : [x + 10, x + w - 24];

    for (const wx of winPositions) {
      if (wx + 16 >= doorX - 3 && wx - 4 <= doorX + doorW + 4) continue;
      // Decorative shutters on left & right of window
      ctx.fillStyle = palette.roofDark;
      ctx.fillRect(wx - 5, winY - 1, 4, 15);
      ctx.fillRect(wx + 15, winY - 1, 4, 15);
      // Crisp window frame
      ctx.fillStyle = outline;
      ctx.fillRect(wx - 2, winY - 2, 18, 17);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(wx - 1, winY - 1, 16, 15);
      // Warm glowing vs sunlit sky glass
      const warmWindow = isPlayerHome || ((styleSeed + wx) % 3 === 0);
      ctx.fillStyle = warmWindow ? "#fde68a" : "#7dd3fc";
      ctx.fillRect(wx + 1, winY + 1, 12, 11);
      // Diagonal glass shine
      ctx.fillStyle = warmWindow ? "#fef9c3" : "#e0f2fe";
      ctx.fillRect(wx + 2, winY + 2, 5, 4);
      // Mullion crossbars
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(wx + 6, winY + 1, 2, 11);
      ctx.fillRect(wx + 1, winY + 6, 12, 2);
      // Flowerbox with vibrant blooms
      ctx.fillStyle = "#78350f";
      ctx.fillRect(wx - 2, winY + 14, 18, 5);
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(wx - 1, winY + 12, 16, 4);
      ctx.fillStyle = "#f472b6";
      ctx.fillRect(wx + 1, winY + 11, 3, 3);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(wx + 6, winY + 10, 3, 3);
      ctx.fillStyle = "#fb7185";
      ctx.fillRect(wx + 11, winY + 11, 3, 3);
    }

    // 6. Player's Home extra cozy yard details: little white picket corners + blue mailbox!
    if (isPlayerHome) {
      // Cute blue mailbox on the front right corner
      const mx = x + w - 10;
      const my = y + h - 8;
      ctx.fillStyle = "#78350f";
      ctx.fillRect(mx + 2, my + 4, 3, 9);
      ctx.fillStyle = outline;
      ctx.fillRect(mx - 2, my - 2, 11, 8);
      ctx.fillStyle = "#3b82f6";
      ctx.fillRect(mx - 1, my - 1, 9, 6);
      ctx.fillStyle = "#ef4444"; // little red mailbox flag up!
      ctx.fillRect(mx + 7, my - 4, 2, 5);
    }
  }

  function init() {
    if (cache.player) return cache;

    // Distinct Blue Player Sprite (outlined 16-bit boy in bright cobalt hoodie)
    cache.player = buildCharacterFrames({
      isGirl: false,
      hair: "#1e293b",
      hairHi: "#475569",
      skin: "#ffd7ba",
      skinShade: "#e5ae89",
      outfit: "#2563eb",
      outfitHi: "#60a5fa",
      outfitShade: "#1d4ed8",
      accent: "#f8fafc",
      bottom: "#1e3a5f",
      shoe: "#ffffff"
    });

    // 10 Distinct Outlined Cute Girl NPC Sprites
    const girlPalettes = [
      { isGirl: true, hairStyle: "twintails", hair: "#f59e0b", hairHi: "#fef08a", hairDark: "#b45309", outfit: "#ec4899", outfitHi: "#f9a8d4", outfitShade: "#be185d", accent: "#ffffff", bow: "#f43f5e", bottom: "#fce7f3", shoe: "#be185d" },
      { isGirl: true, hairStyle: "long", hair: "#7c2d12", hairHi: "#c2410c", hairDark: "#431407", outfit: "#a855f7", outfitHi: "#d8b4fe", outfitShade: "#7e22ce", accent: "#fde047", bow: "#fde047", bottom: "#f3e8ff", shoe: "#581c87" },
      { isGirl: true, hairStyle: "bob", hair: "#f472b6", hairHi: "#fbcfe8", hairDark: "#db2777", outfit: "#fb7185", outfitHi: "#fda4af", outfitShade: "#e11d48", accent: "#fff1f2", bow: "#ffffff", bottom: "#ffe4e6", shoe: "#9f1239" },
      { isGirl: true, hairStyle: "ponytail", hair: "#1e1b2e", hairHi: "#6d28d9", hairDark: "#0f0d1a", outfit: "#14b8a6", outfitHi: "#5eead4", outfitShade: "#0f766e", accent: "#fef08a", bow: "#facc15", bottom: "#ccfbf1", shoe: "#115e59" },
      { isGirl: true, hairStyle: "buns", hair: "#dc2626", hairHi: "#f87171", hairDark: "#991b1b", outfit: "#facc15", outfitHi: "#fef08a", outfitShade: "#ca8a04", accent: "#ffffff", bow: "#ef4444", bottom: "#fef9c3", shoe: "#854d0e" },
      { isGirl: true, hairStyle: "long", hair: "#c084fc", hairHi: "#f3e8ff", hairDark: "#7e22ce", outfit: "#f43f5e", outfitHi: "#fda4af", outfitShade: "#be123c", accent: "#ffe4e6", bow: "#ffffff", bottom: "#fff1f2", shoe: "#881337" },
      { isGirl: true, hairStyle: "twintails", hair: "#92400e", hairHi: "#d97706", hairDark: "#451a03", outfit: "#fb923c", outfitHi: "#fed7aa", outfitShade: "#c2410c", accent: "#fef3c7", bow: "#fbbf24", bottom: "#ffedd5", shoe: "#7c2d12" },
      { isGirl: true, hairStyle: "bob", hair: "#fde047", hairHi: "#fef9c3", hairDark: "#ca8a04", outfit: "#22c55e", outfitHi: "#86efac", outfitShade: "#15803d", accent: "#ffffff", bow: "#4ade80", bottom: "#dcfce7", shoe: "#14532d" },
      { isGirl: true, hairStyle: "ponytail", hair: "#581c87", hairHi: "#a855f7", hairDark: "#3b0764", outfit: "#e879f9", outfitHi: "#f5d0fe", outfitShade: "#a21caf", accent: "#fdf4ff", bow: "#f0abfc", bottom: "#fae8ff", shoe: "#701a75" },
      { isGirl: true, hairStyle: "buns", hair: "#334155", hairHi: "#64748b", hairDark: "#0f172a", outfit: "#f97316", outfitHi: "#fdba74", outfitShade: "#c2410c", accent: "#ffedd5", bow: "#fde047", bottom: "#fff7ed", shoe: "#9a3412" }
    ];

    cache.girls = girlPalettes.map((p) => buildCharacterFrames(p));
    cache.ticket = buildTicketSprite();
    cache.airplane = buildAirplaneSprite();
    cache.props = {
      trees: [buildTreeSprite(0), buildTreeSprite(1), buildTreeSprite(2), buildTreeSprite(3)],
      bush: buildBushSprite(),
      streetlight: buildStreetlightSprite(),
      bench: buildBenchSprite(),
      hydrant: buildHydrantSprite(),
      cars: [
        buildCarSprite("#ef4444"),
        buildCarSprite("#facc15"),
        buildCarSprite("#38bdf8"),
        buildCarSprite("#a855f7"),
        buildCarSprite("#22c55e")
      ]
    };
    return cache;
  }

  return {
    init,
    drawHouse,
    getCache: () => cache
  };
})();
