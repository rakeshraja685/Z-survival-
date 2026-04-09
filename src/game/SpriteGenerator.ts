/**
 * SpriteGenerator.ts
 * Generates a procedural spritesheet for the game to mimic the requested "Flash game" art style.
 */

export const SPRITE_SIZE = 32;
export const SHEET_WIDTH = 512;
export const SHEET_HEIGHT = 512;

export const PALETTE = {
  player: '#4b5320', // Olive Drab (DayZ camo feel)
  playerPants: '#3e3e3e', // Dark grey/black tactical pants
  playerSkin: '#d2b48c', // Tan skin
  playerVest: '#1c1c1c', // Tactical vest
  playerBoots: '#000000',
  zombie: '#4a4a4a', // Muted grey clothes
  zombieSkin: '#a9a9a9', // Pale grey skin
  backpack: '#556b2f', // Dark olive green backpack
  crowbar: '#606c6d',
  grass: '#2d3a2d', // Lush dark green
  grassAlt: '#3e4a34', // Lighter, dryer olive green
  dirt: '#4b3d30',
  asphalt: '#2c3e50',
  gravel: '#717d7e',
  concrete: '#5d6d7e', // Muted concrete
  wood: '#4a322d',
  tile: '#a39b98',
  brick: '#7b241c', // Muted brick
  blood: '#641e16', // Darker blood
  rust: '#7e5109',
  outline: '#000000',
};

