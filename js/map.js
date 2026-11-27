// Handcrafted, interconnected 16-bit pixel-art town map (~45 houses, roads, alleys, cul-de-sacs, park, airport)
window.TownMap = (() => {
  const { TILE_SIZE, MAP_COLS, MAP_ROWS } = GameConfig;

  // Tile types
  const TILE = {
    GRASS: 0,
    ROAD: 1,
    SIDEWALK: 2,
    BUILDING: 3,
    TREE: 4,
    PARK_PATH: 5,
    WATER: 6,
    AIRPORT_RUNWAY: 7,
    AIRPORT_GATE: 8,
    FENCE: 9
  };

  // Curated warm, cohesive 16-bit RPG house palettes (inspired by Stardew / EarthBound / GBA Pokémon)
  const HOUSE_PALETTES = [
    { roof: "#dc5a4c", roofDark: "#9e2f27", roofLight: "#f4887a", wall: "#fff5e4", trim: "#c7b199", door: "#7c2d12" }, // Warm Terracotta
    { roof: "#3b82f6", roofDark: "#1d4ed8", roofLight: "#7cb8ff", wall: "#f1f6fc", trim: "#b7c9dc", door: "#1e3a8a" }, // Cobalt Blue
    { roof: "#14a37f", roofDark: "#0b6e55", roofLight: "#5eead4", wall: "#fdfce8", trim: "#c9c4a3", door: "#065f46" }, // Seafoam Mint
    { roof: "#e89828", roofDark: "#a8620c", roofLight: "#fcd06b", wall: "#fff7ea", trim: "#d4b595", door: "#78350f" }, // Honey Ochre
    { roof: "#8b63e8", roofDark: "#5835ad", roofLight: "#c4b0ff", wall: "#f8f3ff", trim: "#c9b7e2", door: "#4c1d95" }, // Soft Wisteria
    { roof: "#e25c8f", roofDark: "#a82d5e", roofLight: "#f99ec0", wall: "#fff2f6", trim: "#dbb4c2", door: "#831843" }, // Rose Cottage
    { roof: "#8c5332", roofDark: "#5c3118", roofLight: "#bf8159", wall: "#fef4dc", trim: "#cbb492", door: "#451a03" }, // Cozy Cedar
    { roof: "#4c956c", roofDark: "#2c6345", roofLight: "#82c79d", wall: "#f5f7ea", trim: "#bcc5ab", door: "#1f4d35" }  // Sage Garden
  ];

  function createTown() {
    Sprites.init();

    const grid = Array.from({ length: MAP_ROWS }, () => new Uint8Array(MAP_COLS));
    const houses = [];
    const props = [];
    const streetlights = [];
    const chimneys = [];

    const setTile = (c, r, t) => {
      if (c >= 0 && c < MAP_COLS && r >= 0 && r < MAP_ROWS) {
        grid[r][c] = t;
      }
    };

    const fillRect = (c, r, w, h, t) => {
      for (let y = r; y < r + h; y++) {
        for (let x = c; x < c + w; x++) {
          setTile(x, y, t);
        }
      }
    };

    // 1. Base grass + outer tree border
    fillRect(0, 0, MAP_COLS, MAP_ROWS, TILE.GRASS);
    for (let c = 0; c < MAP_COLS; c++) {
      setTile(c, 0, TILE.TREE);
      setTile(c, MAP_ROWS - 1, TILE.TREE);
    }
    for (let r = 0; r < MAP_ROWS; r++) {
      setTile(0, r, TILE.TREE);
      setTile(MAP_COLS - 1, r, TILE.TREE);
    }

    // 2. Interconnected Road Network (2-tile avenues + 1-tile narrow alleys + cul-de-sacs)
    fillRect(2, 6, 46, 2, TILE.ROAD);   // North Avenue
    fillRect(2, 14, 46, 2, TILE.ROAD);  // Upper Mid Avenue
    fillRect(2, 22, 46, 2, TILE.ROAD);  // Central Avenue
    fillRect(2, 30, 46, 2, TILE.ROAD);  // South Avenue (leads to Airport Entrance)
    fillRect(2, 38, 37, 2, TILE.ROAD);  // Airport Boulevard

    fillRect(2, 2, 2, 38, TILE.ROAD);   // West Avenue
    fillRect(12, 2, 2, 38, TILE.ROAD);  // Maple Street
    fillRect(21, 2, 1, 38, TILE.ROAD);  // Narrow Pine Alley (1-tile wide)
    fillRect(29, 2, 2, 38, TILE.ROAD);  // Main Street
    fillRect(38, 2, 1, 38, TILE.ROAD);  // Narrow Cedar Shortcut (1-tile wide)
    fillRect(46, 2, 2, 30, TILE.ROAD);  // East Avenue

    // Cul-de-sac pockets
    fillRect(6, 35, 2, 3, TILE.ROAD);   // SW cul-de-sac
    fillRect(34, 11, 2, 3, TILE.ROAD);  // Upper-mid east cul-de-sac

    // 3. Sidewalks bordering roads
    const roadCopy = grid.map((row) => Uint8Array.from(row));
    for (let r = 1; r < MAP_ROWS - 1; r++) {
      for (let c = 1; c < MAP_COLS - 1; c++) {
        if (roadCopy[r][c] !== TILE.GRASS) continue;
        let adjRoad = false;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (roadCopy[r + dr][c + dc] === TILE.ROAD) {
              adjRoad = true;
              break;
            }
          }
          if (adjRoad) break;
        }
        if (adjRoad) setTile(c, r, TILE.SIDEWALK);
      }
    }

    // 4. Central Town Park Plaza (col 22..28, row 16..21)
    fillRect(22, 16, 7, 6, TILE.GRASS);
    fillRect(25, 16, 1, 6, TILE.PARK_PATH);
    fillRect(22, 18, 7, 2, TILE.PARK_PATH);
    fillRect(24, 17, 3, 4, TILE.PARK_PATH);
    setTile(25, 18, TILE.WATER);
    setTile(25, 19, TILE.WATER);

    const parkZone = {
      centerX: 25.5 * TILE_SIZE,
      centerY: 19 * TILE_SIZE,
      labelX: 25.5 * TILE_SIZE,
      labelY: 16.4 * TILE_SIZE
    };

    // 5. Airport Complex (bottom-right: cols 39..52, rows 31..40)
    fillRect(39, 32, 14, 9, TILE.GRASS);
    fillRect(40, 36, 13, 4, TILE.AIRPORT_RUNWAY);
    fillRect(40, 32, 7, 3, TILE.BUILDING); // Terminal
    fillRect(48, 32, 3, 3, TILE.BUILDING); // Control Tower
    fillRect(39, 31, 10, 1, TILE.SIDEWALK);
    fillRect(42, 31, 3, 1, TILE.AIRPORT_GATE);
    setTile(43, 32, TILE.AIRPORT_GATE);
    fillRect(39, 31, 1, 9, TILE.SIDEWALK);

    const airportZone = {
      x: 42 * TILE_SIZE,
      y: 31 * TILE_SIZE,
      w: 3 * TILE_SIZE,
      h: 2 * TILE_SIZE,
      centerX: 43.5 * TILE_SIZE,
      centerY: 31.6 * TILE_SIZE,
      terminal: { col: 40, row: 32, w: 7, h: 3 },
      tower: { col: 48, row: 32, w: 3, h: 3 },
      runway: { col: 40, row: 36, w: 13, h: 4 }
    };

    // 6. Place ~45 Colourful Houses
    let paletteIdx = 0;
    let playerHome = null;

    function addHouse(col, row, w, h, isPlayerHome = false) {
      for (let r = row; r < row + h; r++) {
        for (let c = col; c < col + w; c++) {
          if (grid[r][c] === TILE.ROAD || grid[r][c] === TILE.AIRPORT_GATE) return false;
        }
      }
      fillRect(col, row, w, h, TILE.BUILDING);
      const styleSeed = houses.length;
      const pal = isPlayerHome
        ? HOUSE_PALETTES[1]
        : HOUSE_PALETTES[paletteIdx++ % HOUSE_PALETTES.length];
      const houseObj = { col, row, w, h, palette: pal, isPlayerHome, styleSeed };
      houses.push(houseObj);
      if (isPlayerHome) playerHome = houseObj;

      // Register cozy chimney smoke source on ~45% of houses + player's house
      if (isPlayerHome || styleSeed % 2 === 0) {
        const style = isPlayerHome ? 0 : (styleSeed % 3);
        const chimX = style === 1
          ? col * TILE_SIZE + 18
          : (col + w) * TILE_SIZE - 16;
        const chimY = row * TILE_SIZE - 6;
        chimneys.push({ x: chimX, y: chimY, phase: styleSeed * 1.3 });
      }
      return true;
    }

    // Strip 0
    addHouse(5, 2, 4, 3, true); // PLAYER'S HOME
    addHouse(14, 2, 3, 3);
    addHouse(18, 2, 3, 3);
    addHouse(22, 2, 3, 3);
    addHouse(26, 2, 3, 3);
    addHouse(31, 2, 3, 3);
    addHouse(35, 2, 3, 3);
    addHouse(39, 2, 3, 3);
    addHouse(43, 2, 3, 3);
    addHouse(49, 2, 3, 3);

    // Strip 1
    addHouse(4, 9, 3, 3);
    addHouse(8, 9, 3, 3);
    addHouse(14, 9, 3, 3);
    addHouse(18, 9, 3, 3);
    addHouse(22, 9, 3, 3);
    addHouse(26, 9, 3, 3);
    addHouse(31, 9, 3, 3);
    addHouse(39, 9, 3, 3);
    addHouse(43, 9, 3, 3);
    addHouse(49, 9, 3, 3);

    // Strip 2 (Central Park at cols 22..28)
    addHouse(4, 17, 3, 3);
    addHouse(8, 17, 3, 3);
    addHouse(14, 17, 3, 3);
    addHouse(18, 17, 3, 3);
    addHouse(31, 17, 3, 3);
    addHouse(35, 17, 3, 3);
    addHouse(39, 17, 3, 3);
    addHouse(43, 17, 3, 3);
    addHouse(49, 17, 3, 3);

    // Strip 3
    addHouse(4, 25, 3, 3);
    addHouse(8, 25, 3, 3);
    addHouse(15, 25, 4, 3);
    addHouse(22, 25, 3, 3);
    addHouse(26, 25, 3, 3);
    addHouse(31, 25, 3, 3);
    addHouse(35, 25, 3, 3);
    addHouse(39, 25, 3, 3);
    addHouse(43, 25, 3, 3);
    addHouse(49, 25, 3, 3);

    // Strip 4
    addHouse(8, 33, 3, 3);
    addHouse(14, 33, 3, 3);
    addHouse(18, 33, 3, 3);
    addHouse(22, 33, 3, 3);
    addHouse(26, 33, 3, 3);
    addHouse(32, 33, 4, 3);

    // Narrow 1-tile pedestrian passages between paired houses
    const passageTiles = [
      [7, 8], [7, 9], [7, 10], [7, 11], [7, 12], [7, 13],
      [17, 8], [17, 9], [17, 10], [17, 11], [17, 12], [17, 13],
      [25, 8], [25, 9], [25, 10], [25, 11], [25, 12], [25, 13],
      [7, 16], [7, 17], [7, 18], [7, 19], [7, 20], [7, 21],
      [34, 16], [34, 17], [34, 18], [34, 19], [34, 20], [34, 21],
      [25, 24], [25, 25], [25, 26], [25, 27], [25, 28], [25, 29],
      [42, 24], [42, 25], [42, 26], [42, 27], [42, 28], [42, 29],
      [17, 32], [17, 33], [17, 34], [17, 35], [17, 36], [17, 37]
    ];
    for (const [c, r] of passageTiles) {
      if (grid[r][c] === TILE.GRASS || grid[r][c] === TILE.SIDEWALK) {
        setTile(c, r, TILE.PARK_PATH);
      }
    }

    const isWalkableTile = (t) =>
      t === TILE.ROAD || t === TILE.SIDEWALK || t === TILE.PARK_PATH || t === TILE.AIRPORT_GATE;

    // 7. Decorative Props: Trees (incl. cherry blossom & golden!), Bushes, Park Benches, Hydrants, Lamps, Cars
    const treeCandidates = [
      [11, 2], [4, 2], [48, 3], [51, 5],
      [36, 10], [36, 12], [5, 33], [4, 35], [14, 26],
      [20, 26], [22, 16], [28, 16], [22, 21], [28, 21],
      [48, 10], [51, 13], [48, 22], [51, 29], [31, 35],
      [36, 35], [4, 12], [4, 20], [4, 28], [39, 5], [17, 4]
    ];
    treeCandidates.forEach(([c, r], i) => {
      if (grid[r] && grid[r][c] === TILE.GRASS) {
        setTile(c, r, TILE.TREE);
        // Cherry blossom trees around Central Park!
        const isParkCorner = (c === 22 || c === 28) && (r === 16 || r === 21);
        const variant = isParkCorner ? 2 : (i % 5 === 4 ? 3 : i % 2);
        props.push({
          type: "tree",
          tx: c,
          ty: r,
          x: c * TILE_SIZE + TILE_SIZE / 2,
          y: r * TILE_SIZE + TILE_SIZE / 2,
          variant
        });
      }
    });

    // Park benches in Central Park!
    const benchSpots = [[23, 17], [27, 17], [23, 20], [27, 20]];
    for (const [c, r] of benchSpots) {
      if (grid[r] && grid[r][c] === TILE.GRASS) {
        setTile(c, r, TILE.FENCE);
        props.push({
          type: "bench",
          tx: c,
          ty: r,
          x: c * TILE_SIZE + TILE_SIZE / 2,
          y: r * TILE_SIZE + TILE_SIZE / 2
        });
      }
    }

    // Flowering bushes on scenic grass corners
    const bushCandidates = [
      [9, 4], [10, 4], [17, 3], [25, 3], [34, 3], [42, 3],
      [22, 17], [28, 17], [22, 20], [28, 20],
      [5, 36], [19, 27], [31, 33], [37, 33], [48, 19], [48, 27]
    ];
    bushCandidates.forEach(([c, r]) => {
      if (grid[r] && grid[r][c] === TILE.GRASS) {
        setTile(c, r, TILE.FENCE);
        props.push({
          type: "bush",
          tx: c,
          ty: r,
          x: c * TILE_SIZE + TILE_SIZE / 2,
          y: r * TILE_SIZE + TILE_SIZE / 2
        });
      }
    });

    // Cute red fire hydrants at select sidewalk corners (visual accent, small footprint)
    const hydrantSpots = [
      [11, 13], [20, 21], [31, 29], [14, 37], [39, 13]
    ];
    const hydrants = hydrantSpots.map(([c, r]) => ({
      x: c * TILE_SIZE + 8,
      y: r * TILE_SIZE + 10
    }));

    // Vintage streetlights at key intersections
    const lampSpots = [
      [4, 5], [11, 5], [20, 5], [28, 5], [37, 5], [45, 5],
      [4, 13], [14, 13], [28, 13], [39, 13], [45, 13],
      [4, 21], [14, 21], [28, 21], [39, 21], [45, 21],
      [4, 29], [14, 29], [28, 29], [39, 29], [45, 29],
      [4, 37], [14, 37], [28, 37], [37, 37]
    ];
    for (const [c, r] of lampSpots) {
      if (grid[r][c] === TILE.SIDEWALK || grid[r][c] === TILE.GRASS) {
        streetlights.push({
          tx: c,
          ty: r,
          x: c * TILE_SIZE + TILE_SIZE * 0.5,
          y: r * TILE_SIZE + TILE_SIZE * 0.5
        });
      }
    }

    // Parked cars on yard driveways (solid, never blocking roads or walkways)
    const carCandidates = [
      { c: 10, r: 3, variant: 2 },
      { c: 19, r: 26, variant: 0 },
      { c: 36, r: 11, variant: 1 },
      { c: 5, r: 34, variant: 3 },
      { c: 36, r: 34, variant: 4 }
    ];
    const parkedCars = [];
    for (const cs of carCandidates) {
      if (grid[cs.r] && grid[cs.r][cs.c] === TILE.GRASS) {
        setTile(cs.c, cs.r, TILE.FENCE);
        parkedCars.push({
          x: (cs.c + 0.5) * TILE_SIZE,
          y: (cs.r + 0.5) * TILE_SIZE,
          variant: cs.variant
        });
      }
    }

    // 8. Player Spawn (front driveway of Player's House, top-left)
    const playerSpawnTile = { col: 6, row: 5 };
    fillRect(5, 5, 4, 1, TILE.SIDEWALK);
    const playerSpawn = {
      x: (playerSpawnTile.col + 0.5) * TILE_SIZE,
      y: (playerSpawnTile.row + 0.5) * TILE_SIZE,
      col: playerSpawnTile.col,
      row: playerSpawnTile.row
    };

    // 9. BFS Reachability verification from Player Spawn
    const reachable = Array.from({ length: MAP_ROWS }, () => new Uint8Array(MAP_COLS));
    const distFromSpawn = Array.from({ length: MAP_ROWS }, () => new Int16Array(MAP_COLS).fill(-1));
    const q = [[playerSpawnTile.col, playerSpawnTile.row]];
    reachable[playerSpawnTile.row][playerSpawnTile.col] = 1;
    distFromSpawn[playerSpawnTile.row][playerSpawnTile.col] = 0;

    const dirs4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let head = 0;
    while (head < q.length) {
      const [cx, cy] = q[head++];
      const cd = distFromSpawn[cy][cx];
      for (const [dx, dy] of dirs4) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx <= 0 || nx >= MAP_COLS - 1 || ny <= 0 || ny >= MAP_ROWS - 1) continue;
        if (reachable[ny][nx]) continue;
        if (!isWalkableTile(grid[ny][nx])) continue;
        reachable[ny][nx] = 1;
        distFromSpawn[ny][nx] = cd + 1;
        q.push([nx, ny]);
      }
    }

    const reachableRoadTiles = [];
    const reachableWalkTiles = [];
    for (let r = 1; r < MAP_ROWS - 1; r++) {
      for (let c = 1; c < MAP_COLS - 1; c++) {
        if (!reachable[r][c]) continue;
        const t = grid[r][c];
        const d = distFromSpawn[r][c];
        reachableWalkTiles.push({ col: c, row: r, dist: d, tile: t });
        if (t === TILE.ROAD || t === TILE.PARK_PATH) {
          reachableRoadTiles.push({ col: c, row: r, dist: d, tile: t });
        }
      }
    }

    // 10. Pre-render static world canvas
    const worldW = MAP_COLS * TILE_SIZE;
    const worldH = MAP_ROWS * TILE_SIZE;
    const staticCanvas = document.createElement("canvas");
    staticCanvas.width = worldW;
    staticCanvas.height = worldH;
    const sctx = staticCanvas.getContext("2d");
    sctx.imageSmoothingEnabled = false;

    renderStaticWorld(sctx, grid, houses, airportZone, parkedCars, hydrants);

    // 11. Pre-render Minimap base canvas (4px per tile => 216 x 168)
    const miniScale = 4;
    const minimapBase = document.createElement("canvas");
    minimapBase.width = MAP_COLS * miniScale;
    minimapBase.height = MAP_ROWS * miniScale;
    const mctx = minimapBase.getContext("2d");
    mctx.imageSmoothingEnabled = false;
    renderMinimapBase(mctx, grid, houses, airportZone, miniScale);

    function isSolidTile(col, row) {
      if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return true;
      return !isWalkableTile(grid[row][col]);
    }

    function collidesCircle(px, py, radius) {
      const minC = Math.floor((px - radius) / TILE_SIZE);
      const maxC = Math.floor((px + radius) / TILE_SIZE);
      const minR = Math.floor((py - radius) / TILE_SIZE);
      const maxR = Math.floor((py + radius) / TILE_SIZE);
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          if (!isSolidTile(c, r)) continue;
          const rx = c * TILE_SIZE;
          const ry = r * TILE_SIZE;
          const closestX = Math.max(rx, Math.min(px, rx + TILE_SIZE));
          const closestY = Math.max(ry, Math.min(py, ry + TILE_SIZE));
          const dx = px - closestX;
          const dy = py - closestY;
          if (dx * dx + dy * dy < radius * radius) return true;
        }
      }
      return false;
    }

    return {
      TILE,
      grid,
      houses,
      playerHome,
      props,
      streetlights,
      chimneys,
      parkedCars,
      airportZone,
      parkZone,
      playerSpawn,
      reachable,
      distFromSpawn,
      reachableRoadTiles,
      reachableWalkTiles,
      worldW,
      worldH,
      staticCanvas,
      minimapBase,
      miniScale,
      isWalkableTile,
      isSolidTile,
      collidesCircle
    };
  }

  function renderStaticWorld(ctx, grid, houses, airportZone, parkedCars, hydrants) {
    const T = TILE_SIZE;
    const sprites = Sprites.getCache();
    const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

    // Pass 1: Detailed Ground Tiles
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const t = grid[r][c];
        const x = c * T;
        const y = r * T;
        const h = hash(c, r);

        if (t === TILE.ROAD) {
          // Deep warm slate asphalt
          ctx.fillStyle = "#373f51";
          ctx.fillRect(x, y, T, T);

          // Subtle asphalt pebble texture
          ctx.fillStyle = (h % 2 === 0) ? "#313849" : "#3e475b";
          ctx.fillRect(x + (h % 22), y + ((h >> 4) % 22), 3, 3);
          ctx.fillRect(x + ((h >> 8) % 22) + 4, y + ((h >> 12) % 22) + 4, 2, 2);

          const upRoad = r > 0 && grid[r - 1][c] === TILE.ROAD;
          const dnRoad = r < MAP_ROWS - 1 && grid[r + 1][c] === TILE.ROAD;
          const ltRoad = c > 0 && grid[r][c - 1] === TILE.ROAD;
          const rtRoad = c < MAP_COLS - 1 && grid[r][c + 1] === TILE.ROAD;

          // Beveled stone curb + soft gutter shadow onto asphalt
          if (!upRoad) {
            ctx.fillStyle = "#64748b";
            ctx.fillRect(x, y, T, 2);
            ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
            ctx.fillRect(x, y + 2, T, 3);
          }
          if (!dnRoad) {
            ctx.fillStyle = "#536073";
            ctx.fillRect(x, y + T - 2, T, 2);
            ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
            ctx.fillRect(x, y + T - 4, T, 2);
          }
          if (!ltRoad) {
            ctx.fillStyle = "#64748b";
            ctx.fillRect(x, y, 2, T);
            ctx.fillStyle = "rgba(15, 23, 42, 0.30)";
            ctx.fillRect(x + 2, y, 2, T);
          }
          if (!rtRoad) {
            ctx.fillStyle = "#536073";
            ctx.fillRect(x + T - 2, y, 2, T);
          }

          // Yellow dashed centerlines on 2-tile avenues
          ctx.fillStyle = "rgba(253, 224, 71, 0.78)";
          if (dnRoad && !upRoad && ltRoad && rtRoad && c % 2 === 0) {
            ctx.fillRect(x + 7, y + T - 2, 16, 3);
          }
          if (rtRoad && !ltRoad && upRoad && dnRoad && r % 2 === 0) {
            ctx.fillRect(x + T - 2, y + 7, 3, 16);
          }

          // Clean zebra crosswalk stripes entering main intersections
          const isHorizApproach = upRoad && dnRoad && (!ltRoad || !rtRoad) && (r === 5 || r === 8 || r === 13 || r === 16 || r === 21 || r === 24 || r === 29 || r === 32);
          if (isHorizApproach) {
            ctx.fillStyle = "rgba(248, 250, 252, 0.58)";
            for (let sx = 4; sx < T - 3; sx += 7) {
              ctx.fillRect(x + sx, y + 6, 4, T - 12);
            }
          }

          // Occasional subtle manhole cover on avenues
          if (h % 47 === 0 && upRoad && dnRoad && ltRoad && rtRoad) {
            ctx.fillStyle = "#262c3a";
            ctx.beginPath();
            ctx.arc(x + 16, y + 16, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#525b6e";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        } else if (t === TILE.SIDEWALK) {
          // Warm cream sandstone paving blocks with crisp joint shading
          ctx.fillStyle = "#e6dfd1";
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = "#f2ece0";
          ctx.fillRect(x + 1, y + 1, T / 2 - 2, T / 2 - 2);
          ctx.fillRect(x + T / 2 + 1, y + T / 2 + 1, T / 2 - 2, T / 2 - 2);
          ctx.fillStyle = "#cfc6b5";
          ctx.fillRect(x, y, T, 1);
          ctx.fillRect(x, y, 1, T);
          ctx.fillRect(x + T / 2, y, 1, T);
          ctx.fillRect(x, y + T / 2, T, 1);
        } else if (t === TILE.PARK_PATH) {
          // Charming cobblestone garden shortcut path
          ctx.fillStyle = "#dfcca8";
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = "#ecdec0";
          ctx.fillRect(x + 3, y + 3, 11, 11);
          ctx.fillRect(x + 17, y + 17, 11, 11);
          ctx.fillStyle = "#cbb58d";
          ctx.fillRect(x + 17, y + 4, 10, 9);
          ctx.fillRect(x + 4, y + 18, 10, 9);
        } else if (t === TILE.AIRPORT_RUNWAY) {
          // Rich dark tarmac with aviation markings
          ctx.fillStyle = "#222836";
          ctx.fillRect(x, y, T, T);
          if (h % 3 === 0) {
            ctx.fillStyle = "#283040";
            ctx.fillRect(x + (h % 20), y + ((h >> 3) % 20), 4, 4);
          }
          // Centerline dashes
          if (r === 37 && c >= 42 && c <= 51 && c % 2 === 0) {
            ctx.fillStyle = "#f1f5f9";
            ctx.fillRect(x + 5, y + T - 3, 22, 6);
          }
          // Threshold piano keys
          if (c === 40 && r >= 36 && r <= 39) {
            ctx.fillStyle = "#f8fafc";
            ctx.fillRect(x + 5, y + 4, 20, 8);
            ctx.fillRect(x + 5, y + 18, 20, 8);
          }
          // Yellow runway safety edge stripes
          if (r === 36) {
            ctx.fillStyle = "#facc15";
            ctx.fillRect(x, y + 2, T, 3);
          }
          if (r === 39) {
            ctx.fillStyle = "#facc15";
            ctx.fillRect(x, y + T - 5, T, 3);
          }
        } else if (t === TILE.AIRPORT_GATE) {
          // Inviting emerald departure boarding zone mat
          ctx.fillStyle = "#166534";
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = "#22c55e";
          ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
          ctx.fillStyle = "#4ade80";
          ctx.fillRect(x + 5, y + 5, T - 10, T - 10);
          // Subtle chevron pointing into departures
          ctx.fillStyle = "#dcfce7";
          ctx.fillRect(x + 12, y + 12, 8, 3);
          ctx.fillRect(x + 14, y + 15, 4, 3);
        } else if (t === TILE.WATER) {
          // Ornate stone-rimmed park fountain basin
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
          ctx.fillStyle = "#0284c7";
          ctx.fillRect(x + 5, y + 5, T - 10, T - 10);
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(x + 7, y + 7, T - 14, T - 14);
          ctx.fillStyle = "#7dd3fc";
          ctx.fillRect(x + 10, y + 9, 8, 4);
        } else {
          // Lush sunlit meadow grass (soft organic variation, zero harsh checkerboard!)
          const grassShades = ["#63b859", "#5eb254", "#68bd5e", "#5aad51"];
          ctx.fillStyle = grassShades[h % grassShades.length];
          ctx.fillRect(x, y, T, T);

          // Organic clover tufts & sunlit blades
          if (h % 3 === 0) {
            ctx.fillStyle = "#4d9c45";
            ctx.fillRect(x + 5 + (h % 14), y + 8 + ((h >> 3) % 12), 2, 5);
            ctx.fillRect(x + 8 + (h % 14), y + 10 + ((h >> 3) % 12), 2, 4);
          }
          if (h % 7 === 0) {
            ctx.fillStyle = "#80d473";
            ctx.fillRect(x + 14, y + 6, 4, 2);
            ctx.fillRect(x + 15, y + 8, 2, 2);
          }
          // Tiny meadow wildflowers
          if (h % 11 === 0) {
            const flowerColors = ["#fef08a", "#fbcfe8", "#ffffff", "#bfdbfe"];
            const fc = flowerColors[(h >> 4) % flowerColors.length];
            const fx = x + 6 + (h % 18);
            const fy = y + 6 + ((h >> 6) % 18);
            ctx.fillStyle = "#22c55e";
            ctx.fillRect(fx, fy + 2, 2, 3);
            ctx.fillStyle = fc;
            ctx.fillRect(fx - 1, fy, 4, 3);
            ctx.fillStyle = "#facc15";
            ctx.fillRect(fx, fy + 1, 2, 1);
          }
        }
      }
    }

    // Pass 1.5: Extra Central Park flowerbed borders
    const parkFlowerSpots = [
      [23, 16], [27, 16], [23, 21], [27, 21]
    ];
    for (const [fc, fr] of parkFlowerSpots) {
      const fx = fc * T + 4;
      const fy = fr * T + 6;
      ctx.fillStyle = "#78350f";
      ctx.fillRect(fx - 2, fy - 2, T - 4, T - 8);
      ctx.fillStyle = "#15803d";
      ctx.fillRect(fx, fy, T - 8, T - 12);
      const colors = ["#f472b6", "#fde047", "#fb7185", "#a78bfa", "#ffffff"];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = colors[(i + fc + fr) % colors.length];
        ctx.fillRect(fx + 2 + (i % 3) * 7, fy + 2 + Math.floor(i / 3) * 8, 4, 4);
      }
    }

    // Pass 2: Draw all 16-bit Houses
    for (const h of houses) {
      Sprites.drawHouse(ctx, h.col * T, h.row * T, h.w, h.h, h.palette, h.isPlayerHome, h.styleSeed);
    }

    // Pass 3: Draw Upgraded Airport Terminal & Control Tower (crisp architectural pixel art; signage rendered high-DPI in game.js!)
    drawAirportBuildings(ctx, airportZone);

    // Pass 4: Perimeter border trees
    for (let c = 0; c < MAP_COLS; c++) {
      ctx.drawImage(sprites.props.trees[c % 2], c * T - 6, -12);
      ctx.drawImage(sprites.props.trees[(c + 1) % 2], c * T - 6, (MAP_ROWS - 1) * T - 14);
    }
    for (let r = 1; r < MAP_ROWS - 1; r++) {
      ctx.drawImage(sprites.props.trees[r % 2], -6, r * T - 14);
      ctx.drawImage(sprites.props.trees[(r + 1) % 2], (MAP_COLS - 1) * T - 6, r * T - 14);
    }

    // Pass 5: Fire Hydrants & Parked Cars
    for (const hyd of hydrants) {
      ctx.drawImage(sprites.props.hydrant, Math.round(hyd.x - 10), Math.round(hyd.y - 16));
    }
    for (const car of parkedCars) {
      const carImg = sprites.props.cars[car.variant % sprites.props.cars.length];
      ctx.drawImage(carImg, Math.round(car.x - 24), Math.round(car.y - 16));
    }
  }

  function drawAirportBuildings(ctx, airportZone) {
    const T = TILE_SIZE;
    const outline = "#1a2030";
    const term = airportZone.terminal;
    const tx = term.col * T;
    const ty = term.row * T;
    const tw = term.w * T;
    const th = term.h * T;

    // Ground drop shadow
    ctx.fillStyle = "rgba(10, 18, 28, 0.32)";
    ctx.fillRect(tx + 7, ty + 10, tw, th - 2);

    // Outer building crisp outline
    ctx.fillStyle = outline;
    ctx.fillRect(tx - 2, ty - 2, tw + 4, th + 4);

    // Sleek light architectural concrete facade
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(tx, ty + 34, tw, th - 34);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(tx, ty + th - 8, tw, 8);

    // Modern stepped metallic roof with glass skylight bands
    ctx.fillStyle = "#334155";
    ctx.fillRect(tx, ty, tw, 36);
    ctx.fillStyle = "#475569";
    ctx.fillRect(tx + 4, ty + 4, tw - 8, 28);
    // Skylight glass panels on roof
    for (let sx = tx + 14; sx < tx + tw - 28; sx += 34) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(sx - 1, ty + 9, 24, 16);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(sx, ty + 10, 22, 14);
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(sx + 2, ty + 12, 8, 4);
    }
    // Signature emerald-and-gold airport trim stripe
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(tx, ty + 32, tw, 5);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(tx, ty + 37, tw, 2);

    // Panoramic atrium departure glass windows along south-facing apron
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(tx + 10, ty + 44, tw - 20, 32);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(tx + 12, ty + 46, tw - 24, 28);
    // Glass reflections & vertical steel mullions
    for (let gx = tx + 14; gx < tx + tw - 18; gx += 22) {
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(gx + 2, ty + 48, 8, 12);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(gx + 18, ty + 46, 3, 28);
    }

    // North-side Welcoming Glass Departure Canopy (right at row 31..32, col 43)
    const doorX = 43 * T;
    ctx.fillStyle = outline;
    ctx.fillRect(doorX - 18, ty - 6, T + 36, 16);
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(doorX - 16, ty - 4, T + 32, 12);
    ctx.fillStyle = "#4ade80";
    ctx.fillRect(doorX - 14, ty - 2, T + 28, 4);
    // Glowing sliding glass entrance doors
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(doorX + 2, ty + 6, T - 4, 24);
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(doorX + 5, ty + 8, 8, 18);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(doorX + T / 2 - 1, ty + 6, 2, 24);

    // Control Tower (cols 48..50, rows 32..34)
    const tow = airportZone.tower;
    const cx = tow.col * T;
    const cy = tow.row * T;
    const cw = tow.w * T;
    const ch = tow.h * T;

    ctx.fillStyle = "rgba(10, 18, 28, 0.32)";
    ctx.fillRect(cx + 9, cy + 10, cw - 6, ch - 2);

    // Tapered tower shaft
    ctx.fillStyle = outline;
    ctx.fillRect(cx + 16, cy + 28, cw - 32, ch - 26);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(cx + 18, cy + 30, cw - 36, ch - 30);
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(cx + 20, cy + 30, 10, ch - 30);
    // Red/white aviation stripe on shaft
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(cx + 18, cy + 46, cw - 36, 7);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx + 18, cy + 53, cw - 36, 7);

    // Observation cab
    ctx.fillStyle = outline;
    ctx.fillRect(cx + 4, cy + 2, cw - 8, 32);
    ctx.fillStyle = "#334155";
    ctx.fillRect(cx + 6, cy + 4, cw - 12, 28);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(cx + 10, cy + 12, cw - 20, 14);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(cx + 14, cy + 14, 14, 5);
    // Cab roof cap
    ctx.fillStyle = "#64748b";
    ctx.fillRect(cx + 4, cy + 2, cw - 8, 6);
  }

  function renderMinimapBase(ctx, grid, houses, airportZone, s) {
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const t = grid[r][c];
        let col = "#2a4933";
        if (t === TILE.ROAD) col = "#5b667a";
        else if (t === TILE.SIDEWALK || t === TILE.PARK_PATH) col = "#94a3b8";
        else if (t === TILE.BUILDING) col = "#475569";
        else if (t === TILE.TREE || t === TILE.FENCE) col = "#1a3322";
        else if (t === TILE.WATER) col = "#38bdf8";
        else if (t === TILE.AIRPORT_RUNWAY) col = "#1e293b";
        else if (t === TILE.AIRPORT_GATE) col = "#22c55e";
        ctx.fillStyle = col;
        ctx.fillRect(c * s, r * s, s, s);
      }
    }
    for (const h of houses) {
      ctx.fillStyle = h.isPlayerHome ? "#60a5fa" : h.palette.roof;
      ctx.fillRect(h.col * s, h.row * s, h.w * s, h.h * s);
    }
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(
      airportZone.terminal.col * s,
      airportZone.terminal.row * s,
      airportZone.terminal.w * s,
      airportZone.terminal.h * s
    );
  }

  return {
    TILE,
    createTown
  };
})();
