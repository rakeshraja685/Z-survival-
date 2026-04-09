/**
 * Engine.ts
 * Core game logic and rendering.
 */

import { SHEET_WIDTH, SHEET_HEIGHT, SPRITE_SIZE } from './SpriteGenerator';

export interface Point {
  x: number;
  y: number;
}

export enum Direction {
  NORTH = 0,
  EAST = 1,
  SOUTH = 2,
  WEST = 3,
}

export enum WeaponType {
  CROWBAR = 'Crowbar',
  PISTOL = 'Pistol',
}

export interface Weapon {
  type: WeaponType;
  damage: number;
  range: number;
  isRanged: boolean;
  clipSize?: number;
  reloadTime?: number;
}

export const WEAPONS: Record<WeaponType, Weapon> = {
  [WeaponType.CROWBAR]: { type: WeaponType.CROWBAR, damage: 60, range: 60, isRanged: false },
  [WeaponType.PISTOL]: { type: WeaponType.PISTOL, damage: 100, range: 350, isRanged: true, clipSize: 12, reloadTime: 1.2 },
};

export interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Building {
  x: number;
  y: number;
  w: number;
  h: number;
  walls: Obstacle[];
  floorType: number;
  roofOpacity: number;
  doorX: number;
  doorW: number;
  doorOpen: boolean;
  doorObstacle: Obstacle | null;
}

export class Entity {
  pos: Point = { x: 0, y: 0 };
  vel: Point = { x: 0, y: 0 };
  dir: Direction = Direction.SOUTH;
  frame: number = 0;
  animTimer: number = 0;
  health: number = 100;
  isDead: boolean = false;
  deathTimer: number = 0;
  isDying: boolean = false;
  activeEffects: { type: string, timer: number }[] = [];

  update(dt: number, world?: GameWorld) {
    // Cap dt to prevent physics glitches
    const cappedDt = Math.min(dt, 0.1);

    // Update effects
    this.activeEffects.forEach(e => e.timer -= cappedDt);
    this.activeEffects = this.activeEffects.filter(e => e.timer > 0);

    if (this.isDying) {
      this.deathTimer += cappedDt;
      if (this.deathTimer >= 15.0) { // Corpses last 15 seconds
        this.isDead = true;
      }
      return;
    }

    const nextX = this.pos.x + this.vel.x * cappedDt;
    const nextY = this.pos.y + this.vel.y * cappedDt;

    // Obstacle collision
    let collidedX = false;
    let collidedY = false;
    if (world) {
      for (const obs of world.obstacles) {
        const padding = 10;
        
        const isCurrentlyInsideX = this.pos.x + padding > obs.x && this.pos.x - padding < obs.x + obs.w;
        const isCurrentlyInsideY = this.pos.y + padding > obs.y && this.pos.y - padding < obs.y + obs.h;
        
        const isNextInsideX = nextX + padding > obs.x && nextX - padding < obs.x + obs.w;
        const isNextInsideY = nextY + padding > obs.y && nextY - padding < obs.y + obs.h;

        // Only block if we are moving INTO the obstacle from the outside
        if (isNextInsideX && isCurrentlyInsideY && !isCurrentlyInsideX) {
          collidedX = true;
        }
        if (isNextInsideY && isCurrentlyInsideX && !isCurrentlyInsideY) {
          collidedY = true;
        }
      }
    }

    if (!collidedX) this.pos.x = nextX;
    if (!collidedY) this.pos.y = nextY;

    if (this.vel.x !== 0 || this.vel.y !== 0) {
      const speed = Math.sqrt(this.vel.x * this.vel.x + this.vel.y * this.vel.y);
      const animSpeed = Math.max(0.04, 0.15 - (speed / 400) * 0.1);
      this.animTimer += cappedDt;
      if (this.animTimer > animSpeed) {
        this.frame = (this.frame + 1) % 8;
        this.animTimer = 0;
      }
      
      if (Math.abs(this.vel.x) > Math.abs(this.vel.y)) {
        this.dir = this.vel.x > 0 ? Direction.EAST : Direction.WEST;
      } else {
        this.dir = this.vel.y > 0 ? Direction.SOUTH : Direction.NORTH;
      }
    } else {
      // Idle breathing animation
      this.animTimer += cappedDt;
      if (this.animTimer > 0.5) {
        this.frame = this.frame === 0 ? 1 : 0; // Toggle between frame 0 and 1 for subtle breath
        this.animTimer = 0;
      }
    }
  }
}

export class Player extends Entity {
  speed: number = 120;
  attacking: boolean = false;
  attackTimer: number = 0;
  scavenging: boolean = false;
  scavengeTimer: number = 0;
  inventory: string[] = [];
  ammo: number = 0;
  clipAmmo: number = 0;
  rads: number = 0;
  lastAngle: number = 0;
  equippedWeapon: WeaponType = WeaponType.CROWBAR;
  shooting: boolean = false;
  shootTimer: number = 0;
  reloading: boolean = false;
  reloadTimer: number = 0;
  scavengeGlowTimer: number = 0;
  thirst: number = 100;
  hunger: number = 100;

