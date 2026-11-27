// Efficient BFS Flow-Field Pathfinding & Line-of-Sight Raycasting
window.Pathfinding = (() => {
  const { TILE_SIZE, MAP_COLS, MAP_ROWS } = GameConfig;
  const UNREACHABLE = 65535;

  // Compute BFS shortest-path distance field from (targetCol, targetRow) across walkable tiles
  function computeDistanceField(town, targetCol, targetRow) {
    const field = new Uint16Array(MAP_COLS * MAP_ROWS);
    field.fill(UNREACHABLE);

    const tc = Math.max(1, Math.min(MAP_COLS - 2, targetCol));
    const tr = Math.max(1, Math.min(MAP_ROWS - 2, targetRow));

    // If target tile itself is somehow solid, snap to nearest walkable neighbor
    let startC = tc;
    let startR = tr;
    if (town.isSolidTile(startC, startR)) {
      const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
      for (const [dx, dy] of offsets) {
        if (!town.isSolidTile(tc + dx, tr + dy)) {
          startC = tc + dx;
          startR = tr + dy;
          break;
        }
      }
    }

    if (town.isSolidTile(startC, startR)) return field;

    const queue = new Int32Array(MAP_COLS * MAP_ROWS);
    let head = 0;
    let tail = 0;
    const startIdx = startR * MAP_COLS + startC;
    field[startIdx] = 0;
    queue[tail++] = startIdx;

    while (head < tail) {
      const idx = queue[head++];
      const dist = field[idx] + 1;
      const c = idx % MAP_COLS;
      const r = (idx - c) / MAP_COLS;

      // 4-way neighbors
      if (c + 1 < MAP_COLS - 1) {
        const ni = idx + 1;
        if (field[ni] === UNREACHABLE && !town.isSolidTile(c + 1, r)) {
          field[ni] = dist;
          queue[tail++] = ni;
        }
      }
      if (c - 1 > 0) {
        const ni = idx - 1;
        if (field[ni] === UNREACHABLE && !town.isSolidTile(c - 1, r)) {
          field[ni] = dist;
          queue[tail++] = ni;
        }
      }
      if (r + 1 < MAP_ROWS - 1) {
        const ni = idx + MAP_COLS;
        if (field[ni] === UNREACHABLE && !town.isSolidTile(c, r + 1)) {
          field[ni] = dist;
          queue[tail++] = ni;
        }
      }
      if (r - 1 > 0) {
        const ni = idx - MAP_COLS;
        if (field[ni] === UNREACHABLE && !town.isSolidTile(c, r - 1)) {
          field[ni] = dist;
          queue[tail++] = ni;
        }
      }
    }

    return field;
  }

  // Pick the best next walkable tile center from (col, row) following a distance field
  function getNextStep(town, field, col, row, flankBias = 1) {
    if (col < 1 || col >= MAP_COLS - 1 || row < 1 || row >= MAP_ROWS - 1) return null;

    const curDist = field[row * MAP_COLS + col];
    let bestC = col;
    let bestR = row;
    let bestScore = curDist === UNREACHABLE ? Infinity : curDist;

    // Order cardinal directions differently by flankBias so NPCs fan out around blocks
    const cardinals = flankBias > 0
      ? [[1, 0], [0, 1], [-1, 0], [0, -1]]
      : [[0, -1], [-1, 0], [0, 1], [1, 0]];

    for (const [dx, dy] of cardinals) {
      const nc = col + dx;
      const nr = row + dy;
      if (town.isSolidTile(nc, nr)) continue;
      const d = field[nr * MAP_COLS + nc];
      if (d < bestScore) {
        bestScore = d;
        bestC = nc;
        bestR = nr;
      }
    }

    // Also allow clean corner-free diagonal step if it meaningfully cuts distance (smooth cornering!)
    const diags = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
    for (const [dx, dy] of diags) {
      const nc = col + dx;
      const nr = row + dy;
      if (town.isSolidTile(nc, nr)) continue;
      // Only allow diagonal if BOTH adjacent orthogonal tiles are walkable (zero corner snagging)
      if (town.isSolidTile(col + dx, row) || town.isSolidTile(col, row + dy)) continue;
      const d = field[nr * MAP_COLS + nc];
      if (d + 0.35 < bestScore) {
        bestScore = d + 0.35;
        bestC = nc;
        bestR = nr;
      }
    }

    return {
      col: bestC,
      row: bestR,
      x: (bestC + 0.5) * TILE_SIZE,
      y: (bestR + 0.5) * TILE_SIZE
    };
  }

  // Line-of-sight check (buildings and tall trees block vision)
  function hasLineOfSight(town, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return true;

    const steps = Math.ceil(dist / 10);
    const sx = dx / steps;
    const sy = dy / steps;
    const { BUILDING, TREE } = town.TILE;

    for (let i = 1; i < steps; i++) {
      const px = x1 + sx * i;
      const py = y1 + sy * i;
      const c = Math.floor(px / TILE_SIZE);
      const r = Math.floor(py / TILE_SIZE);
      if (c < 0 || c >= MAP_COLS || r < 0 || r >= MAP_ROWS) return false;
      const t = town.grid[r][c];
      if (t === BUILDING || t === TREE) return false;
    }
    return true;
  }

  // Check if an NPC can walk in a straight line to target without clipping solid walls
  function hasClearWalkPath(town, x1, y1, x2, y2, radius = 9) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) return true;
    const steps = Math.ceil(dist / 12);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (town.collidesCircle(x1 + dx * t, y1 + dy * t, radius)) {
        return false;
      }
    }
    return true;
  }

  // Find a walkable lead tile ahead of player for coordinated intercepting
  function findLeadTile(town, playerX, playerY, vx, vy, leadTiles = 5) {
    const baseC = Math.floor(playerX / TILE_SIZE);
    const baseR = Math.floor(playerY / TILE_SIZE);
    const speed = Math.hypot(vx, vy);
    if (speed < 10) return { col: baseC, row: baseR };

    const nx = vx / speed;
    const ny = vy / speed;

    for (let step = leadTiles; step >= 1; step--) {
      const tc = Math.round(baseC + nx * step);
      const tr = Math.round(baseR + ny * step);
      if (tc > 1 && tc < MAP_COLS - 2 && tr > 1 && tr < MAP_ROWS - 2 && !town.isSolidTile(tc, tr)) {
        return { col: tc, row: tr };
      }
    }
    return { col: baseC, row: baseR };
  }

  return {
    UNREACHABLE,
    computeDistanceField,
    getNextStep,
    hasLineOfSight,
    hasClearWalkPath,
    findLeadTile
  };
})();