export function generateSpriteSheet(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_WIDTH;
  canvas.height = SHEET_HEIGHT;
  const ctx = canvas.getContext('2d')!;

  // Fill background with neutral grey as requested
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);

  // Helper to draw a frame with outline
  const drawFrame = (x: number, y: number, drawFn: (ctx: CanvasRenderingContext2D) => void) => {
    ctx.save();
    ctx.translate(x * SPRITE_SIZE, y * SPRITE_SIZE);
    
    // Draw outline first (simple way: draw slightly larger or multiple times)
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    
    drawFn(ctx);

    // Global Grit/Noise for DayZ feel
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(Math.random() * 32, Math.random() * 32, 1, 1);
    }

    ctx.restore();
  };

  // --- PLAYER WALK (Row 0: Facing East, 8 frames) ---
  for (let frame = 0; frame < 8; frame++) {
    drawFrame(frame, 0, (c) => {
      const t = (frame / 8) * Math.PI * 2;
      const bounce = Math.abs(Math.sin(t)) * 1.2; // Subtle bounce
      const swing = Math.sin(t) * 4; // Natural swing
      const legSwing = Math.sin(t) * 5;

      c.save();
      c.translate(16, 16);
      // No lean, keep it upright for better 360 rotation feel
      c.translate(-16, -16);

      // Shadow
      c.fillStyle = 'rgba(0,0,0,0.15)';
      c.beginPath();
      c.ellipse(16, 26, 9, 3, 0, 0, Math.PI * 2);
      c.fill();

      // Legs/Pants
      c.fillStyle = PALETTE.playerPants;
      // Left Leg
      c.fillRect(11 + legSwing, 18 + bounce, 4, 7);
      c.strokeRect(11 + legSwing, 18 + bounce, 4, 7);
      // Right Leg
      c.fillRect(11 - legSwing, 18 + bounce, 4, 7);
      c.strokeRect(11 - legSwing, 18 + bounce, 4, 7);

      // Body/Shirt
      c.fillStyle = PALETTE.player;
      c.fillRect(8, 8 + bounce, 16, 11);
      c.strokeRect(8, 8 + bounce, 16, 11);

      // Tactical Vest
      c.fillStyle = PALETTE.playerVest;
      c.fillRect(9, 9 + bounce, 14, 8);
      c.strokeRect(9, 9 + bounce, 14, 8);

      // Arms (Swinging)
      c.fillStyle = PALETTE.player;
      // Back Arm
      c.fillRect(14 - swing, 10 + bounce, 4, 7);
      c.strokeRect(14 - swing, 10 + bounce, 4, 7);
      // Front Arm
      c.fillRect(14 + swing, 10 + bounce, 4, 7);
      c.strokeRect(14 + swing, 10 + bounce, 4, 7);

      // Head
      c.fillStyle = PALETTE.playerSkin;
      c.fillRect(11, 2 + bounce, 10, 8);
      c.strokeRect(11, 2 + bounce, 10, 8);
      
      // Cap
      c.fillStyle = '#2c3e50';
      c.fillRect(11, 2 + bounce, 10, 3);
      c.fillRect(18, 2 + bounce, 4, 2); // Brim

      // Backpack
      c.fillStyle = PALETTE.backpack;
      c.fillRect(4, 10 + bounce, 6, 9);
      c.strokeRect(4, 10 + bounce, 6, 9);

      c.restore();
    });
  }

  // --- PLAYER ATTACK (Row 4) ---
  for (let frame = 0; frame < 8; frame++) {
    drawFrame(frame, 4, (c) => {
      const angle = (frame / 8) * Math.PI * 1.5 - Math.PI * 0.25;
      const t = (frame / 8) * Math.PI;
      const bounce = Math.sin(t) * 2;

      // Shadow
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.beginPath(); c.ellipse(16, 26, 10, 4, 0, 0, Math.PI * 2); c.fill();

      // Legs
      c.fillStyle = PALETTE.playerPants;
      c.fillRect(8, 16, 6, 8);
      c.fillRect(18, 16, 6, 8);
      c.strokeRect(8, 16, 6, 8);
      c.strokeRect(18, 16, 6, 8);

      // Body
      c.fillStyle = PALETTE.player;
      c.fillRect(8, 8 + bounce, 16, 12);
      c.strokeRect(8, 8 + bounce, 16, 12);

      // Vest
      c.fillStyle = PALETTE.playerVest;
      c.fillRect(9, 10 + bounce, 14, 8);
      c.strokeRect(9, 10 + bounce, 14, 8);

      // Head
      c.fillStyle = PALETTE.playerSkin;
      c.fillRect(11, 2 + bounce, 10, 8);
      c.strokeRect(11, 2 + bounce, 10, 8);
      
      // Cap
      c.fillStyle = '#2c3e50';
      c.fillRect(11, 2 + bounce, 10, 3);

      // Crowbar
      c.save();
      c.translate(16, 16 + bounce);
      c.rotate(angle);
      c.fillStyle = PALETTE.crowbar;
      c.fillRect(0, -2, 22, 4);
      c.strokeRect(0, -2, 22, 4);
      c.restore();

      // Backpack
      c.fillStyle = PALETTE.backpack;
      c.fillRect(4, 10 + bounce, 6, 10);
      c.strokeRect(4, 10 + bounce, 6, 10);
    });
  }

  // --- PLAYER SCAVENGE (Row 5) ---
  for (let frame = 0; frame < 8; frame++) {
    drawFrame(frame, 5, (c) => {
      const bend = Math.sin((frame / 8) * Math.PI) * 6;
      
      // Shadow
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.beginPath(); c.ellipse(16, 26, 10, 4, 0, 0, Math.PI * 2); c.fill();

      // Legs
      c.fillStyle = PALETTE.playerPants;
      c.fillRect(8, 16, 6, 8);
      c.fillRect(18, 16, 6, 8);
      c.strokeRect(8, 16, 6, 8);
      c.strokeRect(18, 16, 6, 8);

      // Body (Bending)
      c.fillStyle = PALETTE.player;
      c.fillRect(8, 8 + bend, 16, 12);
      c.strokeRect(8, 8 + bend, 16, 12);

      // Head
      c.fillStyle = PALETTE.playerSkin;
      c.fillRect(11, 2 + bend, 10, 8);
      c.strokeRect(11, 2 + bend, 10, 8);

      // Backpack
      c.fillStyle = PALETTE.backpack;
      c.fillRect(4, 10 + bend, 6, 10);
      c.strokeRect(4, 10 + bend, 6, 10);
    });
  }

  // --- ZOMBIE TYPES ---
  const zombieTypes = [
    { name: 'Standard', color: PALETTE.zombie, skin: PALETTE.zombieSkin, row: 6 },
    { name: 'Runner', color: '#2c3e50', skin: '#95a5a6', row: 14 },
    { name: 'Spitter', color: '#556b2f', skin: '#8fbc8f', row: 18 },
    { name: 'Screamer', color: '#7f8c8d', skin: '#dcdcdc', row: 22 },
    { name: 'Tank', color: '#1c1c1c', skin: '#708090', row: 26 },
    { name: 'Stalker', color: '#000000', skin: '#2f4f4f', row: 30 },
    { name: 'Explosive', color: '#8b4513', skin: '#cd853f', row: 34 },
    { name: 'Bloater', color: '#2f4f4f', skin: '#556b2f', row: 38 },
    { name: 'Shrieker', color: '#483d8b', skin: '#9370db', row: 42 },
    { name: 'Crawler', color: '#3e2723', skin: '#8d6e63', row: 46 },
    { name: 'Juggernaut', color: '#000000', skin: '#8b0000', row: 52 },
    { name: 'Hive Lord', color: '#2c003e', skin: '#6a0095', row: 56 },
    { name: 'Wraith', color: '#1a1a1a', skin: '#4a4a4a', row: 60 },
  ];

  zombieTypes.forEach(type => {
    for (let dir = 0; dir < 4; dir++) {
      for (let frame = 0; frame < 8; frame++) {
        drawFrame(frame, type.row + dir, (c) => {
          const t = (frame / 8) * Math.PI * 2;
          // Shuffling animation offsets
          const shuffle = Math.sin(t) * 1.5;
          const limbSwing = Math.cos(t) * 5;
          
          // Slight color variation for each zombie
          const baseColor = type.color;
          
          // Size variations
          let size = 16;
          let offset = 0;
          if (type.name === 'Tank') { size = 20; offset = -2; }
          if (type.name === 'Bloater') { size = 22; offset = -1; }
          if (type.name === 'Crawler') { size = 12; offset = 6; }
          if (type.name === 'Juggernaut') { size = 28; offset = -4; }
          if (type.name === 'Hive Lord') { size = 24; offset = -2; }

          // Shadow
          c.fillStyle = 'rgba(0,0,0,0.15)';
          c.beginPath();
          c.ellipse(16, 26 + offset, size/2, 3, 0, 0, Math.PI * 2);
          c.fill();

          // Legs (Tattered)
          c.fillStyle = '#2c3e50'; 
          if (type.name !== 'Crawler') {
            const lLegY = 16 + Math.max(0, Math.sin(t)) * 3;
            const rLegY = 16 + Math.max(0, Math.sin(t + Math.PI)) * 3;
            c.fillRect(16 - size/3, lLegY + offset, size/4, 7); // Left leg
            c.fillRect(16 + size/12, rLegY + offset, size/4, 7); // Right leg
            c.strokeRect(16 - size/3, lLegY + offset, size/4, 7);
            c.strokeRect(16 + size/12, rLegY + offset, size/4, 7);
          }

          // Body
          c.fillStyle = baseColor;
          if (frame % 2 === 0) c.globalAlpha = 0.9;
          const hunch = dir === 2 ? 1 : 0; 
          c.fillRect(16 - size/2, 16 - size/2 + shuffle + offset + hunch, size, size);
          c.globalAlpha = 1.0;
          c.strokeRect(16 - size/2, 16 - size/2 + shuffle + offset + hunch, size, size);
          
          // Arms (Limp/Reaching)
          c.fillStyle = type.skin;
          if (type.name !== 'Crawler') {
            if (dir === 2) { // South
              c.fillRect(16 - size/2 - 3, 12 + shuffle + limbSwing/2, 3, 9); // Left arm
              c.fillRect(16 + size/2, 12 + shuffle - limbSwing/2, 3, 9); // Right arm
              c.strokeRect(16 - size/2 - 3, 12 + shuffle + limbSwing/2, 3, 9);
              c.strokeRect(16 + size/2, 12 + shuffle - limbSwing/2, 3, 9);
            } else if (dir === 1) { // East
              c.fillRect(16 + size/2, 12 + shuffle, 9, 3); 
              c.strokeRect(16 + size/2, 12 + shuffle, 9, 3);
            } else if (dir === 3) { // West
              c.fillRect(16 - size/2 - 9, 12 + shuffle, 9, 3);
              c.strokeRect(16 - size/2 - 9, 12 + shuffle, 9, 3);
            }
            
            // Blood on hands
            c.fillStyle = '#8b0000';
            if (dir === 2) {
              c.fillRect(16 - size/2 - 3, 20 + shuffle + limbSwing/2, 3, 2);
              c.fillRect(16 + size/2, 20 + shuffle - limbSwing/2, 3, 2);
            }
          }

          // Tattered clothing effect & Blood stains
          c.fillStyle = 'rgba(0,0,0,0.3)';
          const seed = (frame * 137) % 100;
          for (let i = 0; i < 3; i++) {
            const rx = ((seed + i * 23) % 100) / 100 * size;
            const ry = ((seed + i * 37) % 100) / 100 * size;
            c.fillRect(16 - size/2 + rx, 16 - size/2 + ry, 2, 2);
          }
          c.fillStyle = 'rgba(139, 0, 0, 0.5)'; // Dark blood
          if (seed % 2 === 0) {
            c.fillRect(16 - size/4, 16 - size/4 + shuffle, 4, 4);
          }

          c.fillStyle = type.skin;
          let headSize = 12;
          if (type.name === 'Tank') headSize = 14;
          if (type.name === 'Bloater') headSize = 10;
          if (type.name === 'Crawler') headSize = 8;
          if (type.name === 'Shrieker') headSize = 16;
          if (type.name === 'Juggernaut') headSize = 18;
          if (type.name === 'Hive Lord') headSize = 20;

          const headJitter = Math.sin(frame * 2) * 0.5;
          c.fillRect(16 - headSize/2, 4 + shuffle + offset + headJitter, headSize, 8);
          c.strokeRect(16 - headSize/2, 4 + shuffle + offset + headJitter, headSize, 8);
          
          // Menacing eyes
          c.fillStyle = '#ff0000';
          if (dir === 2) { // South
            c.fillRect(16 - headSize/4 - 1, 6 + shuffle + offset + headJitter, 2, 2);
            c.fillRect(16 + headSize/4 - 1, 6 + shuffle + offset + headJitter, 2, 2);
            // Hanging jaw
            c.fillStyle = '#000';
            c.fillRect(16 - headSize/4, 10 + shuffle + offset + headJitter, headSize/2, 2);
          }
          
          // Patchy hair
          c.fillStyle = '#1a1a1a';
          if (seed % 3 === 0) {
            c.fillRect(16 - headSize/2, 4 + shuffle + offset + headJitter, headSize, 2);
          }
          
          // Add some unique details
          if (type.name === 'Runner') {
            c.fillStyle = '#f39c12';
            c.fillRect(12, 10 + shuffle, 8, 4); // Glowing eyes/mark
          }
          if (type.name === 'Spitter') {
            c.fillStyle = '#2ecc71';
            c.fillRect(14, 6 + shuffle, 4, 4); // Acid dripping
          }
          if (type.name === 'Screamer' || type.name === 'Shrieker') {
            c.fillStyle = '#c0392b';
            c.fillRect(12, 12 + shuffle, 8, 8); // Large mouth
          }
          if (type.name === 'Tank') {
            c.fillStyle = '#7f8c8d';
            c.fillRect(8, 14 + shuffle, 16, 4); // Armor plating
          }
          if (type.name === 'Explosive') {
            c.fillStyle = '#c0392b';
            c.fillRect(14, 14 + shuffle, 4, 4); // TNT/Bomb
          }
          if (type.name === 'Bloater') {
            c.fillStyle = '#d4ac0d';
            c.fillRect(10, 12 + shuffle, 12, 12); // Swollen belly
          }
          if (type.name === 'Juggernaut') {
            c.fillStyle = '#922b21';
            c.fillRect(4, 16 + shuffle, 24, 8); // Spiked armor
          }
          if (type.name === 'Hive Lord') {
            c.fillStyle = '#f4d03f';
            c.fillRect(14, 2 + shuffle, 4, 4); // Crown/Third eye
          }
        });
      }
    }
  });

  // --- PLAYER SHOOT (Row 10) ---
  for (let frame = 0; frame < 8; frame++) {
    drawFrame(frame, 10, (c) => {
      const recoil = frame === 1 ? -4 : 0;
      const t = (frame / 8) * Math.PI;
      const bounce = Math.sin(t) * 1;

      // Shadow
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.beginPath(); c.ellipse(16, 26, 10, 4, 0, 0, Math.PI * 2); c.fill();

      // Legs
      c.fillStyle = PALETTE.playerPants;
      c.fillRect(8, 16, 6, 8);
      c.fillRect(18, 16, 6, 8);
      c.strokeRect(8, 16, 6, 8);
      c.strokeRect(18, 16, 6, 8);

      // Body
      c.fillStyle = PALETTE.player;
      c.fillRect(8, 8 + bounce, 16, 12);
      c.strokeRect(8, 8 + bounce, 16, 12);

      // Vest
      c.fillStyle = PALETTE.playerVest;
      c.fillRect(9, 10 + bounce, 14, 8);
      c.strokeRect(9, 10 + bounce, 14, 8);

      // Head
      c.fillStyle = PALETTE.playerSkin;
      c.fillRect(11, 2 + bounce, 10, 8);
      c.strokeRect(11, 2 + bounce, 10, 8);

      // Pistol
      c.save();
      c.translate(18 + recoil, 12 + bounce);
      c.fillStyle = '#333';
      c.fillRect(0, 0, 14, 6);
      c.strokeRect(0, 0, 14, 6);
      if (frame === 1) { // Muzzle flash
        c.fillStyle = '#ff0';
        c.beginPath(); c.arc(16, 3, 8, 0, Math.PI * 2); c.fill();
      }
      c.restore();

      // Backpack
      c.fillStyle = PALETTE.backpack;
      c.fillRect(4, 10 + bounce, 6, 10);
      c.strokeRect(4, 10 + bounce, 6, 10);
    });
  }

  // --- MAP TILES (Row 11-12) ---
  const tiles = [
    { name: 'grass', color: PALETTE.grass },
    { name: 'grassAlt', color: PALETTE.grassAlt },
    { name: 'dirt', color: PALETTE.dirt },
    { name: 'asphalt', color: PALETTE.asphalt },
    { name: 'gravel', color: PALETTE.gravel },
    { name: 'blood', color: PALETTE.blood },
  ];
  tiles.forEach((t, i) => {
    drawFrame(i % 3, 11 + Math.floor(i / 3), (c) => {
      c.fillStyle = t.color;
      c.fillRect(0, 0, 32, 32);
      
      // Add texture details
      if (t.name === 'grass' || t.name === 'grassAlt') {
        for (let j = 0; j < 12; j++) {
          c.fillStyle = 'rgba(0,0,0,0.2)';
          c.fillRect(Math.random() * 28, Math.random() * 28, 2, Math.random() * 6 + 2);
        }
      }
      if (t.name === 'dirt' || t.name === 'gravel') {
        for (let j = 0; j < 15; j++) {
          c.fillStyle = 'rgba(0,0,0,0.15)';
          c.beginPath();
          c.arc(Math.random() * 32, Math.random() * 32, Math.random() * 2 + 1, 0, Math.PI * 2);
          c.fill();
        }
      }
      if (t.name === 'asphalt') {
        c.strokeStyle = 'rgba(255,255,255,0.05)';
        c.beginPath();
        c.moveTo(0, 16); c.lineTo(32, 16);
        c.stroke();
      }
      if (t.name === 'blood') {
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.fillRect(0, 0, 32, 32);
        for (let j = 0; j < 8; j++) {
          c.fillStyle = PALETTE.blood;
          c.beginPath();
          c.arc(Math.random() * 32, Math.random() * 32, Math.random() * 10, 0, Math.PI * 2);
          c.fill();
        }
      }
      
      // Add some "grit" and noise
      for (let j = 0; j < 10; j++) {
        c.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.05)';
        c.fillRect(Math.random() * 30, Math.random() * 30, 2, 2);
      }
    });
  });

  // --- WALLS & ROOFS (Row 50-51) ---
  // Brick Wall
  drawFrame(0, 50, (c) => {
    c.fillStyle = PALETTE.brick;
    c.fillRect(0, 0, 32, 32);
    c.strokeStyle = 'rgba(0,0,0,0.5)';
    c.lineWidth = 1;
    
    // Brick pattern
    for (let y = 0; y < 32; y += 8) {
      c.beginPath();
      c.moveTo(0, y); c.lineTo(32, y);
      c.stroke();
      for (let x = (y % 16 === 0 ? 0 : 8); x < 32; x += 16) {
        c.beginPath();
        c.moveTo(x, y); c.lineTo(x, y + 8);
        c.stroke();
      }
    }
    
    // Weathering/Dirt
    c.fillStyle = 'rgba(0,0,0,0.2)';
    for (let i = 0; i < 5; i++) {
      const rx = (i * 7) % 32;
      const ry = (i * 13) % 32;
      c.fillRect(rx, ry, 4, 4);
    }
    
    // Cracks
    c.strokeStyle = 'rgba(0,0,0,0.4)';
    c.beginPath();
    c.moveTo(4, 4); c.lineTo(10, 12); c.lineTo(6, 20);
    c.stroke();
    
    c.strokeRect(0, 0, 32, 32);
  });

  // Concrete Wall
  drawFrame(1, 50, (c) => {
    c.fillStyle = PALETTE.concrete;
    c.fillRect(0, 0, 32, 32);
    
    // Noise/Texture
    c.fillStyle = 'rgba(0,0,0,0.1)';
    for (let i = 0; i < 20; i++) {
      c.fillRect((i * 11) % 32, (i * 17) % 32, 2, 2);
    }
    
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.strokeRect(4, 4, 24, 24);
    
    // Stains/Rust
    c.fillStyle = PALETTE.rust + '33';
    c.fillRect(10, 0, 4, 20);
    c.fillRect(20, 10, 2, 22);
    
    c.strokeRect(0, 0, 32, 32);
  });

  // Roof (Corrugated Metal)
  drawFrame(0, 51, (c) => {
    c.fillStyle = '#444';
    c.fillRect(0, 0, 32, 32);
    
    for (let i = 0; i < 32; i += 4) {
      // Highlights
      c.fillStyle = 'rgba(255,255,255,0.05)';
      c.fillRect(i, 0, 2, 32);
      // Shadows
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(i + 2, 0, 2, 32);
    }
    
    // Rust patches
    c.fillStyle = PALETTE.rust + '44';
    c.fillRect(4, 10, 8, 6);
    c.fillRect(20, 20, 6, 8);
    
    c.strokeStyle = 'rgba(0,0,0,0.5)';
    c.strokeRect(0, 0, 32, 32);
  });

  // Wood Floor
  drawFrame(1, 51, (c) => {
    c.fillStyle = PALETTE.wood;
    c.fillRect(0, 0, 32, 32);
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    for (let i = 0; i < 32; i += 8) {
      c.beginPath();
      c.moveTo(i, 0); c.lineTo(i, 32);
      c.stroke();
      // Grain
      c.fillStyle = 'rgba(0,0,0,0.1)';
      c.fillRect(i + 2, 0, 1, 32);
    }
  });

  // Tile Floor
  drawFrame(2, 51, (c) => {
    c.fillStyle = PALETTE.tile;
    c.fillRect(0, 0, 32, 32);
    c.strokeStyle = 'rgba(0,0,0,0.2)';
    for (let i = 0; i < 32; i += 16) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 32); c.stroke();
      c.beginPath(); c.moveTo(0, i); c.lineTo(32, i); c.stroke();
    }
    // Grime
    c.fillStyle = 'rgba(0,0,0,0.05)';
    c.fillRect(0, 0, 16, 16);
    c.fillRect(16, 16, 16, 16);
  });

  // --- PROPS / ITEMS (Row 13) ---
  // Ammo (ItemType.AMMO)
  drawFrame(0, 13, (c) => {
    c.fillStyle = '#f1c40f';
    c.fillRect(10, 10, 12, 12);
    c.strokeRect(10, 10, 12, 12);
    c.fillStyle = '#000';
    c.fillRect(14, 12, 4, 8);
  });
  // Food (ItemType.FOOD)
  drawFrame(1, 13, (c) => {
    c.fillStyle = '#e67e22';
    c.fillRect(8, 12, 16, 12);
    c.strokeRect(8, 12, 16, 12);
    c.fillStyle = '#fff';
    c.fillRect(10, 14, 12, 4);
  });
  // Water (ItemType.WATER)
  drawFrame(2, 13, (c) => {
    c.fillStyle = '#3498db';
    c.beginPath(); c.arc(16, 20, 8, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillRect(12, 8, 8, 8);
    c.strokeRect(12, 8, 8, 8);
  });
  // Medkit (ItemType.MEDKIT)
  drawFrame(3, 13, (c) => {
    c.fillStyle = '#ecf0f1';
    c.fillRect(6, 8, 20, 16);
    c.strokeRect(6, 8, 20, 16);
    c.fillStyle = '#e74c3c';
    c.fillRect(14, 10, 4, 12);
    c.fillRect(10, 14, 12, 4);
  });

  // Scrap (ItemType.SCRAP)
  drawFrame(4, 13, (c) => {
    c.fillStyle = '#7f8c8d';
    c.fillRect(8, 8, 16, 16);
    c.strokeRect(8, 8, 16, 16);
    c.fillStyle = '#95a5a6';
    c.fillRect(10, 10, 6, 6);
  });
  // Cloth (ItemType.CLOTH)
  drawFrame(5, 13, (c) => {
    c.fillStyle = '#bdc3c7';
    c.fillRect(6, 10, 20, 12);
    c.strokeRect(6, 10, 20, 12);
    c.strokeStyle = 'rgba(0,0,0,0.1)';
    c.beginPath(); c.moveTo(10, 10); c.lineTo(10, 22); c.stroke();
    c.beginPath(); c.moveTo(16, 10); c.lineTo(16, 22); c.stroke();
  });
  // Alcohol (ItemType.ALCOHOL)
  drawFrame(6, 13, (c) => {
    c.fillStyle = '#1abc9c';
    c.fillRect(12, 12, 8, 16);
    c.strokeRect(12, 12, 8, 16);
    c.fillRect(14, 6, 4, 6);
    c.strokeRect(14, 6, 4, 6);
  });

  // --- CONTAINERS (Row 15) ---
  // Crate
  drawFrame(0, 15, (c) => {
    c.fillStyle = '#5d4037';
    c.fillRect(4, 4, 24, 24);
    c.strokeRect(4, 4, 24, 24);
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.moveTo(4, 4); c.lineTo(28, 28);
    c.moveTo(28, 4); c.lineTo(4, 28);
    c.stroke();
  });
  // Barrel
  drawFrame(1, 15, (c) => {
    c.fillStyle = '#7f8c8d';
    c.beginPath();
    c.ellipse(16, 16, 10, 14, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.2)';
    c.beginPath();
    c.moveTo(6, 10); c.lineTo(26, 10);
    c.moveTo(6, 22); c.lineTo(26, 22);
    c.stroke();
  });

  // --- DOORS (Row 16) ---
  // Open Door (Threshold)
  drawFrame(0, 16, (c) => {
    // Door threshold
    c.fillStyle = '#444';
    c.fillRect(0, 24, 32, 8);
    c.strokeRect(0, 24, 32, 8);
    // Door frame
    c.fillStyle = '#5d4037';
    c.fillRect(0, 0, 4, 32);
    c.fillRect(28, 0, 4, 32);
    c.fillRect(0, 0, 32, 4);
    // Open space indicator
    c.fillStyle = 'rgba(74, 222, 128, 0.1)';
    c.fillRect(4, 4, 24, 28);
  });

  // Closed Door
  drawFrame(1, 16, (c) => {
    // Frame
    c.fillStyle = '#3e2723';
    c.fillRect(0, 0, 32, 32);
    c.strokeStyle = '#000';
    c.strokeRect(0, 0, 32, 32);
    
    // Panels
    c.fillStyle = '#5d4037';
    c.fillRect(4, 4, 10, 10);
    c.fillRect(18, 4, 10, 10);
    c.fillRect(4, 18, 10, 10);
    c.fillRect(18, 18, 10, 10);
    c.strokeRect(4, 4, 10, 10);
    c.strokeRect(18, 4, 10, 10);
    c.strokeRect(4, 18, 10, 10);
    c.strokeRect(18, 18, 10, 10);
    
    // Handle
    c.fillStyle = '#f1c40f';
    c.beginPath(); c.arc(28, 16, 2, 0, Math.PI * 2); c.fill();
  });

  return canvas;
}