  update(dt: number, world?: GameWorld) {
    if (this.scavengeGlowTimer > 0) {
      this.scavengeGlowTimer -= dt;
    }

    if (this.reloading) {
      this.reloadTimer += dt;
      const weapon = WEAPONS[this.equippedWeapon];
      const reloadTime = weapon.reloadTime || 1.0;
      
      // Simple reload animation: use scavenging frame or similar
      this.frame = Math.floor((this.reloadTimer / reloadTime) * 8) % 8;
      
      if (this.reloadTimer >= reloadTime) {
        this.reloading = false;
        this.reloadTimer = 0;
        
        // Replenish ammo
        const needed = (weapon.clipSize || 0) - this.clipAmmo;
        const toLoad = Math.min(needed, this.ammo);
        this.clipAmmo += toLoad;
        this.ammo -= toLoad;
      }
      return;
    }

    if (this.shooting) {
      this.shootTimer += dt;
      this.frame = Math.floor((this.shootTimer / 0.2) * 8) % 8;
      if (this.shootTimer >= 0.2) {
        this.shooting = false;
        this.shootTimer = 0;
      }
      return;
    }

    if (this.attacking) {
      this.attackTimer += dt;
      this.frame = Math.floor((this.attackTimer / 0.4) * 8);
      if (this.attackTimer >= 0.4) {
        this.attacking = false;
        this.attackTimer = 0;
      }
      return; // Can't move while attacking
    }

    if (this.scavenging) {
      this.scavengeTimer += dt;
      this.frame = Math.floor((this.scavengeTimer / 0.5) * 8) % 8;
      if (this.scavengeTimer >= 0.5) {
        this.scavenging = false;
        this.scavengeTimer = 0;
      }
      return;
    }

    // Apply slow effects
    if (this.activeEffects.some(e => e.type === 'Psychic Slow')) {
      this.vel.x *= 0.5;
      this.vel.y *= 0.5;
    }

    // Weather penalties
    if (world) {
      if (world.weather === WeatherType.RAIN) {
        this.vel.x *= 0.85;
        this.vel.y *= 0.85;
      } else if (world.weather === WeatherType.SNOW) {
        this.vel.x *= 0.7;
        this.vel.y *= 0.7;
      }
    }

    // Thirst and Hunger decay
    const thirstDecay = 0.5; // 100 to 0 in 200 seconds
    const hungerDecay = 0.3; // 100 to 0 in 333 seconds
    
    if (!this.activeEffects.some(e => e.type === 'Hydrated')) {
      this.thirst = Math.max(0, this.thirst - thirstDecay * dt);
    }

    if (!this.activeEffects.some(e => e.type === 'Satiated')) {
      this.hunger = Math.max(0, this.hunger - hungerDecay * dt);
    }

    // Starvation/Dehydration damage
    if (this.thirst <= 0) {
      this.health -= 2 * dt;
    }
    if (this.hunger <= 0) {
      this.health -= 1 * dt;
    }

    super.update(dt, world);
  }

  attackTriggered: boolean = false;

  attack(aimAngle?: number, world?: GameWorld) {
    if (!this.attacking && !this.scavenging && !this.shooting && !this.reloading) {
      const weapon = WEAPONS[this.equippedWeapon];
      this.attackTriggered = false; // Reset trigger for new attack

      // Molotov check
      const explosiveEffect = this.activeEffects.find(e => e.type === 'Explosive Ready');
      if (explosiveEffect && world) {
        world.triggerExplosion(this.pos, 150, 200);
        this.activeEffects = this.activeEffects.filter(e => e.type !== 'Explosive Ready');
        this.attacking = true; // Use attack animation
        this.attackTimer = 0;
        return;
      }

      if (weapon.isRanged) {
        if (this.clipAmmo > 0) {
          this.shooting = true;
          this.shootTimer = 0;
          this.clipAmmo--;
          if (aimAngle !== undefined) this.aimAngle = aimAngle;
          if (world) world.emitSound(this.pos, 600);
        } else if (this.ammo > 0) {
          // Auto reload if out of clip ammo but have total ammo
          this.reload();
        }
      } else {
        this.attacking = true;
        this.attackTimer = 0;
        if (aimAngle !== undefined) this.aimAngle = aimAngle;
        if (world) world.emitSound(this.pos, 200);
      }
    }
  }

  reload() {
    const weapon = WEAPONS[this.equippedWeapon];
    if (weapon.isRanged && !this.reloading && this.ammo > 0 && this.clipAmmo < (weapon.clipSize || 0)) {
      this.reloading = true;
      this.reloadTimer = 0;
      this.attacking = false;
      this.shooting = false;
      this.scavenging = false;
    }
  }

  aimAngle: number = 0;

  switchWeapon() {
    this.equippedWeapon = this.equippedWeapon === WeaponType.CROWBAR ? WeaponType.PISTOL : WeaponType.CROWBAR;
  }

  scavenge(world?: GameWorld) {
    if (!this.attacking && !this.scavenging) {
      this.scavenging = true;
      this.scavengeTimer = 0;
      if (world) world.emitSound(this.pos, 300);
    }
  }

  craft(recipeName: string): boolean {
    const recipe = CRAFTING_RECIPES.find(r => r.name === recipeName);
    if (!recipe) return false;

    // Check if player has ingredients
    const inventoryCounts: Record<string, number> = {};
    this.inventory.forEach(item => {
      inventoryCounts[item] = (inventoryCounts[item] || 0) + 1;
    });

    for (const [ingredient, count] of Object.entries(recipe.ingredients)) {
      if ((inventoryCounts[ingredient] || 0) < count) return false;
    }

    // Check space
    let ingredientsToRemove = 0;
    for (const count of Object.values(recipe.ingredients)) {
      ingredientsToRemove += count;
    }
    
    if (this.inventory.length - ingredientsToRemove + 1 > 5) {
      return false;
    }

    // Remove ingredients
    for (const [ingredient, count] of Object.entries(recipe.ingredients)) {
      for (let i = 0; i < count; i++) {
        const index = this.inventory.indexOf(ingredient);
        if (index !== -1) this.inventory.splice(index, 1);
      }
    }

    // Add result
    this.inventory.push(recipe.result);
    return true;
  }

  useItem(index: number) {
    if (index >= this.inventory.length) return;
    const item = this.inventory[index];
    this.inventory.splice(index, 1);

    const addOrRefreshEffect = (type: string, duration: number) => {
      const existing = this.activeEffects.find(e => e.type === type);
      if (existing) {
        existing.timer = duration;
      } else {
        this.activeEffects.push({ type, timer: duration });
      }
    };

    switch (item) {
      case 'Medkit':
        this.health = Math.min(100, this.health + 40);
        break;
      case 'Food':
        this.hunger = Math.min(100, this.hunger + 40);
        addOrRefreshEffect('Satiated', 30);
        break;
      case 'Water':
        this.thirst = Math.min(100, this.thirst + 50);
        addOrRefreshEffect('Hydrated', 30);
        break;
      case 'Molotov':
        // For now, Molotov just deals massive damage to nearby zombies
        // In a real implementation, we'd spawn an explosion entity
        addOrRefreshEffect('Explosive Ready', 5);
        break;
      case 'Ammo':
        this.ammo += 10;
        break;
    }
  }
}

export enum ZombieType {
  STANDARD = 'Standard',
  RUNNER = 'Runner',
  SPITTER = 'Spitter',
  SCREAMER = 'Screamer',
  TANK = 'Tank',
  STALKER = 'Stalker',
  EXPLOSIVE = 'Explosive',
  BLOATER = 'Bloater',
  SHRIEKER = 'Shrieker',
  CRAWLER = 'Crawler',
  JUGGERNAUT = 'Juggernaut',
  HIVE_LORD = 'Hive Lord',
  WRAITH = 'Wraith',
}

