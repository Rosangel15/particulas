// Variables globales
let scene, camera, renderer, particleSystem;
let targetPositions = [];
const PARTICLE_COUNT = 18000;
let sphereMode = "none"; 
let heartMode = false;
let explosionMode = false;
let currentTextIndex = -1;
let currentTextColor = new THREE.Color(1, 1, 1); 

let sphereTargets = new Float32Array(PARTICLE_COUNT * 3);
let heartTargets = new Float32Array(PARTICLE_COUNT * 3);

const vHandL = new THREE.Vector3(0, 0, 0);
const vHandR = new THREE.Vector3(0, 0, 0);
const messages = ["HOLA", "BIENVENIDOS", "GRACIAS", "ADIOS",];

// Inicialización cuando la página carga
window.addEventListener('load', function() {
    console.log("Página cargada, inicializando...");
    initThree();
    initHandTracking();
});

function initThree() {
    console.log("Inicializando Three.js...");
    
    // Escena
    scene = new THREE.Scene();
    
    // Cámara
    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 12;
    
    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setClearColor(0x000000, 0.1);
    document.body.appendChild(renderer.domElement);
    
    // Geometría de partículas
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const initialPos = new Float32Array(PARTICLE_COUNT * 3);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        // Posiciones iniciales aleatorias en un volumen
        positions[i*3] = initialPos[i*3] = (Math.random() - 0.5) * 20;
        positions[i*3+1] = initialPos[i*3+1] = (Math.random() - 0.5) * 15;
        positions[i*3+2] = initialPos[i*3+2] = (Math.random() - 0.5) * 10;
        
        // Colores iniciales (azul)
        colors[i*3] = 0.2;
        colors[i*3+1] = 0.5;
        colors[i*3+2] = 1.0;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('initialPos', new THREE.BufferAttribute(initialPos, 3));

    // Material con shaders
    const material = new THREE.ShaderMaterial({
        vertexShader: document.getElementById('vertexShader').textContent,
        fragmentShader: document.getElementById('fragmentShader').textContent,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    particleSystem = new THREE.Points(geometry, material);
    scene.add(particleSystem);
    
    createShapes();
    
    // Iniciar animación
    animate();
}

function createShapes() {
    const radius = 3.0;
    
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        // Esfera
        const phi = Math.acos(-1 + (2 * i) / PARTICLE_COUNT);
        const theta = Math.sqrt(PARTICLE_COUNT * Math.PI) * phi;
        sphereTargets[i*3] = radius * Math.cos(theta) * Math.sin(phi);
        sphereTargets[i*3+1] = radius * Math.sin(theta) * Math.sin(phi);
        sphereTargets[i*3+2] = radius * Math.cos(phi);

        // Corazón
        const t = Math.random() * Math.PI * 2;
        const r = 0.2; 
        heartTargets[i*3] = r * (16 * Math.pow(Math.sin(t), 3));
        heartTargets[i*3+1] = r * (13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t));
        heartTargets[i*3+2] = (Math.random() - 0.5) * 1.5;
    }
}

function initHandTracking() {
    console.log("Inicializando detección de manos...");
    
    const hands = new Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });
    
    hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
    });
    
    hands.onResults(onResults);
    
    const video = document.getElementById('input_video');
    if (video) {
        const camera = new Camera(video, {
            onFrame: async () => {
                await hands.send({ image: video });
            },
            width: 640,
            height: 480
        });
        camera.start();
        console.log("Cámara iniciada");
    }
}

function countFingers(landmarks, label) {
    let count = 0;
    const tips = [4, 8, 12, 16, 20];
    
    // Pulgar
    if (label === "Right") {
        if (landmarks[4].x < landmarks[3].x) count++;
    } else {
        if (landmarks[4].x > landmarks[3].x) count++;
    }
    
    // Otros dedos
    for (let i = 1; i < 5; i++) {
        if (landmarks[tips[i]].y < landmarks[tips[i]-2].y) count++;
    }
    
    return count;
}

