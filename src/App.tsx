import React, { useEffect, useRef, useState } from 'react';
import { generateSpriteSheet, SPRITE_SIZE } from './game/SpriteGenerator';
import { GameWorld, Direction, WeaponType, WEAPONS, ZombieType, CRAFTING_RECIPES, WeatherType } from './game/Engine';
import { Heart, Package, Skull, Zap, Sword, Search, Crosshair, RefreshCw, Shield, Droplets, Utensils, Hammer, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

function LockpickMinigame({ onComplete }: { onComplete: (success: boolean) => void }) {
  const [pos, setPos] = useState(0);
  const [dir, setDir] = useState(1);
  const targetStart = 40;
  const targetEnd = 60;
  const speed = 150;

  useEffect(() => {
    let lastTime = performance.now();
    let frameId: number;

    const loop = (time: number) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      setPos(prev => {
        let next = prev + dir * speed * dt;
        if (next > 100) {
          next = 100;
          setDir(-1);
        } else if (next < 0) {
          next = 0;
          setDir(1);
        }
        return next;
      });

      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [dir]);

  const handleStop = () => {
    const success = pos >= targetStart && pos <= targetEnd;
    onComplete(success);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/80 z-[100] backdrop-blur-sm">
      <div className="bg-[#1a1a1a] border-2 border-white/20 p-8 rounded-2xl w-80 shadow-2xl">
        <h2 className="text-xl font-black mb-6 text-center tracking-tighter uppercase">Lockpicking...</h2>
        
        <div className="relative h-8 bg-gray-800 rounded-full overflow-hidden mb-8 border border-white/10">
          {/* Target Zone */}
          <div 
            className="absolute h-full bg-yellow-500/40 border-x border-yellow-500/60"
            style={{ left: `${targetStart}%`, width: `${targetEnd - targetStart}%` }}
          />
          
          {/* Moving Marker */}
          <motion.div 
            className="absolute top-0 bottom-0 w-2 bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)]"
            style={{ left: `${pos}%` }}
          />
        </div>

        <button 
          onClick={handleStop}
          className="w-full py-4 bg-white text-black font-black uppercase tracking-widest rounded-xl hover:bg-yellow-400 transition-colors active:scale-95"
        >
          Stop
        </button>

        <p className="mt-4 text-[10px] text-gray-500 text-center uppercase font-bold">
          Stop the marker in the yellow zone for better loot!
        </p>
      </div>
    </div>
  );
}

function CraftingMenu({ world, onClose }: { world: GameWorld, onClose: () => void }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/80 z-[100] backdrop-blur-sm p-4">
      <div className="bg-[#1a1a1a] border-2 border-white/20 p-6 rounded-2xl w-full max-w-md shadow-2xl relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-white/50 hover:text-white">
          <X className="w-6 h-6" />
        </button>
        <h2 className="text-2xl font-black mb-6 tracking-tighter uppercase flex items-center gap-2">
          <Hammer className="w-6 h-6" /> Crafting
        </h2>
        
        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
          {CRAFTING_RECIPES.map(recipe => {
            const inventoryCounts: Record<string, number> = {};
            world.player.inventory.forEach(item => {
              inventoryCounts[item] = (inventoryCounts[item] || 0) + 1;
            });

            const canCraft = Object.entries(recipe.ingredients).every(([ing, count]) => (inventoryCounts[ing] || 0) >= count);

            return (
              <div key={recipe.name} className={`p-4 rounded-xl border ${canCraft ? 'border-white/20 bg-white/5' : 'border-white/5 bg-black/20 opacity-60'}`}>
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold uppercase tracking-tight">{recipe.name}</h3>
                  <button 
                    disabled={!canCraft}
                    onClick={() => world.player.craft(recipe.name)}
                    className={`px-3 py-1 rounded text-[10px] font-black uppercase transition-all ${canCraft ? 'bg-green-600 hover:bg-green-500 text-white' : 'bg-gray-800 text-gray-500'}`}
                  >
                    Craft
                  </button>
                </div>
                <p className="text-[10px] text-white/60 mb-3 leading-tight">{recipe.description}</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(recipe.ingredients).map(([ing, count]) => {
                    const current = inventoryCounts[ing] || 0;
                    const hasEnough = current >= count;
                    return (
                      <div key={ing} className={`text-[8px] px-1.5 py-0.5 rounded border ${hasEnough ? 'border-green-500/30 bg-green-500/10 text-green-400' : 'border-red-500/30 bg-red-500/10 text-red-400'}`}>
                        {ing}: {current}/{count}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef(new GameWorld());
  const sheetRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState({
    health: 100,
    isDead: false,
    inventory: [] as string[],
    zombieCount: 20,
    activeEffects: [] as { type: string, timer: number }[],
    ammo: 0,
    clipAmmo: 0,
    rads: 0,
    isReloading: false,
    isAcidRain: false,
    isSheltered: false,
    thirst: 100,
    hunger: 100,
    activeMinigame: null as { containerId: string, type: 'lockpick' } | null,
    equippedWeapon: WeaponType.CROWBAR
  });
  const [isCraftingOpen, setIsCraftingOpen] = useState(false);

  const keys = useRef<Record<string, boolean>>({});
  const touchInput = useRef({ x: 0, y: 0, active: false });
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    sheetRef.current = generateSpriteSheet();
    setIsMobile('ontouchstart' in window);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (worldRef.current.activeMinigame) return;
      keys.current[e.code] = true;
      // Use items with 1-5 keys
      if (e.code.startsWith('Digit')) {
        const index = parseInt(e.code.replace('Digit', '')) - 1;
        if (index >= 0 && index < 5) {
          worldRef.current.player.useItem(index);
        }
      }
      // Switch weapon with Q
      if (e.code === 'KeyQ') {
        worldRef.current.player.switchWeapon();
      }
      // Reload with R
      if (e.code === 'KeyR') {
        worldRef.current.player.reload();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => keys.current[e.code] = false;
    const handleMouseMove = (e: MouseEvent) => {
      keys.current['mouseX'] = e.clientX;
      keys.current['mouseY'] = e.clientY;
    };
    const handleClick = (e: MouseEvent) => {
      if (worldRef.current.activeMinigame) return;
      // Prevent attack if clicking UI buttons (though they are absolute positioned)
      if ((e.target as HTMLElement).closest('button')) return;
      
      const canvas = canvasRef.current;
      if (!canvas) return;
      
      const world = worldRef.current;
      const player = world.player;
      const weapon = WEAPONS[player.equippedWeapon];
      
      let angle;
      // Auto-aim for ranged weapons
      if (weapon.isRanged) {
        const nearest = world.getNearestZombie(player.pos, weapon.range);
        if (nearest) {
          angle = Math.atan2(nearest.pos.y - player.pos.y, nearest.pos.x - player.pos.x);
        }
      }
      
      // Fallback to manual aim
      if (angle === undefined) {
        const mouseX = e.clientX;
        const mouseY = e.clientY;
        angle = Math.atan2(mouseY - canvas.height/2, mouseX - canvas.width/2);
      }
      
      player.attack(angle, world);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleClick);

    let lastTime = performance.now();
    let frameId: number;

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.1); // Cap dt
      lastTime = time;

      const world = worldRef.current;
      const player = world.player;

      if (!player.isDead) {
        // Input
        player.vel.x = 0;
        player.vel.y = 0;

        if (!world.activeMinigame) {
          // Keyboard
          if (keys.current['KeyW']) player.vel.y = -player.speed;
          if (keys.current['KeyS']) player.vel.y = player.speed;
          if (keys.current['KeyA']) player.vel.x = -player.speed;
          if (keys.current['KeyD']) player.vel.x = player.speed;
          if (keys.current['KeyE']) player.scavenge(world);

          // Mobile Joystick
          if (touchInput.current.active) {
            player.vel.x = touchInput.current.x * player.speed;
            player.vel.y = touchInput.current.y * player.speed;
          }
        }

        world.update(dt);
      }

      // Render
      const canvas = canvasRef.current;
      const sheet = sheetRef.current;
      if (canvas && sheet) {
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = false;

        // Camera Smoothing (Lerp)
        const targetCamX = player.pos.x - canvas.width / 2;
        const targetCamY = player.pos.y - canvas.height / 2;
        
        // Use a ref to store current camera position for smoothing
        if (!world.camPos) world.camPos = { x: targetCamX, y: targetCamY };
        world.camPos.x += (targetCamX - world.camPos.x) * 0.1;
        world.camPos.y += (targetCamY - world.camPos.y) * 0.1;

        const shakeX = (Math.random() - 0.5) * world.shake;
        const shakeY = (Math.random() - 0.5) * world.shake;
        const camX = world.camPos.x + shakeX;
        const camY = world.camPos.y + shakeY;

        // Clear
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(-camX, -camY);

        // Draw Map (Chessboard pattern with DayZ biomes)
        const startX = Math.floor(camX / 32) * 32;
        const startY = Math.floor(camY / 32) * 32;
        for (let x = startX; x < startX + canvas.width + 32; x += 32) {
          for (let y = startY; y < startY + canvas.height + 32; y += 32) {
            const gx = Math.floor(x/32);
            const gy = Math.floor(y/32);
            
            // Biome variation (DayZ feel)
            const biomeSeed = Math.abs(Math.floor(gx/12) * 73 + Math.floor(gy/12) * 37);
            const isAlt = (Math.abs(gx) + Math.abs(gy)) % 2 === 1;
            
            let tileType = 0;
            let row = 11;

            if (biomeSeed % 6 === 0) {
              // Dirt/Gravel biome
              tileType = isAlt ? 1 : 2; 
              row = isAlt ? 12 : 11; // Gravel (1,12) : Dirt (2,11)
            } else {
              // Grass/GrassAlt biome
              tileType = isAlt ? 1 : 0; // GrassAlt (1,11) : Grass (0,11)
              row = 11;
            }

            // Random blood stains
            const seed = Math.abs(gx * 1000 + gy);
            if (seed % 80 === 0) {
              tileType = 2; // Blood
              row = 12;
            }
            
            ctx.drawImage(sheet, tileType * 32, row * 32, 32, 32, x, y, 32, 32);
          }
        }

        // Draw Building Floors
        world.buildings.forEach(b => {
          for (let x = b.x; x < b.x + b.w; x += 32) {
            for (let y = b.y; y < b.y + b.h; y += 32) {
              const dw = Math.min(32, b.x + b.w - x);
              const dh = Math.min(32, b.y + b.h - y);
              ctx.drawImage(sheet, (b.floorType % 3) * 32, 12 * 32, dw, dh, x, y, dw, dh);
            }
          }

          // Draw Door Indicator
          ctx.drawImage(sheet, 0, 16 * 32, 32, 32, b.doorX, b.y - 8, b.doorW, 32);
          
          ctx.font = 'bold 10px monospace';
          ctx.fillStyle = '#4ade80';
          ctx.textAlign = 'center';
          ctx.fillText("DOOR", b.doorX + b.doorW/2, b.y - 15);
          
          // Arrow pointing to door
          ctx.beginPath();
          ctx.moveTo(b.doorX + b.doorW/2, b.y - 30);
          ctx.lineTo(b.doorX + b.doorW/2, b.y - 20);
          ctx.lineTo(b.doorX + b.doorW/2 - 5, b.y - 25);
          ctx.moveTo(b.doorX + b.doorW/2, b.y - 20);
          ctx.lineTo(b.doorX + b.doorW/2 + 5, b.y - 25);
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 2;
          ctx.stroke();
        });

        // Draw Radiation Zones
        world.hazardZones.forEach(zone => {
          const gradient = ctx.createRadialGradient(zone.pos.x, zone.pos.y, 0, zone.pos.x, zone.pos.y, zone.radius);
          gradient.addColorStop(0, 'rgba(255, 255, 0, 0.2)');
          gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(zone.pos.x, zone.pos.y, zone.radius, 0, Math.PI * 2);
          ctx.fill();
          
          // Add some "warning" particles or lines
          ctx.strokeStyle = 'rgba(255, 255, 0, 0.1)';
          ctx.lineWidth = 2;
          ctx.strokeRect(zone.pos.x - 20, zone.pos.y - 20, 40, 40);
        });

        // Draw Obstacles (Walls)
        world.obstacles.forEach(obs => {
          // Use brick or concrete wall texture
          const isBrick = (Math.floor(obs.x) + Math.floor(obs.y)) % 2 === 0;
          ctx.drawImage(sheet, (isBrick ? 0 : 1) * 32, 50 * 32, 32, 32, obs.x, obs.y, obs.w, obs.h);
          
          // Add some depth/shadow
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(obs.x, obs.y + obs.h, obs.w, 4);
          ctx.fillRect(obs.x + obs.w, obs.y, 4, obs.h);
        });

        // Draw Particles
        world.particles.forEach(p => {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.life * 2;
          
          if (p.glow) {
            ctx.save();
            ctx.globalAlpha = p.life * 0.5;
            ctx.beginPath();
            ctx.arc(Math.round(p.pos.x), Math.round(p.pos.y), 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          
          ctx.fillRect(Math.round(p.pos.x - 2), Math.round(p.pos.y - 2), 4, 4);
        });
        ctx.globalAlpha = 1.0;

        // Draw Floating Texts
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        world.floatingTexts.forEach(t => {
          ctx.fillStyle = t.color;
          ctx.globalAlpha = t.life;
          ctx.fillText(t.text, t.pos.x, t.pos.y);
        });
        ctx.globalAlpha = 1.0;

        // Draw Props
        world.props.forEach(p => {
          if (!p.scavenged) {
            ctx.drawImage(sheet, p.type * 32, 13 * 32, 32, 32, p.pos.x - 16, p.pos.y - 16, 32, 32);
          }
        });

        // Draw Containers
        world.containers.forEach(c => {
          if (!c.looted) {
            ctx.drawImage(sheet, c.type * 32, 15 * 32, 32, 32, c.pos.x - 16, c.pos.y - 16, 32, 32);
          }
        });

        // Draw Zombies
        world.zombies.forEach(z => {
          if (z.isDying) {
            ctx.save();
            ctx.translate(z.pos.x, z.pos.y);
            
            // Animation: Fall over in first 0.5s
            const fallProgress = Math.min(1.0, z.deathTimer / 0.5);
            ctx.rotate(fallProgress * Math.PI / 2);
            
            // Fade out: Start fading after 10s, gone by 15s
            let alpha = 1.0;
            if (z.deathTimer > 10.0) {
              alpha = 1.0 - (z.deathTimer - 10.0) / 5.0;
            }
            ctx.globalAlpha = Math.max(0, alpha);
            
            // Draw standard zombie frame as corpse
            ctx.drawImage(sheet, 0, 6 * 32, 32, 32, -16, -16, 32, 32);
            ctx.restore();
          } else {
            let row = 6;
            if (z.type === ZombieType.RUNNER) row = 14;
            if (z.type === ZombieType.SPITTER) row = 18;
            if (z.type === ZombieType.SCREAMER) row = 22;
            if (z.type === ZombieType.TANK) row = 26;
            if (z.type === ZombieType.STALKER) row = 30;
            if (z.type === ZombieType.EXPLOSIVE) row = 34;
            if (z.type === ZombieType.BLOATER) row = 38;
            if (z.type === ZombieType.SHRIEKER) row = 42;
            if (z.type === ZombieType.CRAWLER) row = 46;
            if (z.type === ZombieType.JUGGERNAUT) row = 52;
            if (z.type === ZombieType.HIVE_LORD) row = 56;
            if (z.type === ZombieType.WRAITH) row = 60;
            row += z.dir;

            ctx.save();
            ctx.translate(z.pos.x, z.pos.y);
            
            // Stalker transparency
            if (z.type === ZombieType.STALKER) {
              const dx = z.pos.x - player.pos.x;
              const dy = z.pos.y - player.pos.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              ctx.globalAlpha = Math.min(1.0, 0.2 + (1 - dist / 800));
            }
            
            // Wraith phasing transparency
            if (z.isPhasing) {
              ctx.globalAlpha = 0.3;
            }

            // Enraged visual feedback - Simpler glow
            if (z.enragedTimer > 0) {
              ctx.fillStyle = 'rgba(255, 0, 0, 0.2)';
              ctx.beginPath();
              ctx.arc(0, 0, 20, 0, Math.PI * 2);
              ctx.fill();
            }
            // Hit flash
            if (z.hitTimer > 0) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
              ctx.beginPath();
              ctx.arc(0, 0, 18, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.drawImage(sheet, z.frame * 32, row * 32, 32, 32, -16, -16, 32, 32);
            
            // Boss Health Bar
            if (z.isBoss && !z.isDying) {
              const barW = 60;
              const barH = 6;
              const maxHealth = z.type === ZombieType.JUGGERNAUT ? 1500 : z.type === ZombieType.HIVE_LORD ? 800 : 400;
              const healthPct = Math.max(0, z.health / maxHealth);
              
              ctx.save();
              ctx.translate(0, -40);
              
              // Shadow/Border
              ctx.fillStyle = 'rgba(0,0,0,0.8)';
              ctx.fillRect(-barW/2 - 2, -2, barW + 4, barH + 4);
              
              // Background
              ctx.fillStyle = '#333';
              ctx.fillRect(-barW/2, 0, barW, barH);
              
              // Health
              ctx.fillStyle = '#f00';
              ctx.fillRect(-barW/2, 0, barW * healthPct, barH);
              
              // Boss Name
              ctx.font = 'bold 12px monospace';
              ctx.fillStyle = '#fff';
              ctx.strokeStyle = '#000';
              ctx.lineWidth = 3;
              ctx.textAlign = 'center';
              ctx.strokeText(z.type.toUpperCase(), 0, -8);
              ctx.fillText(z.type.toUpperCase(), 0, -8);
              ctx.restore();
            }
            
            // Auto-aim indicator
            const weapon = WEAPONS[player.equippedWeapon];
            if (!player.isDead) {
              const nearest = world.getNearestZombie(player.pos, weapon.range);
              if (nearest === z) {
                ctx.strokeStyle = weapon.isRanged ? '#f00' : '#4ade80';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, 0, 20 + Math.sin(Date.now() / 100) * 5, 0, Math.PI * 2);
                ctx.stroke();
                
                if (weapon.isRanged) {
                  // Crosshair lines
                  ctx.beginPath();
                  ctx.moveTo(-25, 0); ctx.lineTo(-15, 0);
                  ctx.moveTo(25, 0); ctx.lineTo(15, 0);
                  ctx.moveTo(0, -25); ctx.lineTo(0, -15);
                  ctx.moveTo(0, 25); ctx.lineTo(0, 15);
                  ctx.stroke();
                }
              }
            }
            ctx.restore();
          }
        });

        // Draw Player
        if (!player.isDead) {
          let row = 0; // Always use Row 0 for walking (we rotate 360 degrees)
          if (player.attacking) row = 4;
          if (player.scavenging) row = 5;
          if (player.shooting) row = 10;
          
          ctx.save();
          ctx.translate(player.pos.x, player.pos.y);
          
          // Scavenge glow - Simpler effect
          if (player.scavengeGlowTimer > 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.beginPath();
            ctx.arc(0, 0, 25, 0, Math.PI * 2);
            ctx.fill();
          }
          
          // Improved Aiming: If attacking/shooting, face the mouse/joystick
          if (player.attacking || player.shooting) {
            if (touchInput.current.active) {
              const angle = Math.atan2(touchInput.current.y, touchInput.current.x);
              ctx.rotate(angle);
            } else {
              // Face mouse on desktop
              const mouseX = keys.current['mouseX'] || 0;
              const mouseY = keys.current['mouseY'] || 0;
              const angle = Math.atan2(mouseY - canvas.height/2, mouseX - canvas.width/2);
              ctx.rotate(angle);
            }
          } else {
            // Face movement direction
            if (player.vel.x !== 0 || player.vel.y !== 0) {
              const angle = Math.atan2(player.vel.y, player.vel.x);
              // Store last angle for idle
              player.lastAngle = angle;
              ctx.rotate(angle);
            } else {
              // Face last angle if idle
              ctx.rotate(player.lastAngle || 0);
            }
          }
          
          ctx.drawImage(sheet, player.frame * 32, row * 32, 32, 32, -16, -16, 32, 32);
          ctx.restore();
        }

        // Draw Building Roofs
        world.buildings.forEach(b => {
          if (b.roofOpacity < 0.01) return;
          ctx.globalAlpha = b.roofOpacity;
          for (let x = b.x; x < b.x + b.w; x += 32) {
            for (let y = b.y; y < b.y + b.h; y += 32) {
              const dw = Math.min(32, b.x + b.w - x);
              const dh = Math.min(32, b.y + b.h - y);
              ctx.drawImage(sheet, 0, 51 * 32, dw, dh, x, y, dw, dh);
            }
          }
          ctx.globalAlpha = 1.0;
        });

        ctx.restore();

        // --- VIGNETTE & ATMOSPHERE ---
        const vignette = ctx.createRadialGradient(
          canvas.width / 2, canvas.height / 2, canvas.width * 0.2,
          canvas.width / 2, canvas.height / 2, canvas.width * 0.8
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(0,0,0,0.6)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // --- WEATHER EFFECTS ---
        if (world.weather === WeatherType.FOG) {
          ctx.fillStyle = 'rgba(200, 200, 200, 0.4)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          // Extra fog vignette for reduced visibility
          const fogVignette = ctx.createRadialGradient(
            canvas.width / 2, canvas.height / 2, canvas.width * 0.1,
            canvas.width / 2, canvas.height / 2, canvas.width * 0.4
          );
          fogVignette.addColorStop(0, 'rgba(200, 200, 200, 0)');
          fogVignette.addColorStop(1, 'rgba(200, 200, 200, 0.7)');
          ctx.fillStyle = fogVignette;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (world.weather === WeatherType.RAIN) {
          ctx.fillStyle = 'rgba(0, 0, 50, 0.1)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (world.weather === WeatherType.SNOW) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // --- HIT FLASH ---
        if (world.hitFlash > 0) {
          ctx.fillStyle = `rgba(255, 0, 0, ${world.hitFlash * 0.3})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // --- MINIMAP ---
        const mapSize = 100;
        const mapPadding = 16;
        const mapX = canvas.width - mapSize - mapPadding;
        const mapY = canvas.height - mapSize - mapPadding - 100; // Above the bottom controls
        const scale = mapSize / world.mapWidth;

        ctx.save();
        ctx.translate(mapX, mapY);
        
        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.fillRect(0, 0, mapSize, mapSize);
        ctx.strokeRect(0, 0, mapSize, mapSize);

        // Radiation Zones
        world.hazardZones.forEach(zone => {
          ctx.fillStyle = 'rgba(255, 255, 0, 0.2)';
          ctx.beginPath();
          ctx.arc(zone.pos.x * scale, zone.pos.y * scale, zone.radius * scale, 0, Math.PI * 2);
          ctx.fill();
        });

        // Obstacles
        ctx.fillStyle = '#444';
        world.obstacles.forEach(obs => {
          ctx.fillRect(obs.x * scale, obs.y * scale, obs.w * scale, obs.h * scale);
        });

        // Zombies
        world.zombies.forEach(z => {
          if (z.isDying) return;
          let color = '#f00'; // Default red
          if (z.type === ZombieType.TANK) color = '#f0f'; // Purple
          if (z.type === ZombieType.EXPLOSIVE) color = '#f80'; // Orange
          if (z.type === ZombieType.BLOATER) color = '#0f0'; // Green
          if (z.type === ZombieType.SHRIEKER) color = '#0ff'; // Cyan
          if (z.type === ZombieType.CRAWLER) color = '#888'; // Gray
          if (z.isBoss) color = '#fff'; // White for Bosses
          
          ctx.fillStyle = color;
          ctx.fillRect(z.pos.x * scale - 1, z.pos.y * scale - 1, 2, 2);
          if (z.isBoss) {
            ctx.strokeStyle = '#f00';
            ctx.strokeRect(z.pos.x * scale - 2, z.pos.y * scale - 2, 4, 4);
          }
        });

        // Player
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(player.pos.x * scale, player.pos.y * scale, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      setGameState({
        health: Math.max(0, player.health),
        isDead: player.isDead,
        inventory: [...player.inventory],
        zombieCount: world.zombies.length,
        activeEffects: [...player.activeEffects],
        ammo: player.ammo,
        clipAmmo: player.clipAmmo,
        rads: player.rads,
        isReloading: player.reloading,
        isAcidRain: world.isAcidRainActive,
        isSheltered: world.isInsideBuilding(player.pos),
        thirst: player.thirst,
        hunger: player.hunger,
        activeMinigame: world.activeMinigame,
        equippedWeapon: player.equippedWeapon
      });

      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousedown', handleClick);
      cancelAnimationFrame(frameId);
    };
  }, []);

  const handleJoystick = (e: React.TouchEvent | React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    
    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxDist = rect.width / 2;
    
    const nx = dx / maxDist;
    const ny = dy / maxDist;
    
    const mag = Math.min(1, dist / maxDist);
    touchInput.current = {
      x: (dx / dist) * mag,
      y: (dy / dist) * mag,
      active: true
    };
  };

  return (
    <div className="relative w-full h-screen bg-[#1a1a1a] overflow-hidden font-mono text-white select-none touch-none">
      <canvas
        ref={canvasRef}
        width={window.innerWidth}
        height={window.innerHeight}
        className="block cursor-crosshair"
      />

      {gameState.activeMinigame?.type === 'lockpick' && (
        <LockpickMinigame 
          onComplete={(success) => worldRef.current.completeMinigame(success)} 
        />
      )}

      {isCraftingOpen && (
        <CraftingMenu 
          world={worldRef.current} 
          onClose={() => setIsCraftingOpen(false)} 
        />
      )}

      {/* HUD */}
      <div className="absolute top-2 left-2 right-2 flex flex-wrap gap-1.5 pointer-events-none z-30">
        <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2 py-1 border border-white/10 rounded-md">
          <Heart className={`w-4 h-4 ${gameState.health < 30 ? 'text-red-500 animate-pulse' : 'text-red-400'}`} />
          <div className="w-16 sm:w-24 h-2 bg-gray-800 rounded-full overflow-hidden border border-white/5">
            <motion.div
              className="h-full bg-red-500"
              initial={{ width: '100%' }}
              animate={{ width: `${gameState.health}%` }}
            />
          </div>
          <span className="text-[10px] font-bold">{Math.ceil(gameState.health)}%</span>
        </div>

        <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2 py-1 border border-white/10 rounded-md">
          <Droplets className={`w-4 h-4 ${gameState.thirst < 30 ? 'text-blue-500 animate-pulse' : 'text-blue-400'}`} />
          <div className="w-12 sm:w-16 h-1.5 bg-gray-800 rounded-full overflow-hidden border border-white/5">
            <motion.div
              className="h-full bg-blue-500"
              animate={{ width: `${gameState.thirst}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2 py-1 border border-white/10 rounded-md">
          <Utensils className={`w-4 h-4 ${gameState.hunger < 30 ? 'text-orange-500 animate-pulse' : 'text-orange-400'}`} />
          <div className="w-12 sm:w-16 h-1.5 bg-gray-800 rounded-full overflow-hidden border border-white/5">
            <motion.div
              className="h-full bg-orange-500"
              animate={{ width: `${gameState.hunger}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2 py-1 border border-white/10 rounded-md">
          <Skull className="w-4 h-4 text-gray-400" />
          <span className="text-[10px] font-bold uppercase tracking-wider">{gameState.zombieCount}</span>
        </div>

        {gameState.rads > 0 && (
          <div className="flex items-center gap-1.5 bg-yellow-900/70 backdrop-blur-md px-2 py-1 border border-yellow-500/30 rounded-md">
            <Zap className="w-4 h-4 text-yellow-500 animate-pulse" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-yellow-200">{Math.floor(gameState.rads)}</span>
          </div>
        )}

        {gameState.isSheltered && (
          <div className="flex items-center gap-1.5 bg-green-900/70 backdrop-blur-md px-2 py-1 border border-green-500/30 rounded-md">
            <Shield className="w-4 h-4 text-green-400" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-green-200">SHELTER</span>
          </div>
        )}

        <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2 py-1 border border-white/10 rounded-md">
          <Zap className="w-4 h-4 text-yellow-400" />
          <span className="text-[10px] font-bold uppercase tracking-wider">
            {gameState.equippedWeapon === WeaponType.PISTOL ? `${gameState.clipAmmo}/${gameState.ammo}` : gameState.ammo}
          </span>
          {gameState.isReloading && (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
            >
              <RefreshCw className="w-2.5 h-2.5 text-white" />
            </motion.div>
          )}
        </div>

        <div className="flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2 py-1 border border-white/10 rounded-md">
          {gameState.equippedWeapon === WeaponType.CROWBAR ? <Sword className="w-4 h-4 text-gray-300" /> : <Crosshair className="w-4 h-4 text-red-500" />}
          <span className="text-[10px] font-bold uppercase tracking-wider">{gameState.equippedWeapon}</span>
        </div>

        <button 
          onClick={() => setIsCraftingOpen(true)}
          className="flex items-center gap-1.5 bg-blue-600/70 backdrop-blur-md px-2 py-1 border border-white/20 rounded-md pointer-events-auto hover:bg-blue-500/80 transition-all"
        >
          <Hammer className="w-4 h-4 text-white" />
          <span className="text-[10px] font-bold uppercase tracking-wider">CRAFT</span>
        </button>

        {/* Active Effects */}
        <div className="absolute top-12 left-2 flex gap-1.5 pointer-events-none z-30">
          <AnimatePresence>
            {gameState.activeEffects.map((effect) => (
              <motion.div
                key={effect.type}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="flex items-center gap-1 bg-black/60 backdrop-blur-sm border border-white/10 px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider"
              >
                {effect.type === 'Satiated' ? <Utensils className="w-2.5 h-2.5 text-orange-400" /> : <Droplets className="w-2.5 h-2.5 text-blue-400" />}
                <span>{effect.type}</span>
                <span className="opacity-60">{Math.ceil(effect.timer)}s</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile Controls */}
      {isMobile && (
        <>
          <div className="absolute bottom-8 left-8 z-10">
            <div 
              className="w-28 h-28 rounded-full bg-black/40 border-2 border-white/20 relative shadow-2xl"
              onTouchMove={handleJoystick}
              onTouchStart={handleJoystick}
              onTouchEnd={() => touchInput.current.active = false}
            >
              <div 
                className="absolute w-12 h-12 bg-white/20 rounded-full border-2 border-white/40 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{
                  transform: `translate(calc(-50% + ${touchInput.current.x * 35}px), calc(-50% + ${touchInput.current.y * 35}px))`
                }}
              />
            </div>
          </div>

          <div className="absolute bottom-6 right-6 z-10 flex flex-col gap-3 items-end">
            <div className="flex flex-col items-center gap-1">
              <button 
                className="w-16 h-16 bg-red-600/40 backdrop-blur-sm border-2 border-white/20 rounded-full flex items-center justify-center active:bg-red-800 active:scale-90 transition-all shadow-lg"
                onTouchStart={(e) => {
                  e.preventDefault();
                  const world = worldRef.current;
                  const player = world.player;
                  const weapon = WEAPONS[player.equippedWeapon];
                  
                  let angle;
                  if (weapon.isRanged) {
                    const nearest = world.getNearestZombie(player.pos, weapon.range);
                    if (nearest) {
                      angle = Math.atan2(nearest.pos.y - player.pos.y, nearest.pos.x - player.pos.x);
                    }
                  }

                  if (angle === undefined) {
                    angle = touchInput.current.active 
                      ? Math.atan2(touchInput.current.y, touchInput.current.x) 
                      : (player.dir === Direction.NORTH ? -Math.PI/2 : 
                         player.dir === Direction.EAST ? 0 : 
                         player.dir === Direction.SOUTH ? Math.PI/2 : Math.PI);
                  }
                  player.attack(angle, world);
                }}
              >
                {gameState.equippedWeapon === WeaponType.CROWBAR ? <Sword className="w-7 h-7 text-white/80" /> : <Crosshair className="w-7 h-7 text-white/80" />}
              </button>
              <span className="text-[7px] font-bold uppercase bg-black/40 px-1.5 py-0.5 rounded opacity-60">Action</span>
            </div>

            <div className="flex gap-2">
              <div className="flex flex-col items-center gap-1">
                <button 
                  className="w-12 h-12 bg-green-600/30 backdrop-blur-sm border-2 border-white/20 rounded-full flex items-center justify-center active:bg-green-800 active:scale-90 transition-all shadow-lg"
                  onTouchStart={(e) => {
                    e.preventDefault();
                    worldRef.current.player.reload();
                  }}
                >
                  <RefreshCw className={`w-4 h-4 text-white/70 ${gameState.isReloading ? 'animate-spin' : ''}`} />
                </button>
                <span className="text-[7px] font-bold uppercase bg-black/40 px-1.5 py-0.5 rounded opacity-60">Reload</span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <button 
                  className="w-12 h-12 bg-gray-600/30 backdrop-blur-sm border-2 border-white/20 rounded-full flex items-center justify-center active:bg-gray-800 active:scale-90 transition-all shadow-lg"
                  onTouchStart={(e) => {
                    e.preventDefault();
                    worldRef.current.player.switchWeapon();
                  }}
                >
                  <Zap className="w-4 h-4 text-white/70" />
                </button>
                <span className="text-[7px] font-bold uppercase bg-black/40 px-1.5 py-0.5 rounded opacity-60">Weapon</span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <button 
                  className="w-12 h-12 bg-blue-600/30 backdrop-blur-sm border-2 border-white/20 rounded-full flex items-center justify-center active:bg-blue-800 active:scale-90 transition-all shadow-lg"
                  onTouchStart={(e) => {
                    e.preventDefault();
                    worldRef.current.player.scavenge(worldRef.current);
                  }}
                >
                  <Search className="w-5 h-5 text-white/70" />
                </button>
                <span className="text-[7px] font-bold uppercase bg-black/40 px-1.5 py-0.5 rounded opacity-60">Scavenge</span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Inventory Bar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 z-20">
        {[0, 1, 2, 3, 4].map((i) => (
          <button
            key={i}
            onClick={() => worldRef.current.player.useItem(i)}
            className="w-10 h-10 sm:w-14 sm:h-14 bg-black/60 backdrop-blur-md border border-white/20 rounded-lg flex flex-col items-center justify-center overflow-hidden hover:bg-white/10 active:scale-95 transition-all pointer-events-auto shadow-xl"
          >
            {gameState.inventory[i] ? (
              <div className="flex flex-col items-center">
                <Package className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-blue-400" />
                <span className="text-[5px] sm:text-[7px] uppercase font-bold mt-0.5">{gameState.inventory[i]}</span>
              </div>
            ) : (
              <div className="opacity-10 flex flex-col items-center">
                <div className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 border border-white/20 rounded-sm" />
              </div>
            )}
            <span className="absolute top-0.5 left-1 text-[5px] sm:text-[7px] opacity-20">{i + 1}</span>
          </button>
        ))}
      </div>

      {/* Controls Hint */}
      <div className="absolute top-48 right-6 text-right opacity-50 text-[10px] uppercase tracking-widest hidden sm:block pointer-events-none">
        WASD: Move<br />
        CLICK: Attack<br />
        Q: Switch Weapon<br />
        R: Reload<br />
        E: Scavenge<br />
        1-5: Use Item
      </div>

      {/* Death Screen */}
      <AnimatePresence>
        {gameState.isDead && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-50"
          >
            <motion.h1
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="text-6xl sm:text-8xl font-black text-red-600 mb-8 tracking-tighter"
            >
              YOU DIED
            </motion.h1>
            <button
              onClick={() => window.location.reload()}
              className="px-8 py-4 bg-white text-black font-bold hover:bg-red-600 hover:text-white transition-colors uppercase tracking-widest"
            >
              Respawn
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vignette Effect */}
      <div className={`absolute inset-0 pointer-events-none transition-colors duration-1000 ${gameState.isAcidRain ? 'bg-green-900/10' : 'bg-transparent'}`} />
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.4)_100%)]" />
    </div>
  );
}