export enum ZombieState {
  IDLE = 'Idle',
  INVESTIGATING = 'Investigating',
  CHASING = 'Chasing',
}

export class Zombie extends Entity {
  type: ZombieType = ZombieType.STANDARD;
  state: ZombieState = ZombieState.IDLE;
  speed: number = 40;
  target: Player | null = null;
  enragedTimer: number = 0;
  abilityTimer: number = 0;
  detectionRange: number = 400;
  investigatePos: Point | null = null;
  flankAngle: number = 0;
  isCharging: boolean = false;
  chargeTimer: number = 0;
  isPhasing: boolean = false;
  phaseTimer: number = 0;
  hitTimer: number = 0;
  stumbleTimer: number = 0;
  isBoss: boolean = false;

  constructor(type: ZombieType = ZombieType.STANDARD) {
    super();
    this.type = type;
    this.flankAngle = (Math.random() - 0.5) * Math.PI * 0.5; // Random flank offset
    switch (type) {
      case ZombieType.RUNNER:
        this.speed = 80;
        this.health = 50;
        this.detectionRange = 600;
        break;
      case ZombieType.SPITTER:
        this.speed = 30;
        this.health = 80;
        break;
      case ZombieType.SCREAMER:
        this.speed = 35;
        this.health = 120;
        break;
      case ZombieType.TANK:
        this.speed = 25;
        this.health = 300;
        this.detectionRange = 500;
        break;
      case ZombieType.STALKER:
        this.speed = 50;
        this.health = 60;
        this.detectionRange = 800;
        break;
      case ZombieType.EXPLOSIVE:
        this.speed = 60;
        this.health = 40;
        this.detectionRange = 500;
        break;
      case ZombieType.BLOATER:
        this.speed = 30;
        this.health = 200;
        this.detectionRange = 400;
        break;
      case ZombieType.SHRIEKER:
        this.speed = 45;
        this.health = 100;
        this.detectionRange = 700;
        break;
      case ZombieType.CRAWLER:
        this.speed = 20;
        this.health = 60;
        this.detectionRange = 300;
        break;
      case ZombieType.JUGGERNAUT:
        this.speed = 20;
        this.health = 1500;
        this.detectionRange = 600;
        this.isBoss = true;
        break;
      case ZombieType.HIVE_LORD:
        this.speed = 30;
        this.health = 800;
        this.detectionRange = 700;
        this.isBoss = true;
        break;
      case ZombieType.WRAITH:
        this.speed = 100;
        this.health = 400;
        this.detectionRange = 800;
        this.isBoss = true;
        break;
    }
  }

  update(dt: number, world: GameWorld) {
    const cappedDt = Math.min(dt, 0.1);
    if (this.isDying) {
      super.update(cappedDt, world);
      return;
    }

    if (this.enragedTimer > 0) {
      this.enragedTimer -= cappedDt;
    }

    if (this.hitTimer > 0) {
      this.hitTimer -= cappedDt;
    }

    if (this.stumbleTimer > 0) {
      this.stumbleTimer -= cappedDt;
      this.vel.x *= 0.6; // More significant slow
      this.vel.y *= 0.6;
    } else if (Math.random() < 0.005) { // Reduced frequency
      this.stumbleTimer = 0.3 + Math.random() * 0.4;
    }

    // Lunge behavior
    if (this.state === ZombieState.CHASING && Math.random() < 0.005) {
      this.vel.x *= 2.5;
      this.vel.y *= 2.5;
    }

    if (this.abilityTimer > 0) {
      this.abilityTimer -= cappedDt;
    }

    if (this.chargeTimer > 0) {
      this.chargeTimer -= cappedDt;
      if (this.chargeTimer <= 0) this.isCharging = false;
    }

    if (this.phaseTimer > 0) {
      this.phaseTimer -= cappedDt;
      if (this.phaseTimer <= 0) this.isPhasing = false;
    }

    let moveTarget: Point | null = null;

    if (this.target && !this.target.isDead) {
      const dx = this.target.pos.x - this.pos.x;
      const dy = this.target.pos.y - this.pos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist < this.detectionRange) {
        this.state = ZombieState.CHASING;
        moveTarget = { ...this.target.pos };

        // Flanking logic for Runners
        if (this.type === ZombieType.RUNNER && dist > 100) {
          const angle = Math.atan2(dy, dx) + this.flankAngle;
          moveTarget.x = this.pos.x + Math.cos(angle) * dist;
          moveTarget.y = this.pos.y + Math.sin(angle) * dist;
        }

        // Unique Abilities
        if (this.abilityTimer <= 0) {
          if (this.type === ZombieType.SPITTER && dist < 250) {
            // Spit acid
            this.abilityTimer = 4.0;
            const angle = Math.atan2(dy, dx);
            world.particles.push({
              pos: { ...this.pos },
              vel: { x: Math.cos(angle) * 200, y: Math.sin(angle) * 200 },
              life: 1.5,
              color: '#0f0',
              isAcid: true,
              glow: true
            });
          } else if (this.type === ZombieType.SCREAMER && dist < 300) {
            // Scream for reinforcements
            this.abilityTimer = 15.0;
            world.shake = 8;
            world.emitSound(this.pos, 800);
            const count = 1 + Math.floor(Math.random() * 2);
            for (let i = 0; i < count; i++) {
              const z = new Zombie(ZombieType.STANDARD);
              z.pos = { 
                x: this.pos.x + (Math.random() - 0.5) * 200, 
                y: this.pos.y + (Math.random() - 0.5) * 200 
              };
              z.target = this.target;
              world.zombies.push(z);
            }
            for (let i = 0; i < 15; i++) {
              const angle = (i / 15) * Math.PI * 2;
              world.particles.push({
                pos: { ...this.pos },
                vel: { x: Math.cos(angle) * 150, y: Math.sin(angle) * 150 },
                life: 0.5,
                color: '#fff'
              });
            }
          } else if (this.type === ZombieType.TANK && dist < 100) {
            // Ground slam
            this.abilityTimer = 6.0;
            world.shake = 15;
            world.emitSound(this.pos, 400);
            if (dist < 80) {
              this.target.health -= 20;
              // Knockback
              const angle = Math.atan2(dy, dx);
              this.target.pos.x += Math.cos(angle) * 50;
              this.target.pos.y += Math.sin(angle) * 50;
            }
            // Dust particles
            for (let i = 0; i < 20; i++) {
              const angle = Math.random() * Math.PI * 2;
              world.particles.push({
                pos: { ...this.pos },
                vel: { x: Math.cos(angle) * 100, y: Math.sin(angle) * 100 },
                life: 0.8,
                color: '#555'
              });
            }
          } else if (this.type === ZombieType.EXPLOSIVE && dist < 40) {
            // Self-destruct
            this.health = 0;
            this.isDying = true;
          } else if (this.type === ZombieType.SHRIEKER && dist < 500) {
            // Continuous shrieking
            world.emitSound(this.pos, 1000);
            if (Math.random() < 0.1) {
              world.shake = 2;
              // Visual ring
              for (let i = 0; i < 8; i++) {
                const angle = (i / 8) * Math.PI * 2;
                world.particles.push({
                  pos: { ...this.pos },
                  vel: { x: Math.cos(angle) * 100, y: Math.sin(angle) * 100 },
                  life: 0.3,
                  color: '#f0f'
                });
              }
            }
          } else if (this.type === ZombieType.JUGGERNAUT && dist < 400 && !this.isCharging) {
            // Juggernaut Charge
            this.abilityTimer = 8.0;
            this.isCharging = true;
            this.chargeTimer = 2.0;
            world.emitSound(this.pos, 500);
          } else if (this.type === ZombieType.HIVE_LORD && dist < 600) {
            // Hive Lord Spawning
            this.abilityTimer = 10.0;
            for (let i = 0; i < 3; i++) {
              const z = new Zombie(ZombieType.STANDARD);
              z.pos = { 
                x: this.pos.x + (Math.random() - 0.5) * 100, 
                y: this.pos.y + (Math.random() - 0.5) * 100 
              };
              z.target = this.target;
              world.zombies.push(z);
            }
            // Psychic slow
            this.target.activeEffects.push({ type: 'Psychic Slow', timer: 3.0 });
          } else if (this.type === ZombieType.WRAITH && dist < 500 && !this.isPhasing) {
            // Wraith Phasing
            this.abilityTimer = 8.0;
            this.isPhasing = true;
            this.phaseTimer = 3.0;
          }
        }

        // Stalker behavior: only move if player is NOT looking or if very close
        if (this.type === ZombieType.STALKER) {
          const playerAngle = this.target.aimAngle;
          const angleToZombie = Math.atan2(this.pos.y - this.target.pos.y, this.pos.x - this.target.pos.x);
          let diff = Math.abs(playerAngle - angleToZombie);
          if (diff > Math.PI) diff = 2 * Math.PI - diff;
          
          if (diff < 0.8 && dist > 150) {
            // Player is looking at stalker, stalker freezes
            moveTarget = null;
          }
        }
      } else if (world.lastSoundPos && Math.sqrt(Math.pow(world.lastSoundPos.x - this.pos.x, 2) + Math.pow(world.lastSoundPos.y - this.pos.y, 2)) < world.lastSoundRange) {
        this.state = ZombieState.INVESTIGATING;
        this.investigatePos = { ...world.lastSoundPos };
      }
    }