function createTextTarget(text) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 1024;
    canvas.height = 256;
    
    // Color aleatorio brillante
    currentTextColor = new THREE.Color(
        0.5 + Math.random() * 0.5,
        0.5 + Math.random() * 0.5,
        0.5 + Math.random() * 0.5
    );

    ctx.fillStyle = 'white';
    ctx.font = 'bold 120px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 512, 128); 
    
    const data = ctx.getImageData(0, 0, 1024, 256).data;
    const pts = [];
    
    for (let y = 0; y < 256; y += 3) {
        for (let x = 0; x < 1024; x += 3) {
            if (data[(y * 1024 + x) * 4 + 3] > 128) {
                pts.push({ 
                    x: (x - 512) * 0.01, 
                    y: -(y - 128) * 0.01 
                });
            }
        }
    }
    
    targetPositions = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = pts[i % pts.length];
        targetPositions.push(p.x, p.y, (Math.random() - 0.5) * 0.8);
    }
}

function onResults(results) {
    const status = document.getElementById('gesture-status');
    const gifContainer = document.getElementById('gif-container');
    
    if (!status || !gifContainer) return;
    
    let fL = -1, fR = -1;
    
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        results.multiHandLandmarks.forEach((landmarks, index) => {
            const label = results.multiHandedness[index].label;
            const fingers = countFingers(landmarks, label);
            
            if (label === "Left") {
                fL = fingers;
                vHandL.set(
                    -(landmarks[9].x - 0.5) * 15,
                    -(landmarks[9].y - 0.5) * 12,
                    -landmarks[9].z * 8
                );
            } else {
                fR = fingers;
                vHandR.set(
                    -(landmarks[9].x - 0.5) * 15,
                    -(landmarks[9].y - 0.5) * 12,
                    -landmarks[9].z * 8
                );
            }
        });
        
        // DETECCIÓN DE GESTOS
        if (fL === 5 && fR === 5) {
            // 10 DEDOS - MOSTRAR GIF
            heartMode = false;
            sphereMode = "none";
            explosionMode = false;
            targetPositions = [];
            gifContainer.style.display = 'block';
            status.innerText = "🎬 MOSTRANDO GIF";
            status.style.color = "#ffaa00";
        }
        else if (fL === 0 && fR === 0) {
            // 0 DEDOS - CORAZÓN
            heartMode = true;
            sphereMode = "none";
            explosionMode = false;
            targetPositions = [];
            gifContainer.style.display = 'none';
            status.innerText = "❤️ CORAZÓN";
            status.style.color = "#ff3366";
        }
        else if (fL === 5 && fR === 0) {
            // 5 DEDOS IZQ - ESFERA IZQUIERDA
            sphereMode = "left";
            heartMode = false;
            explosionMode = false;
            targetPositions = [];
            gifContainer.style.display = 'none';
            status.innerText = "🔵 ESFERA IZQ";
            status.style.color = "#00aaff";
        }
        else if (fL === 0 && fR === 5) {
            // 5 DEDOS DER - ESFERA DERECHA
            sphereMode = "right";
            heartMode = false;
            explosionMode = false;
            targetPositions = [];
            gifContainer.style.display = 'none';
            status.innerText = "🔵 ESFERA DER";
            status.style.color = "#00aaff";
        }
        else if (fL === 5 && fR === 5) {
            // 10 DEDOS - YA MANEJADO ARRIBA
            // No hacer nada
        }
        else {
            // OTROS GESTOS - TEXTOS
            sphereMode = "none";
            heartMode = false;
            explosionMode = false;
            gifContainer.style.display = 'none';
            
            let maxF = Math.max(fL, fR);
            if (maxF >= 1 && maxF <= 5 && fL !== -1 && fR !== -1) {
                if (currentTextIndex !== maxF - 1) {
                    currentTextIndex = maxF - 1;
                    createTextTarget(messages[currentTextIndex]);
                }
                status.innerText = messages[currentTextIndex];
                status.style.color = "#ffffff";
            } else {
                targetPositions = [];
                currentTextIndex = -1;
                status.innerText = "LISTO";
                status.style.color = "#00ff00";
            }
        }
    } else {
        // No hay manos
        sphereMode = "none";
        heartMode = false;
        explosionMode = false;
        targetPositions = [];
        currentTextIndex = -1;
        gifContainer.style.display = 'none';
        status.innerText = "LISTO";
        status.style.color = "#00ff00";
    }
}

