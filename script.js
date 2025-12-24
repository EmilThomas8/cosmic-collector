class CosmicCollector {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.scoreElement = document.getElementById('score');
        this.highScoreElement = document.getElementById('high-score');
        this.livesElement = document.getElementById('lives');
        this.gameStatus = document.getElementById('gameStatus');
        this.touchControls = document.getElementById('touchControls');
        
        // Game state
        this.gameState = 'menu'; // menu, playing, paused, gameOver
        this.score = 0;
        this.highScore = localStorage.getItem('cosmicHighScore') || 0;
        this.lives = 3;
        this.level = 1;
        
        // Input detection
        this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        this.currentInputType = null;
        this.input = {
            x: 0,
            y: 0,
            boost: false,
            mouseDown: false
        };
        
        // Player
        this.player = {
            x: 400,
            y: 300,
            radius: 20,
            speed: 5,
            color: '#00f3ff',
            boostMultiplier: 2,
            isBoosting: false
        };
        
        // Game objects
        this.stars = [];
        this.asteroids = [];
        this.particles = [];
        
        // Timing
        this.lastTime = 0;
        this.starSpawnTimer = 0;
        this.asteroidSpawnTimer = 0;
        this.boostCooldown = 0;
        
        // Audio
        this.audio = {
            enabled: true,
            music: true,
            sounds: {
                collect: new Audio('https://assets.mixkit.co/sfx/preview/mixkit-unlock-game-notification-253.mp3'),
                crash: new Audio('https://assets.mixkit.co/sfx/preview/mixkit-retro-game-emergency-alarm-1000.mp3'),
                boost: new Audio('https://assets.mixkit.co/sfx/preview/mixkit-fast-rocket-whoosh-1094.mp3')
            }
        };
        
        this.init();
    }
    
    init() {
        // Set canvas size
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        // Set high score
        this.highScoreElement.textContent = this.highScore;
        
        // Detect input method
        this.detectInputMethod();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Start game loop
        requestAnimationFrame((time) => this.gameLoop(time));
        
        // Initial spawn
        this.spawnInitialObjects();
    }
    
    resizeCanvas() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth;
        this.canvas.height = container.clientHeight;
        this.player.x = this.canvas.width / 2;
        this.player.y = this.canvas.height / 2;
    }
    
    detectInputMethod() {
        const keyboardInfo = document.getElementById('keyboardInfo');
        const mouseInfo = document.getElementById('mouseInfo');
        const touchInfo = document.getElementById('touchInfo');
        
        if (this.isTouchDevice) {
            this.currentInputType = 'touch';
            this.touchControls.style.display = 'flex';
            touchInfo.classList.add('active');
            this.setupTouchControls();
        } else {
            this.currentInputType = 'keyboard';
            keyboardInfo.classList.add('active');
            mouseInfo.classList.add('active');
        }
        
        // Listen for input changes
        document.addEventListener('keydown', () => {
            if (this.currentInputType !== 'keyboard') {
                this.currentInputType = 'keyboard';
                keyboardInfo.classList.add('active');
                mouseInfo.classList.add('active');
                touchInfo.classList.remove('active');
                this.touchControls.style.display = 'none';
            }
        });
        
        document.addEventListener('mousedown', () => {
            if (this.currentInputType !== 'keyboard') {
                this.currentInputType = 'keyboard';
                keyboardInfo.classList.add('active');
                mouseInfo.classList.add('active');
                touchInfo.classList.remove('active');
                this.touchControls.style.display = 'none';
            }
        });
        
        document.addEventListener('touchstart', () => {
            if (this.currentInputType !== 'touch') {
                this.currentInputType = 'touch';
                touchInfo.classList.add('active');
                keyboardInfo.classList.remove('active');
                mouseInfo.classList.remove('active');
                this.touchControls.style.display = 'flex';
            }
        }, { passive: true });
    }
    
    setupEventListeners() {
        // Keyboard controls
        document.addEventListener('keydown', (e) => {
            if (this.gameState === 'playing') {
                switch(e.key.toLowerCase()) {
                    case 'w':
                    case 'arrowup': this.input.y = -1; break;
                    case 's':
                    case 'arrowdown': this.input.y = 1; break;
                    case 'a':
                    case 'arrowleft': this.input.x = -1; break;
                    case 'd':
                    case 'arrowright': this.input.x = 1; break;
                    case ' ': 
                        this.activateBoost();
                        break;
                    case 'escape':
                    case 'p': this.togglePause(); break;
                }
            }
            
            if (e.key === 'Enter' && this.gameState === 'menu') {
                this.startGame();
            }
        });
        
        document.addEventListener('keyup', (e) => {
            switch(e.key.toLowerCase()) {
                case 'w':
                case 's':
                case 'arrowup':
                case 'arrowdown': 
                    if (this.input.y === -1 && (e.key === 'w' || e.key === 'ArrowUp')) this.input.y = 0;
                    if (this.input.y === 1 && (e.key === 's' || e.key === 'ArrowDown')) this.input.y = 0;
                    break;
                case 'a':
                case 'd':
                case 'arrowleft':
                case 'arrowright':
                    if (this.input.x === -1 && (e.key === 'a' || e.key === 'ArrowLeft')) this.input.x = 0;
                    if (this.input.x === 1 && (e.key === 'd' || e.key === 'ArrowRight')) this.input.x = 0;
                    break;
                case ' ': this.input.boost = false; break;
            }
        });
        
        // Mouse controls
        this.canvas.addEventListener('mousedown', (e) => {
            this.input.mouseDown = true;
            this.handleMouseMove(e);
        });
        
        this.canvas.addEventListener('mousemove', (e) => {
            if (this.input.mouseDown) {
                this.handleMouseMove(e);
            }
        });
        
        document.addEventListener('mouseup', () => {
            this.input.mouseDown = false;
            this.input.x = 0;
            this.input.y = 0;
        });
        
        this.canvas.addEventListener('click', (e) => {
            if (this.gameState === 'menu') {
                this.startGame();
            }
        });
        
        // Game control buttons
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetGame());
        document.getElementById('pauseBtn').addEventListener('click', () => this.togglePause());
        document.getElementById('boostBtn').addEventListener('click', () => this.activateBoost());
        document.getElementById('soundBtn').addEventListener('click', () => this.toggleSound());
        document.getElementById('musicBtn').addEventListener('click', () => this.toggleMusic());
        
        // Prevent context menu on touch devices
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    
    setupTouchControls() {
        const joystickArea = document.getElementById('joystickArea');
        const joystick = document.getElementById('joystick');
        
        let activeTouch = null;
        let joystickStart = { x: 0, y: 0 };
        
        joystickArea.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (!activeTouch && this.gameState === 'playing') {
                activeTouch = e.touches[0];
                const rect = joystickArea.getBoundingClientRect();
                joystickStart.x = rect.left + rect.width / 2;
                joystickStart.y = rect.top + rect.height / 2;
            }
        }, { passive: false });
        
        document.addEventListener('touchmove', (e) => {
            if (activeTouch) {
                e.preventDefault();
                const touch = Array.from(e.touches).find(t => t.identifier === activeTouch.identifier);
                if (touch) {
                    const deltaX = touch.clientX - joystickStart.x;
                    const deltaY = touch.clientY - joystickStart.y;
                    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
                    const maxDistance = 60;
                    
                    if (distance > maxDistance) {
                        const angle = Math.atan2(deltaY, deltaX);
                        this.input.x = Math.cos(angle);
                        this.input.y = Math.sin(angle);
                        
                        const joystickX = Math.cos(angle) * maxDistance;
                        const joystickY = Math.sin(angle) * maxDistance;
                        joystick.style.transform = `translate(calc(-50% + ${joystickX}px), calc(-50% + ${joystickY}px))`;
                    } else {
                        this.input.x = deltaX / maxDistance;
                        this.input.y = deltaY / maxDistance;
                        joystick.style.transform = `translate(calc(-50% + ${deltaX}px), calc(-50% + ${deltaY}px))`;
                    }
                }
            }
        }, { passive: false });
        
        document.addEventListener('touchend', (e) => {
            if (activeTouch) {
                const touch = Array.from(e.changedTouches).find(t => t.identifier === activeTouch.identifier);
                if (touch) {
                    activeTouch = null;
                    this.input.x = 0;
                    this.input.y = 0;
                    joystick.style.transform = 'translate(-50%, -50%)';
                }
            }
        }, { passive: false });
    }
    
    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const targetX = e.clientX - rect.left;
        const targetY = e.clientY - rect.top;
        
        const dx = targetX - this.player.x;
        const dy = targetY - this.player.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance > 10) {
            this.input.x = dx / distance;
            this.input.y = dy / distance;
        } else {
            this.input.x = 0;
            this.input.y = 0;
        }
    }
    
    activateBoost() {
        if (this.gameState === 'playing' && this.boostCooldown <= 0) {
            this.player.isBoosting = true;
            this.input.boost = true;
            this.boostCooldown = 60; // 1 second cooldown
            this.playSound('boost');
            
            // Boost particles
            for (let i = 0; i < 20; i++) {
                this.particles.push({
                    x: this.player.x - this.player.radius,
                    y: this.player.y,
                    vx: -Math.random() * 10 - 5,
                    vy: (Math.random() - 0.5) * 4,
                    radius: Math.random() * 3 + 1,
                    color: '#ffaa00',
                    life: 30
                });
            }
            
            setTimeout(() => {
                this.player.isBoosting = false;
                this.input.boost = false;
            }, 300);
        }
    }
    
    startGame() {
        if (this.gameState === 'menu' || this.gameState === 'gameOver') {
            this.gameState = 'playing';
            this.score = 0;
            this.lives = 3;
            this.level = 1;
            this.scoreElement.textContent = this.score;
            this.livesElement.textContent = this.lives;
            this.gameStatus.textContent = 'GO! Collect stars, avoid asteroids!';
            this.gameStatus.style.color = '#00ff88';
            
            this.stars = [];
            this.asteroids = [];
            this.particles = [];
            
            this.spawnInitialObjects();
        }
    }
    
    resetGame() {
        this.gameState = 'menu';
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.scoreElement.textContent = this.score;
        this.livesElement.textContent = this.lives;
        this.gameStatus.textContent = 'Press START to play!';
        this.gameStatus.style.color = '#00f3ff';
        
        this.stars = [];
        this.asteroids = [];
        this.particles = [];
    }
    
    togglePause() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
            this.gameStatus.textContent = 'PAUSED - Click or press P to resume';
            this.gameStatus.style.color = '#ffaa00';
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
            this.gameStatus.textContent = '';
        }
    }
    
    toggleSound() {
        this.audio.enabled = !this.audio.enabled;
        const btn = document.getElementById('soundBtn');
        btn.innerHTML = this.audio.enabled ? 
            '<i class="fas fa-volume-up"></i> SOUND ON' : 
            '<i class="fas fa-volume-mute"></i> SOUND OFF';
    }
    
    toggleMusic() {
        this.audio.music = !this.audio.music;
        const btn = document.getElementById('musicBtn');
        btn.innerHTML = this.audio.music ? 
            '<i class="fas fa-music"></i> MUSIC ON' : 
            '<i class="fas fa-music-slash"></i> MUSIC OFF';
    }
    
    playSound(soundName) {
        if (this.audio.enabled && this.audio.sounds[soundName]) {
            this.audio.sounds[soundName].currentTime = 0;
            this.audio.sounds[soundName].play().catch(e => console.log("Audio play failed:", e));
        }
    }
    
    spawnInitialObjects() {
        // Spawn initial stars
        for (let i = 0; i < 8; i++) {
            this.spawnStar();
        }
        
        // Spawn initial asteroids
        for (let i = 0; i < 3; i++) {
            this.spawnAsteroid();
        }
    }
    
    spawnStar() {
        this.stars.push({
            x: Math.random() * (this.canvas.width - 40) + 20,
            y: Math.random() * (this.canvas.height - 40) + 20,
            radius: 12,
            color: '#ffdd00',
            glow: 0,
            glowDirection: 1
        });
    }
    
    spawnAsteroid() {
        const side = Math.floor(Math.random() * 4);
        let x, y, vx, vy;
        
        switch(side) {
            case 0: // Top
                x = Math.random() * this.canvas.width;
                y = -20;
                vx = (Math.random() - 0.5) * 3;
                vy = Math.random() * 2 + 1;
                break;
            case 1: // Right
                x = this.canvas.width + 20;
                y = Math.random() * this.canvas.height;
                vx = -Math.random() * 2 - 1;
                vy = (Math.random() - 0.5) * 3;
                break;
            case 2: // Bottom
                x = Math.random() * this.canvas.width;
                y = this.canvas.height + 20;
                vx = (Math.random() - 0.5) * 3;
                vy = -Math.random() * 2 - 1;
                break;
            case 3: // Left
                x = -20;
                y = Math.random() * this.canvas.height;
                vx = Math.random() * 2 + 1;
                vy = (Math.random() - 0.5) * 3;
                break;
        }
        
        this.asteroids.push({
            x, y,
            vx: vx * (1 + this.level * 0.1),
            vy: vy * (1 + this.level * 0.1),
            radius: Math.random() * 15 + 10,
            color: '#ff5555',
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.05
        });
    }
    
    update(deltaTime) {
        if (this.gameState !== 'playing') return;
        
        // Update boost cooldown
        if (this.boostCooldown > 0) {
            this.boostCooldown--;
        }
        
        // Update player position
        if (this.input.x !== 0 || this.input.y !== 0) {
            let speed = this.player.speed;
            if (this.player.isBoosting) {
                speed *= this.player.boostMultiplier;
            }
            
            this.player.x += this.input.x * speed;
            this.player.y += this.input.y * speed;
            
            // Boundary check
            this.player.x = Math.max(this.player.radius, Math.min(this.canvas.width - this.player.radius, this.player.x));
            this.player.y = Math.max(this.player.radius, Math.min(this.canvas.height - this.player.radius, this.player.y));
        }
        
        // Update stars
        for (let i = this.stars.length - 1; i >= 0; i--) {
            const star = this.stars[i];
            
            // Pulsing glow effect
            star.glow += star.glowDirection * 0.1;
            if (star.glow >= 1) star.glowDirection = -1;
            if (star.glow <= 0) star.glowDirection = 1;
            
            // Check collision with player
            const dx = star.x - this.player.x;
            const dy = star.y - this.player.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < star.radius + this.player.radius) {
                // Collect star
                this.score += 10 * this.level;
                this.scoreElement.textContent = this.score;
                
                if (this.score > this.highScore) {
                    this.highScore = this.score;
                    this.highScoreElement.textContent = this.highScore;
                    localStorage.setItem('cosmicHighScore', this.highScore);
                }
                
                // Create particles
                for (let j = 0; j < 15; j++) {
                    this.particles.push({
                        x: star.x,
                        y: star.y,
                        vx: (Math.random() - 0.5) * 8,
                        vy: (Math.random() - 0.5) * 8,
                        radius: Math.random() * 4 + 2,
                        color: '#ffdd00',
                        life: 40
                    });
                }
                
                this.playSound('collect');
                this.stars.splice(i, 1);
                
                // Level up every 100 points
                if (this.score % 100 === 0) {
                    this.level++;
                    this.gameStatus.textContent = `LEVEL ${this.level}! Faster asteroids!`;
                    this.gameStatus.style.color = '#ffaa00';
                    setTimeout(() => {
                        if (this.gameState === 'playing') {
                            this.gameStatus.textContent = '';
                        }
                    }, 2000);
                }
                
                continue;
            }
        }
        
        // Update asteroids
        for (let i = this.asteroids.length - 1; i >= 0; i--) {
            const asteroid = this.asteroids[i];
            
            asteroid.x += asteroid.vx;
            asteroid.y += asteroid.vy;
            asteroid.rotation += asteroid.rotationSpeed;
            
            // Check collision with player
            const dx = asteroid.x - this.player.x;
            const dy = asteroid.y - this.player.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < asteroid.radius + this.player.radius) {
                // Collision with asteroid
                this.lives--;
                this.livesElement.textContent = this.lives;
                
                // Create explosion particles
                for (let j = 0; j < 30; j++) {
                    this.particles.push({
                        x: this.player.x,
                        y: this.player.y,
                        vx: (Math.random() - 0.5) * 10,
                        vy: (Math.random() - 0.5) * 10,
                        radius: Math.random() * 5 + 2,
                        color: '#ff5555',
                        life: 50
                    });
                }
                
                this.playSound('crash');
                this.asteroids.splice(i, 1);
                
                if (this.lives <= 0) {
                    this.gameOver();
                } else {
                    this.gameStatus.textContent = `OUCH! ${this.lives} lives remaining`;
                    this.gameStatus.style.color = '#ff5555';
                    setTimeout(() => {
                        if (this.gameState === 'playing') {
                            this.gameStatus.textContent = '';
                        }
                    }, 1500);
                }
                
                continue;
            }
            
            // Remove if out of bounds
            if (asteroid.x < -50 || asteroid.x > this.canvas.width + 50 ||
                asteroid.y < -50 || asteroid.y > this.canvas.height + 50) {
                this.asteroids.splice(i, 1);
            }
        }
        
        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.life--;
            
            // Gravity effect
            particle.vy += 0.1;
            
            if (particle.life <= 0 || 
                particle.x < -10 || particle.x > this.canvas.width + 10 ||
                particle.y < -10 || particle.y > this.canvas.height + 10) {
                this.particles.splice(i, 1);
            }
        }
        
        // Spawn new objects
        this.starSpawnTimer += deltaTime;
        this.asteroidSpawnTimer += deltaTime;
        
        if (this.starSpawnTimer > 1000) { // Every second
            if (this.stars.length < 10 + this.level) {
                this.spawnStar();
            }
            this.starSpawnTimer = 0;
        }
        
        if (this.asteroidSpawnTimer > 2000 - (this.level * 100)) { // Faster spawning as level increases
            if (this.asteroids.length < 3 + this.level) {
                this.spawnAsteroid();
            }
            this.asteroidSpawnTimer = 0;
        }
    }
    
    gameOver() {
        this.gameState = 'gameOver';
        this.gameStatus.textContent = `GAME OVER! Final Score: ${this.score}. Press START to play again!`;
        this.gameStatus.style.color = '#ff5555';
    }
    
    draw() {
        // Clear canvas
        this.ctx.fillStyle = 'rgba(0, 10, 30, 0.2)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw stars background
        this.drawBackground();
        
        // Draw particles
        this.particles.forEach(particle => {
            this.ctx.globalAlpha = particle.life / 50;
            this.ctx.fillStyle = particle.color;
            this.ctx.beginPath();
            this.ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
            this.ctx.fill();
        });
        this.ctx.globalAlpha = 1;
        
        // Draw stars
        this.stars.forEach(star => {
            // Glow effect
            this.ctx.shadowBlur = 15 + star.glow * 10;
            this.ctx.shadowColor = star.color;
            
            this.ctx.fillStyle = star.color;
            this.ctx.beginPath();
            this.ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
            this.ctx.fill();
            
            // Star points
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 2;
            for (let i = 0; i < 5; i++) {
                const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
                const x1 = star.x + Math.cos(angle) * star.radius;
                const y1 = star.y + Math.sin(angle) * star.radius;
                const x2 = star.x + Math.cos(angle) * star.radius * 1.5;
                const y2 = star.y + Math.sin(angle) * star.radius * 1.5;
                this.ctx.beginPath();
                this.ctx.moveTo(x1, y1);
                this.ctx.lineTo(x2, y2);
                this.ctx.stroke();
            }
            
            this.ctx.shadowBlur = 0;
        });
        
        // Draw asteroids
        this.asteroids.forEach(asteroid => {
            this.ctx.save();
            this.ctx.translate(asteroid.x, asteroid.y);
            this.ctx.rotate(asteroid.rotation);
            
            this.ctx.fillStyle = asteroid.color;
            this.ctx.beginPath();
            
            // Draw rocky asteroid shape
            for (let i = 0; i < 8; i++) {
                const angle = (i * Math.PI * 2) / 8;
                const radius = asteroid.radius * (0.7 + Math.random() * 0.3);
                const x = Math.cos(angle) * radius;
                const y = Math.sin(angle) * radius;
                
                if (i === 0) {
                    this.ctx.moveTo(x, y);
                } else {
                    this.ctx.lineTo(x, y);
                }
            }
            
            this.ctx.closePath();
            this.ctx.fill();
            
            // Asteroid details
            this.ctx.fillStyle = '#cc4444';
            this.ctx.beginPath();
            this.ctx.arc(-asteroid.radius * 0.3, -asteroid.radius * 0.2, asteroid.radius * 0.2, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.restore();
        });
        
        // Draw player
        this.ctx.save();
        this.ctx.translate(this.player.x, this.player.y);
        
        // Draw boost effect
        if (this.player.isBoosting) {
            this.ctx.fillStyle = '#ffaa00';
            this.ctx.beginPath();
            this.ctx.moveTo(-this.player.radius * 2, 0);
            this.ctx.lineTo(-this.player.radius * 3, -this.player.radius);
            this.ctx.lineTo(-this.player.radius * 3, this.player.radius);
            this.ctx.closePath();
            this.ctx.fill();
        }
        
        // Draw spaceship
        this.ctx.fillStyle = this.player.color;
        this.ctx.beginPath();
        
        // Spaceship shape
        this.ctx.moveTo(this.player.radius, 0);
        this.ctx.lineTo(-this.player.radius, -this.player.radius * 0.7);
        this.ctx.lineTo(-this.player.radius, this.player.radius * 0.7);
        this.ctx.closePath();
        this.ctx.fill();
        
        // Spaceship details
        this.ctx.fillStyle = '#ffffff';
        this.ctx.beginPath();
        this.ctx.arc(this.player.radius * 0.5, 0, this.player.radius * 0.3, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.restore();
        
        // Draw game state overlay
        if (this.gameState === 'menu' || this.gameState === 'paused' || this.gameState === 'gameOver') {
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 48px Orbitron';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            
            let message = '';
            if (this.gameState === 'menu') message = 'COSMIC COLLECTOR';
            else if (this.gameState === 'paused') message = 'PAUSED';
            else if (this.gameState === 'gameOver') message = 'GAME OVER';
            
            this.ctx.fillText(message, this.canvas.width / 2, this.canvas.height / 2 - 50);
            
            this.ctx.font = '24px Exo 2';
            if (this.gameState === 'menu') {
                this.ctx.fillText('Click START or press ENTER to play', this.canvas.width / 2, this.canvas.height / 2 + 20);
            } else if (this.gameState === 'paused') {
                this.ctx.fillText('Click or press P to resume', this.canvas.width / 2, this.canvas.height / 2 + 20);
            } else if (this.gameState === 'gameOver') {
                this.ctx.fillText(`Final Score: ${this.score}`, this.canvas.width / 2, this.canvas.height / 2 + 20);
                this.ctx.fillText('Press START to play again', this.canvas.width / 2, this.canvas.height / 2 + 60);
            }
        }
        
        // Draw boost cooldown indicator
        if (this.boostCooldown > 0) {
            const boostBtn = document.getElementById('boostBtn');
            const percent = (60 - this.boostCooldown) / 60;
            boostBtn.style.background = `linear-gradient(45deg, #ff5500 ${percent * 100}%, #555 ${percent * 100}%)`;
        } else {
            document.getElementById('boostBtn').style.background = 'linear-gradient(45deg, #ff5500, #ffaa00)';
        }
    }
    
    drawBackground() {
        // Draw distant stars
        for (let i = 0; i < 50; i++) {
            const x = (i * 37) % this.canvas.width;
            const y = (i * 23) % this.canvas.height;
            const size = Math.sin(Date.now() * 0.001 + i) * 0.5 + 1;
            
            this.ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + Math.sin(Date.now() * 0.002 + i) * 0.2})`;
            this.ctx.beginPath();
            this.ctx.arc(x, y, size, 0, Math.PI * 2);
            this.ctx.fill();
        }
    }
    
    gameLoop(currentTime) {
        const deltaTime = currentTime - this.lastTime || 0;
        this.lastTime = currentTime;
        
        this.update(deltaTime);
        this.draw();
        
        requestAnimationFrame((time) => this.gameLoop(time));
    }
}

// Initialize game when page loads
window.addEventListener('load', () => {
    new CosmicCollector();
    
    // Display device orientation warning
    function checkOrientation() {
        const warning = document.getElementById('mobileWarning');
        if (window.innerWidth < 768 && window.innerHeight > window.innerWidth) {
            warning.style.display = 'block';
        } else {
            warning.style.display = 'none';
        }
    }
    
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
});