    if (this.state === ZombieState.INVESTIGATING && this.investigatePos) {
      moveTarget = this.investigatePos;
      const dist = Math.sqrt(Math.pow(moveTarget.x - this.pos.x, 2) + Math.pow(moveTarget.y - this.pos.y, 2));
      if (dist < 20) {
        this.state = ZombieState.IDLE;
        this.investigatePos = null;
      }
    }

    if (moveTarget) {
      let dx = moveTarget.x - this.pos.x;
      let dy = moveTarget.y - this.pos.y;
      let dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist > 5) {
        let vx = (dx / dist);
        let vy = (dy / dist);

        // Obstacle avoidance (simple steering)
        if (!this.isPhasing) {
          for (let i = world.obstacles.length - 1; i >= 0; i--) {
            const obs = world.obstacles[i];
            const padding = 30;
            if (this.pos.x + vx * 40 + padding > obs.x && this.pos.x + vx * 40 - padding < obs.x + obs.w &&
                this.pos.y + vy * 40 + padding > obs.y && this.pos.y + vy * 40 - padding < obs.y + obs.h) {
              
              if (this.isCharging && this.type === ZombieType.JUGGERNAUT) {
                // Destroy obstacle
                world.obstacles.splice(i, 1);
                world.shake = 10;
                // Debris particles
                for (let j = 0; j < 10; j++) {
                  world.particles.push({
                    pos: { x: obs.x + obs.w/2, y: obs.y + obs.h/2 },
                    vel: { x: (Math.random() - 0.5) * 200, y: (Math.random() - 0.5) * 200 },
                    life: 1.0,
                    color: '#555'
                  });
                }
                continue;
              }

              // Path blocked, try to steer
              const temp = vx;
              vx = -vy;
              vy = temp;
            }
          }
        }

        let currentSpeed = this.enragedTimer > 0 ? this.speed * 1.3 : this.speed;
        if (this.isCharging) currentSpeed = 250;
        
        this.vel.x = vx * currentSpeed;
        this.vel.y = vy * currentSpeed;
      } else {
        this.vel.x = 0;
        this.vel.y = 0;
      }
    } else {
      this.vel.x = 0;
      this.vel.y = 0;
    }

    super.update(cappedDt, world);
  }
}

export enum ItemType {
  AMMO = 0,
  FOOD = 1,
  WATER = 2,
  MEDKIT = 3,
  SCRAP = 4,
  CLOTH = 5,
  ALCOHOL = 6,
}

export interface Recipe {
  name: string;
  ingredients: Record<string, number>;
  result: string;
  description: string;
}

export const CRAFTING_RECIPES: Recipe[] = [
  { 
    name: 'Medkit', 
    ingredients: { 'Cloth': 2, 'Alcohol': 1 }, 
    result: 'Medkit',
    description: 'Heals 40 HP. Requires 2 Cloth, 1 Alcohol.'
  },
  { 
    name: 'Molotov', 
    ingredients: { 'Alcohol': 1, 'Cloth': 1 }, 
    result: 'Molotov',
    description: 'Explosive weapon. Requires 1 Alcohol, 1 Cloth.'
  },
  { 
    name: 'Bandage', 
    ingredients: { 'Cloth': 2 }, 
    result: 'Medkit',
    description: 'Basic healing. Requires 2 Cloth.'
  },
  {
    name: 'Purified Water',
    ingredients: { 'Water': 2 },
    result: 'Water',
    description: 'Better hydration. Requires 2 Water.'
  }
];

export enum ContainerType {
  CRATE = 0,
  BARREL = 1,
}

