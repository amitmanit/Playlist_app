/**
 * Particle Canvas — Subtle floating golden light particles
 * Resembles floating diya reflections on water
 */

(function () {
const canvas = document.getElementById('particleCanvas');
if (canvas) {
  const ctx = canvas.getContext('2d');
  let particles = [];
  let animFrame = null;
  let isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Responsive particle count
  function getParticleCount() {
    if (isReduced) return 0;
    if (window.innerWidth < 600) return 8;
    if (window.innerWidth < 1024) return 14;
    return 20;
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  class Particle {
    constructor() {
      this.reset();
    }

    reset() {
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
      this.size = Math.random() * 2.5 + 1;
      this.speedX = (Math.random() - 0.5) * 0.3;
      this.speedY = -Math.random() * 0.25 - 0.05;
      this.opacity = Math.random() * 0.4 + 0.1;
      this.opacitySpeed = Math.random() * 0.008 + 0.002;
      this.opacityDir = 1;
      // Warm golden hue variations
      this.hue = 35 + Math.random() * 15; // 35-50 (golden range)
      this.saturation = 80 + Math.random() * 20;
      this.lightness = 60 + Math.random() * 20;
    }

    update() {
      this.x += this.speedX;
      this.y += this.speedY;

      // Gentle opacity pulsing
      this.opacity += this.opacitySpeed * this.opacityDir;
      if (this.opacity > 0.5) this.opacityDir = -1;
      if (this.opacity < 0.05) this.opacityDir = 1;

      // Wrap around
      if (this.y < -10) {
        this.y = canvas.height + 10;
        this.x = Math.random() * canvas.width;
      }
      if (this.x < -10) this.x = canvas.width + 10;
      if (this.x > canvas.width + 10) this.x = -10;
    }

    draw() {
      ctx.save();
      ctx.globalAlpha = this.opacity;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${this.hue}, ${this.saturation}%, ${this.lightness}%, 1)`;
      ctx.fill();

      // Subtle glow
      ctx.globalAlpha = this.opacity * 0.3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size * 3, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${this.hue}, ${this.saturation}%, ${this.lightness}%, 0.3)`;
      ctx.fill();
      ctx.restore();
    }
  }

  function initParticles() {
    particles = [];
    const count = getParticleCount();
    for (let i = 0; i < count; i++) {
      particles.push(new Particle());
    }
  }

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.update();
      p.draw();
    });
    animFrame = requestAnimationFrame(animate);
  }

  function start() {
    resize();
    initParticles();
    if (!isReduced && particles.length > 0) {
      animate();
    }
  }

  window.addEventListener('resize', () => {
    resize();
    initParticles();
  });

  // Export for app.js to call
  window.initParticles = start;
}
})();
