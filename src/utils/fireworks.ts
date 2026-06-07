interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
  alpha: number;
  trail: { x: number; y: number }[];
}

interface Explosion {
  x: number;
  y: number;
  particles: Particle[];
  maxLife: number;
  age: number;
}

const SATURATED_COLORS = [
  '#FF0000', '#FFFF00', '#0066FF', '#00CC00', '#FF8800', '#CC00FF',
  '#FF0044', '#FFCC00', '#0088FF', '#00FF66', '#FF4400', '#8800FF',
];

function randomColor(): string {
  return SATURATED_COLORS[Math.floor(Math.random() * SATURATED_COLORS.length)];
}

export class FireworksEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private explosions: Explosion[] = [];
  private animationId: number | null = null;
  private running = false;
  private roundCount = 0;
  private lastRoundTime = 0;
  private roundInterval = 800;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    this.roundCount = 0;
    this.lastRoundTime = performance.now();
    this.fireRound();
    this.loop();
  }

  stop() {
    this.running = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.fadeOut();
  }

  private fireRound() {
    // 每轮5-8个烟花
    const count = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      const x = Math.random() * this.canvas.width * 0.8 + this.canvas.width * 0.1;
      const y = Math.random() * this.canvas.height * 0.6 + this.canvas.height * 0.05;
      const baseColor = randomColor();

      // 每个烟花30-50个粒子
      const particleCount = 30 + Math.floor(Math.random() * 21);
      const particles: Particle[] = [];
      for (let j = 0; j < particleCount; j++) {
        const angle = (Math.PI * 2 * j) / particleCount + (Math.random() - 0.5) * 0.4;
        const speed = Math.random() * 5 + 2;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 90 + Math.random() * 50,
          maxLife: 140,
          color: Math.random() < 0.4 ? randomColor() : baseColor,
          size: 4 + Math.random() * 3,
          gravity: 0.04 + Math.random() * 0.04,
          alpha: 1,
          trail: [],
        });
      }
      this.explosions.push({ x, y, particles, maxLife: 140, age: 0 });
    }
    this.roundCount++;
  }

  private fadeOut() {
    const fade = () => {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      let hasParticles = false;
      for (const ex of this.explosions) {
        for (const p of ex.particles) {
          p.alpha -= 0.06;
          if (p.alpha > 0) {
            hasParticles = true;
            this.drawParticle(p);
          }
        }
      }
      if (hasParticles) {
        requestAnimationFrame(fade);
      } else {
        this.explosions = [];
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    };
    fade();
  }

  private drawParticle(p: Particle) {
    this.ctx.save();
    this.ctx.globalAlpha = Math.max(0, p.alpha);
    this.ctx.fillStyle = p.color;
    this.ctx.strokeStyle = p.color;
    this.ctx.lineWidth = 2.5;

    // 拖尾
    if (p.trail.length > 1) {
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) {
        this.ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      this.ctx.lineTo(p.x, p.y);
      this.ctx.stroke();
    }

    // 实心圆点
    this.ctx.beginPath();
    this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  private loop = () => {
    if (!this.running) return;

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const now = performance.now();

    // 每800ms一轮新爆炸，至少3轮
    if (this.roundCount < 3 || (this.roundCount >= 3 && now - this.lastRoundTime > this.roundInterval)) {
      if (this.explosions.length < 12) {
        this.fireRound();
        this.lastRoundTime = now;
      }
    }

    // 始终持续生成，直到stop被调用
    if (now - this.lastRoundTime > this.roundInterval && this.explosions.length < 8) {
      this.fireRound();
      this.lastRoundTime = now;
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.age++;

      let alive = false;
      for (let j = ex.particles.length - 1; j >= 0; j--) {
        const p = ex.particles[j];

        // 存储拖尾位置
        if (p.life % 3 === 0) {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 5) p.trail.shift();
        }

        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.life--;

        // 闪烁渐隐
        const fadeRatio = p.life / p.maxLife;
        p.alpha = fadeRatio * (0.8 + 0.2 * Math.sin(p.life * 0.3));

        if (p.life <= 0 || p.alpha <= 0.01) {
          ex.particles.splice(j, 1);
        } else {
          alive = true;
          this.drawParticle(p);
        }
      }

      if (!alive) {
        this.explosions.splice(i, 1);
      }
    }

    this.animationId = requestAnimationFrame(this.loop);
  };
}