export interface Container {
  id: string;
  pos: Point;
  type: ContainerType;
  looted: boolean;
}

export interface HazardZone {
  pos: Point;
  radius: number;
  type: 'Radiation';
}

export enum WeatherType {
  CLEAR = 'Clear',
  FOG = 'Fog',
  RAIN = 'Rain',
  SNOW = 'Snow',
}

export class GameWorld {
  player: Player = new Player();
  zombies: Zombie[] = [];
  props: { pos: Point, type: ItemType, id: string, scavenged: boolean }[] = [];
  containers: Container[] = [];
  particles: { pos: Point, vel: Point, life: number, color: string, isAcid?: boolean, glow?: boolean }[] = [];
  floatingTexts: { pos: Point, text: string, life: number, color: string }[] = [];
  obstacles: Obstacle[] = [];
  buildings: Building[] = [];
  hazardZones: HazardZone[] = [];
  isAcidRainActive: boolean = false;
  acidRainTimer: number = 0;
  weather: WeatherType = WeatherType.CLEAR;
  weatherTimer: number = 30;
  shake: number = 0;
  hitFlash: number = 0;
  activeMinigame: { containerId: string, type: 'lockpick' } | null = null;
  mapWidth: number = 2000;
  mapHeight: number = 2000;
  camPos: Point | null = null;
  lastSoundPos: Point | null = null;
  lastSoundRange: number = 0;
  soundTimer: number = 0;