function animate() {
    requestAnimationFrame(animate);
    
    if (!particleSystem || !scene || !camera || !renderer) return;
    
    const positions = particleSystem.geometry.attributes.position.array;
    const colors = particleSystem.geometry.attributes.color.array;
    const initialPos = particleSystem.geometry.attributes.initialPos.array;
    
    const time = Date.now() * 0.001;
    const heartPulse = 1.0 + Math.pow(Math.sin(time * 5), 2) * 0.2;
    
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const i3 = i * 3;
        
        // Movimiento aleatorio suave
        const jitter = 0.1;
        const vx = (Math.random() - 0.5) * jitter;
        const vy = (Math.random() - 0.5) * jitter;
        const vz = (Math.random() - 0.5) * jitter;
        
        if (heartMode) {
            // MODO CORAZÓN
            const cx = (vHandL.x + vHandR.x) / 2;
            const cy = (vHandL.y + vHandR.y) / 2;
            
            const tx = heartTargets[i3] * heartPulse;
            const ty = heartTargets[i3+1] * heartPulse;
            const tz = heartTargets[i3+2];
            
            positions[i3] += (tx + cx - positions[i3]) * 0.1 + vx;
            positions[i3+1] += (ty + cy - positions[i3+1]) * 0.1 + vy;
            positions[i3+2] += (tz - positions[i3+2]) * 0.1 + vz;
            
            colors[i3] = 1.0;
            colors[i3+1] = 0.2 + 0.2 * Math.sin(time * 3);
            colors[i3+2] = 0.3;
        }
        else if (sphereMode !== "none") {
            // MODO ESFERA
            const hand = sphereMode === "right" ? vHandR : vHandL;
            
            positions[i3] += (sphereTargets[i3] + hand.x - positions[i3]) * 0.1 + vx;
            positions[i3+1] += (sphereTargets[i3+1] + hand.y - positions[i3+1]) * 0.1 + vy;
            positions[i3+2] += (sphereTargets[i3+2] + hand.z - positions[i3+2]) * 0.1 + vz;
            
            colors[i3] = 0.2;
            colors[i3+1] = 0.6;
            colors[i3+2] = 1.0;
        }
        else if (targetPositions.length > 0) {
            // MODO TEXTO
            positions[i3] += (targetPositions[i3] - positions[i3]) * 0.1 + vx;
            positions[i3+1] += (targetPositions[i3+1] - positions[i3+1]) * 0.1 + vy;
            positions[i3+2] += (targetPositions[i3+2] - positions[i3+2]) * 0.1 + vz;
            
            colors[i3] = currentTextColor.r;
            colors[i3+1] = currentTextColor.g;
            colors[i3+2] = currentTextColor.b;
        }
        else {
            // MODO NORMAL - VOLVER A POSICIÓN INICIAL
            positions[i3] += (initialPos[i3] - positions[i3]) * 0.02 + vx * 0.2;
            positions[i3+1] += (initialPos[i3+1] - positions[i3+1]) * 0.02 + vy * 0.2;
            positions[i3+2] += (initialPos[i3+2] - positions[i3+2]) * 0.02 + vz * 0.2;
            
            colors[i3] = 0.3;
            colors[i3+1] = 0.5;
            colors[i3+2] = 1.0;
        }
    }
    
    particleSystem.geometry.attributes.position.needsUpdate = true;
    particleSystem.geometry.attributes.color.needsUpdate = true;
    
    renderer.render(scene, camera);
}

// Manejar resize
window.addEventListener('resize', function() {
    if (camera && renderer) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }
});