  toggleDoor(pos: Point) {
    this.buildings.forEach(b => {
      const dx = b.doorX + b.doorW / 2 - pos.x;
      const dy = b.y - pos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist < 60) {
        b.doorOpen = !b.doorOpen;
        if (b.doorOpen) {
          // Remove door obstacle
          if (b.doorObstacle) {
            this.obstacles = this.obstacles.filter(o => o !== b.doorObstacle);
          }
        } else {
          // Add door obstacle back
          if (b.doorObstacle && !this.obstacles.includes(b.doorObstacle)) {
            this.obstacles.push(b.doorObstacle);
          }
        }
        this.emitSound(pos, 300);
      }
    });
  }

  constructor() {
    // Add buildings
    for (let i = 0; i < 12; i++) {
      const bw = 150 + Math.random() * 200;
      const bh = 150 + Math.random() * 200;
      const bx = Math.random() * (this.mapWidth - bw - 200) + 100;
      const by = Math.random() * (this.mapHeight - bh - 200) + 100;
      
      const walls: Obstacle[] = [];
      const wallThick = 16;
      const doorSize = 48;
      
      // Top wall (with door)
      walls.push({ x: bx, y: by, w: (bw - doorSize) / 2, h: wallThick });
      walls.push({ x: bx + (bw + doorSize) / 2, y: by, w: (bw - doorSize) / 2, h: wallThick });
      
      // Bottom wall
      walls.push({ x: bx, y: by + bh - wallThick, w: bw, h: wallThick });
      
      // Left wall
      walls.push({ x: bx, y: by + wallThick, w: wallThick, h: bh - wallThick * 2 });
      
      // Right wall
      walls.push({ x: bx + bw - wallThick, y: by + wallThick, w: wallThick, h: bh - wallThick * 2 });

      const doorObstacle = { x: bx + (bw - doorSize) / 2, y: by, w: doorSize, h: wallThick };

      this.buildings.push({
        x: bx, y: by, w: bw, h: bh,
        walls: walls,
        floorType: Math.random() > 0.5 ? 1 : 2, // 1: wood, 2: tile (from row 51)
        roofOpacity: 1.0,
        doorX: bx + (bw - doorSize) / 2,
        doorW: doorSize,
        doorOpen: false,
        doorObstacle: doorObstacle
      });
      
      this.obstacles.push(...walls, doorObstacle);

      // Add containers inside buildings
      for (let j = 0; j < 2; j++) {
        const cPos = { 
          x: bx + 30 + Math.random() * (bw - 60), 
          y: by + 30 + Math.random() * (bh - 60) 
        };
        // Ensure not in doorway
        if (Math.abs(cPos.x - (bx + bw/2)) < doorSize/2 + 20 && Math.abs(cPos.y - by) < 40) continue;

        this.containers.push({
          id: Math.random().toString(36).substr(2, 9),
          pos: cPos,
          type: Math.random() > 0.5 ? ContainerType.CRATE : ContainerType.BARREL,
          looted: false
        });
      }
    }

    // Add some containers outside
    for (let i = 0; i < 20; i++) {
      const pos = { x: Math.random() * 2000, y: Math.random() * 2000 };
      if (this.obstacles.some(obs => pos.x > obs.x && pos.x < obs.x + obs.w && pos.y > obs.y && pos.y < obs.y + obs.h)) continue;
      
      this.containers.push({
        id: Math.random().toString(36).substr(2, 9),
        pos: pos,
        type: Math.random() > 0.5 ? ContainerType.CRATE : ContainerType.BARREL,
        looted: false
      });
    }

    // Find a valid spawn for the player
    let playerSpawn = { x: 1000, y: 1000 };
    let playerValid = false;
    while (!playerValid) {
      playerValid = !this.obstacles.some(obs => 
        playerSpawn.x + 20 > obs.x && playerSpawn.x - 20 < obs.x + obs.w &&
        playerSpawn.y + 20 > obs.y && playerSpawn.y - 20 < obs.y + obs.h
      );
      if (!playerValid) {
        playerSpawn.x = Math.random() * 1800 + 100;
        playerSpawn.y = Math.random() * 1800 + 100;
      }
    }
    this.player.pos = playerSpawn;
    this.player.ammo = 20;
    this.player.clipAmmo = 10;

    // Add Radiation Zones
    for (let i = 0; i < 5; i++) {
      this.hazardZones.push({
        pos: { x: Math.random() * 2000, y: Math.random() * 2000 },
        radius: 150 + Math.random() * 100,
        type: 'Radiation'
      });
    }

    for (let i = 0; i < 25; i++) {
      this.spawnZombie();
    }
    for (let i = 0; i < 60; i++) {
      const propPos = { x: Math.random() * 2000, y: Math.random() * 2000 };
      // Ensure props don't spawn inside obstacles
      if (this.obstacles.some(obs => propPos.x > obs.x && propPos.x < obs.x + obs.w && propPos.y > obs.y && propPos.y < obs.y + obs.h)) continue;

      this.props.push({
        id: Math.random().toString(36).substr(2, 9),
        pos: propPos,
        type: Math.floor(Math.random() * 7) as ItemType,
        scavenged: false
      });
    }
  }

  spawnZombie() {
    let type: ZombieType;
    const rand = Math.random();
    
    if (rand < 0.02) {
      // 2% chance for a Boss
      const bosses = [ZombieType.JUGGERNAUT, ZombieType.HIVE_LORD, ZombieType.WRAITH];
      type = bosses[Math.floor(Math.random() * bosses.length)];
    } else {
      const types = [
        ZombieType.STANDARD, ZombieType.STANDARD, 
        ZombieType.RUNNER, ZombieType.RUNNER,
        ZombieType.SPITTER, 
        ZombieType.SCREAMER,
        ZombieType.TANK,
        ZombieType.STALKER,
        ZombieType.EXPLOSIVE,
        ZombieType.BLOATER,
        ZombieType.SHRIEKER,
        ZombieType.CRAWLER
      ];
      type = types[Math.floor(Math.random() * types.length)];
    }
    
    const z = new Zombie(type);
    
    let spawnPos = { x: 0, y: 0 };
    let valid = false;
    while (!valid) {
      // Spawn away from player
      const angle = Math.random() * Math.PI * 2;
      const dist = 600 + Math.random() * 400;
      spawnPos = { 
        x: this.player.pos.x + Math.cos(angle) * dist, 
        y: this.player.pos.y + Math.sin(angle) * dist 
      };
      
      // Keep within bounds
      spawnPos.x = Math.max(50, Math.min(this.mapWidth - 50, spawnPos.x));
      spawnPos.y = Math.max(50, Math.min(this.mapHeight - 50, spawnPos.y));

      valid = !this.obstacles.some(obs => 
        spawnPos.x > obs.x && spawnPos.x < obs.x + obs.w &&
        spawnPos.y > obs.y && spawnPos.y < obs.y + obs.h
      );
    }
    z.pos = spawnPos;
    z.target = this.player;
    this.zombies.push(z);
  }

  triggerExplosion(pos: Point, radius: number, damage: number) {
    // Damage zombies
    this.zombies.forEach(z => {
      if (z.isDying) return;
      const dx = z.pos.x - pos.x;
      const dy = z.pos.y - pos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < radius) {
        z.health -= damage;
      }
    });

    // Particles
    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 200;
      this.particles.push({
        pos: { ...pos },
        vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        life: 0.5 + Math.random() * 0.5,
        color: Math.random() > 0.5 ? '#f39c12' : '#e74c3c',
        glow: true
      });
    }
    
    this.shake = 8;
    this.emitSound(pos, radius * 2);
  }

  emitSound(pos: Point, range: number) {
    this.lastSoundPos = { ...pos };
    this.lastSoundRange = range;
    this.soundTimer = 2.0;
  }

  isInsideBuilding(pos: Point): boolean {
    return this.buildings.some(b => 
      pos.x > b.x && pos.x < b.x + b.w &&
      pos.y > b.y && pos.y < b.y + b.h
    );
  }

  isNearDoorway(pos: Point): boolean {
    return this.buildings.some(b => {
      const dx = Math.abs(pos.x - (b.doorX + b.doorW/2));
      const dy = Math.abs(pos.y - b.y);
      return dx < b.doorW/2 + 20 && dy < 40;
    });
  }

  update(dt: number) {
    this.player.update(dt, this);
    this.zombies.forEach(z => z.update(dt, this));

    // Update buildings (roof opacity and player protection)
    const playerInsideBuilding = this.isInsideBuilding(this.player.pos);
    this.buildings.forEach(b => {
      const isInside = this.player.pos.x > b.x && this.player.pos.x < b.x + b.w &&
                       this.player.pos.y > b.y && this.player.pos.y < b.y + b.h;
      
      const targetOpacity = isInside ? 0.2 : 1.0;
      b.roofOpacity += (targetOpacity - b.roofOpacity) * 0.1;
    });

    // Acid Rain Cycle
    this.acidRainTimer -= dt;
    if (this.acidRainTimer <= 0) {
      this.isAcidRainActive = !this.isAcidRainActive;
      this.acidRainTimer = this.isAcidRainActive ? 15 + Math.random() * 10 : 30 + Math.random() * 20;
      
      this.floatingTexts.push({
        pos: { x: this.player.pos.x, y: this.player.pos.y - 50 },
        text: this.isAcidRainActive ? "!!! ACID RAIN STARTING !!!" : "Acid Rain Cleared",
        life: 2.0,
        color: this.isAcidRainActive ? '#f00' : '#4ade80'
      });
    }

    if (this.isAcidRainActive) {
      // Acid rain damage (only if not inside building)
      if (!playerInsideBuilding) {
        this.player.health -= 1.5 * dt;
        // Visuals
        if (Math.random() < 0.3) {
          const spawnPos = { 
            x: this.player.pos.x + (Math.random() - 0.5) * 800, 
            y: this.player.pos.y + (Math.random() - 0.5) * 800 
          };
          // Don't spawn rain inside buildings
          if (!this.isInsideBuilding(spawnPos)) {
            this.particles.push({
              pos: spawnPos,
              vel: { x: 20, y: 200 },
              life: 0.5,
              color: '#0f0'
            });
          }
        }
      }
    }

    // Dynamic Weather Cycle
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const weathers = [WeatherType.CLEAR, WeatherType.FOG, WeatherType.RAIN, WeatherType.SNOW];
      const nextWeather = weathers[Math.floor(Math.random() * weathers.length)];
      this.weather = nextWeather;
      this.weatherTimer = 40 + Math.random() * 40;

      this.floatingTexts.push({
        pos: { x: this.player.pos.x, y: this.player.pos.y - 70 },
        text: `Weather: ${this.weather}`,
        life: 3.0,
        color: '#fff'
      });
    }

    // Weather Visual Effects (Particles)
    if (!playerInsideBuilding) {
      if (this.weather === WeatherType.RAIN) {
        if (Math.random() < 0.5) {
          this.particles.push({
            pos: { 
              x: this.player.pos.x + (Math.random() - 0.5) * 1000, 
              y: this.player.pos.y - 500 
            },
            vel: { x: 50, y: 600 },
            life: 1.0,
            color: '#74b9ff'
          });
        }
      } else if (this.weather === WeatherType.SNOW) {
        if (Math.random() < 0.3) {
          this.particles.push({
            pos: { 
              x: this.player.pos.x + (Math.random() - 0.5) * 1000, 
              y: this.player.pos.y - 500 
            },
            vel: { x: (Math.random() - 0.5) * 50, y: 100 },
            life: 5.0,
            color: '#fff'
          });
        }
      }
    }

    // Radiation Zones
    this.hazardZones.forEach(zone => {
      const dx = this.player.pos.x - zone.pos.x;
      const dy = this.player.pos.y - zone.pos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < zone.radius) {
        const intensity = 1 - (dist / zone.radius);
        
        // Radiation damage (only if not inside building)
        if (!playerInsideBuilding) {
          this.player.rads += 10 * intensity * dt;
          this.player.health -= 2 * intensity * dt;
        }
        
        if (Math.random() < 0.1) {
          const spawnPos = { 
            x: zone.pos.x + (Math.random() - 0.5) * zone.radius * 2,
            y: zone.pos.y + (Math.random() - 0.5) * zone.radius * 2
          };
          // Don't spawn radiation particles inside buildings
          if (!this.isInsideBuilding(spawnPos)) {
            this.particles.push({
              pos: spawnPos,
              vel: { x: 0, y: -20 },
              life: 1.0,
              color: '#ffff00',
              glow: true
            });
          }
        }
      }
    });

    if (this.soundTimer > 0) {
      this.soundTimer -= dt;
      if (this.soundTimer <= 0) {
        this.lastSoundPos = null;
      }
    }

    // Respawn zombies if count is low
    const activeZombies = this.zombies.filter(z => !z.isDying && !z.isDead).length;
    if (activeZombies < 20 && Math.random() < 0.05) {
      this.spawnZombie();
    }

    if (this.shake > 0) this.shake -= dt * 20;
    if (this.hitFlash > 0) this.hitFlash -= dt * 5;

    // Particles
    this.particles.forEach(p => {
      const prevY = p.pos.y;
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.life -= dt;

      // Acid rain "physics": hit roofs
      if (p.vel.y > 0 && !p.isAcid && p.color === '#0f0') {
        if (this.isInsideBuilding(p.pos)) {
          // Splash particles on roof
          if (Math.random() < 0.1) {
            for (let i = 0; i < 3; i++) {
              this.particles.push({
                pos: { ...p.pos },
                vel: { x: (Math.random() - 0.5) * 40, y: -20 },
                life: 0.2,
                color: '#0f0'
              });
            }
          }
          p.life = 0; // Particle hit the roof
        }
      }

      // Acid damage
      if (p.isAcid && !this.player.isDead) {
        const dx = p.pos.x - this.player.pos.x;
        const dy = p.pos.y - this.player.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 15) {
          this.player.health -= 5 * dt; // Continuous acid damage
          this.shake = 1;
        }
      }
    });
    this.particles = this.particles.filter(p => p.life > 0);

    // Repel zombies from doorways to keep them clear
    this.zombies.forEach(z => {
      if (z.isDying) return;
      this.buildings.forEach(b => {
        const dx = z.pos.x - (b.doorX + b.doorW/2);
        const dy = z.pos.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 40) {
          // Repel force
          const angle = Math.atan2(dy, dx);
          z.pos.x += Math.cos(angle) * 100 * dt;
          z.pos.y += Math.sin(angle) * 100 * dt;
        }
      });
    });

    // Floating Texts
    this.floatingTexts.forEach(t => {
      t.pos.y -= dt * 30; // Float up
      t.life -= dt;
    });
    this.floatingTexts = this.floatingTexts.filter(t => t.life > 0);

    // Scavenging logic (for containers/crates)
    if (this.player.scavenging && this.player.scavengeTimer > 0.4 && !this.activeMinigame) {
      this.player.scavenging = false;
      this.player.scavengeTimer = 0;
      
      // Check containers
      this.containers.forEach(c => {
        if (!c.looted) {
          const dx = c.pos.x - this.player.pos.x;
          const dy = c.pos.y - this.player.pos.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 50) {
            // Trigger minigame
            this.activeMinigame = { containerId: c.id, type: 'lockpick' };
          }
        }
      });
    }

    // Walk-over item pickup (Props)
    this.props.forEach(p => {
      if (!p.scavenged) {
        const dx = p.pos.x - this.player.pos.x;
        const dy = p.pos.y - this.player.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // Pick up if close enough (no button needed for loose items, or very fast)
        if (dist < 30) {
          p.scavenged = true;
          const itemMap = {
            [ItemType.AMMO]: 'Ammo',
            [ItemType.FOOD]: 'Food',
            [ItemType.WATER]: 'Water',
            [ItemType.MEDKIT]: 'Medkit',
            [ItemType.SCRAP]: 'Scrap',
            [ItemType.CLOTH]: 'Cloth',
            [ItemType.ALCOHOL]: 'Alcohol',
          };
          const found = itemMap[p.type];
          if (this.player.inventory.length < 5) {
            this.player.inventory.push(found);
            this.shake = 2;
            this.player.scavengeGlowTimer = 0.3;
            
            this.floatingTexts.push({
              pos: { x: this.player.pos.x, y: this.player.pos.y - 20 },
              text: `+ ${found}`,
              life: 1.0,
              color: '#4ade80'
            });
            
            for (let i = 0; i < 8; i++) {
              const angle = Math.random() * Math.PI * 2;
              const speed = 30 + Math.random() * 30;
              this.particles.push({
                pos: { ...p.pos },
                vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
                life: 0.4,
                color: '#fff',
                glow: true
              });
            }
          } else {
            // Inventory full feedback
            p.scavenged = false; // Don't consume if full
            if (this.player.scavengeGlowTimer <= 0) {
              this.floatingTexts.push({
                pos: { x: this.player.pos.x, y: this.player.pos.y - 40 },
                text: "INVENTORY FULL",
                life: 1.0,
                color: '#f87171'
              });
              this.player.scavengeGlowTimer = 1.0;
            }
          }
        }
      }
    });

    // Simple collision/combat
    const player = this.player;
    const weapon = WEAPONS[player.equippedWeapon];

    // Trigger attack logic once per animation cycle
    const isAttackFrame = (player.attacking && player.frame >= 3 && player.frame <= 5) || 
                          (player.shooting && player.frame >= 1 && player.frame <= 2);

    if (isAttackFrame && !player.attackTriggered) {
      player.attackTriggered = true;
      this.zombies.forEach(z => {
        if (z.isDying) return;
        const dx = z.pos.x - player.pos.x;
        const dy = z.pos.y - player.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < weapon.range) {
          // Precise aiming check
          const angle = Math.atan2(dy, dx);
          let targetAngle = player.aimAngle;
          
          let diff = Math.abs(angle - targetAngle);
          if (diff > Math.PI) diff = 2 * Math.PI - diff;
          
          // Cone check: 0.5 for pistol, 1.0 for crowbar (wider)
          const cone = weapon.isRanged ? 0.5 : 1.0;
          
          // Crawler is harder to hit (narrower cone required)
          const effectiveCone = z.type === ZombieType.CRAWLER ? cone * 0.5 : cone;

          if (diff > effectiveCone) return;

          z.health -= weapon.damage;
          z.hitTimer = 0.2; // Flash zombie on hit
          this.shake = weapon.isRanged ? 4 : 8; 
          
          // Knockback for melee
          if (!weapon.isRanged) {
            const kbAngle = Math.atan2(z.pos.y - player.pos.y, z.pos.x - player.pos.x);
            z.pos.x += Math.cos(kbAngle) * 15;
            z.pos.y += Math.sin(kbAngle) * 15;
            z.stumbleTimer = 0.4; // Stun them briefly
            
            this.hitFlash = 1.0; // Melee hit flash
            // Impact particles
            for (let i = 0; i < 10; i++) {
              const angle = Math.random() * Math.PI * 2;
              const speed = 50 + Math.random() * 100;
              this.particles.push({
                pos: { ...z.pos },
                vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
                life: 0.3,
                color: '#fff',
                glow: true
              });
            }
            // Floating text
            this.floatingTexts.push({
              pos: { x: z.pos.x, y: z.pos.y - 20 },
              text: "HIT!",
              life: 0.5,
              color: '#fff'
            });
          }
          // Blood particles
          for (let i = 0; i < 5; i++) {
            this.particles.push({
              pos: { ...z.pos },
              vel: { x: (Math.random() - 0.5) * 100, y: (Math.random() - 0.5) * 100 },
              life: 0.5,
              color: '#800'
            });
          }
          if (z.health <= 0) z.isDying = true;
        }
      });
    }

    // Explosive/Bloater zombie death logic
    this.zombies.forEach(z => {
      if (z.isDying && z.deathTimer === 0) {
        if (z.type === ZombieType.EXPLOSIVE || z.type === ZombieType.BLOATER) {
          // Trigger explosion once
          const isBloater = z.type === ZombieType.BLOATER;
          this.shake = isBloater ? 15 : 10;
          this.emitSound(z.pos, isBloater ? 800 : 600);
          
          const explosionRadius = isBloater ? 150 : 100;
          const explosionDamage = isBloater ? 60 : 40;

          // Damage nearby
          const dist = Math.sqrt(Math.pow(z.pos.x - player.pos.x, 2) + Math.pow(z.pos.y - player.pos.y, 2));
          if (dist < explosionRadius) {
            player.health -= explosionDamage * (1 - dist / explosionRadius);
          }
          
          // Bloater leaves acid
          if (isBloater) {
            for (let i = 0; i < 15; i++) {
              const angle = Math.random() * Math.PI * 2;
              const dist = Math.random() * 100;
              this.particles.push({
                pos: { x: z.pos.x + Math.cos(angle) * dist, y: z.pos.y + Math.sin(angle) * dist },
                vel: { x: 0, y: 0 },
                life: 5.0,
                color: '#0f0',
                isAcid: true
              });
            }
          }

          // Explosion particles
          for (let i = 0; i < (isBloater ? 50 : 30); i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 50 + Math.random() * (isBloater ? 300 : 200);
            this.particles.push({
              pos: { ...z.pos },
              vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
              life: 1.0,
              color: isBloater ? '#2ecc71' : (Math.random() > 0.5 ? '#f39c12' : '#e74c3c'),
              glow: true
            });
          }
        }
      }
    });

    // Zombie damage to player
    this.zombies.forEach(z => {
      if (!z.isDead && !z.isDying) {
        const dx = z.pos.x - this.player.pos.x;
        const dy = z.pos.y - this.player.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 20) {
          let damage = 0.15; // Reduced base damage
          // Buffs reduce damage
          if (this.player.activeEffects.some(e => e.type === 'Satiated')) damage *= 0.8;
          if (this.player.activeEffects.some(e => e.type === 'Hydrated')) damage *= 0.8;
          
          this.player.health -= damage;
          this.shake = 1.5; // Reduced shake on hit
          
          // Enrage zombie on hit
          z.enragedTimer = 5;
          
          if (this.player.health <= 0) this.player.isDead = true;
        }
      }
    });

    this.zombies = this.zombies.filter(z => !z.isDead);
  }

  getNearestZombie(pos: Point, maxDist: number): Zombie | null {
    let nearest: Zombie | null = null;
    let minDist = maxDist;
    this.zombies.forEach(z => {
      if (z.isDying) return;
      const dx = z.pos.x - pos.x;
      const dy = z.pos.y - pos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < minDist) {
        minDist = dist;
        nearest = z;
      }
    });
    return nearest;
  }

  completeMinigame(success: boolean) {
    if (!this.activeMinigame) return;
    
    const container = this.containers.find(c => c.id === this.activeMinigame?.containerId);
    if (container) {
      container.looted = true;
      
      // Loot quality based on success
      const lootCount = success ? 3 : 1;
      const qualityText = success ? "!!! GREAT LOOT !!!" : "Basic Loot";
      const qualityColor = success ? '#f1c40f' : '#bdc3c7';

      for (let i = 0; i < lootCount; i++) {
        const type = Math.floor(Math.random() * 4) as ItemType;
        this.props.push({
          id: Math.random().toString(36).substr(2, 9),
          pos: { 
            x: container.pos.x + (Math.random() - 0.5) * 20, 
            y: container.pos.y + (Math.random() - 0.5) * 20 
          },
          type: type,
          scavenged: false
        });
      }

      this.floatingTexts.push({
        pos: { x: container.pos.x, y: container.pos.y - 30 },
        text: qualityText,
        life: 2.0,
        color: qualityColor
      });

      // Wood/Metal particles
      for (let i = 0; i < 12; i++) {
        const angle = Math.random() * Math.PI * 2;
        this.particles.push({
          pos: { ...container.pos },
          vel: { x: Math.cos(angle) * 80, y: Math.sin(angle) * 80 },
          life: 0.6,
          color: container.type === ContainerType.CRATE ? '#5d4037' : '#7f8c8d'
        });
      }
    }
    
    this.activeMinigame = null;
  }
}
