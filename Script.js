
/* ==========================================================
   DJ DAMNNRAY FESTIVAL
   Audio Reactive Lasers + Fireworks + Firebase Comments
   ========================================================== */

const $ = (id) => document.getElementById(id);

// ELEMENTS
const audio = $('music');
const startButton = $('startButton');
const buttonText = $('buttonText');
const musicStatus = $('musicStatus');

const laserCanvas = $('lasers');
const fireCanvas = $('fireworks');
const visualCanvas = $('visualizer');

const laserCtx = laserCanvas?.getContext('2d');
const fireCtx = fireCanvas?.getContext('2d');
const visualCtx = visualCanvas?.getContext('2d');

// AUDIO
let audioContext = null;
let analyser = null;
let frequencyData = null;
let audioSource = null;

let isStarting = false;
let isPlaying = false;
let animationFrame = 0;

let beatFlash = 0;
let previousBass = 0;
let lastBeatAt = 0;
let bassHistory = [];

let particles = [];

let screenWidth = window.innerWidth;
let screenHeight = window.innerHeight;
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

const reducedMotion =
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;


// CANVAS SETUP
function setupCanvas(canvas, ctx, cssHeight = null) {
  if (!canvas || !ctx) return;

  const width = window.innerWidth;
  const height = cssHeight ?? window.innerHeight;

  canvas.width = Math.max(1, Math.floor(width * pixelRatio));
  canvas.height = Math.max(1, Math.floor(height * pixelRatio));

  canvas.style.width = `${width}px`;

  if (cssHeight !== null) {
    canvas.style.height = `${cssHeight}px`;
  } else {
    canvas.style.height = '100%';
  }

  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function resizeCanvases() {
  screenWidth = window.innerWidth;
  screenHeight = window.innerHeight;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  setupCanvas(laserCanvas, laserCtx);
  setupCanvas(fireCanvas, fireCtx);

  setupCanvas(
    visualCanvas,
    visualCtx,
    window.innerWidth <= 600 ? 125 : 170
  );
}

window.addEventListener('resize', resizeCanvases, {
  passive: true
});

resizeCanvases();


// LASER EFFECT
function drawLasers(now) {
  if (!laserCtx) return;

  const ctx = laserCtx;

  ctx.clearRect(0, 0, screenWidth, screenHeight);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  const pulse = beatFlash;
  const sweepSpeed = 0.00045 + pulse * 0.00055;

  const origins = [
    screenWidth * 0.22,
    screenWidth * 0.78
  ];

  origins.forEach((originX, side) => {
    for (let i = 0; i < 8; i++) {
      const phase =
        now * sweepSpeed + i * 0.48 + side * 1.7;

      const spread = Math.sin(phase) * 0.48;

      const endX = Math.max(
        -30,
        Math.min(
          screenWidth + 30,
          originX + spread * screenWidth
        )
      );

      const endY =
        screenHeight * (0.38 + ((i % 4) * 0.13));

      const hue =
        (185 + i * 22 + side * 105 + now * 0.012) % 360;

      const alpha = 0.20 + pulse * 0.48;

      ctx.beginPath();
      ctx.moveTo(originX, screenHeight * 0.30);
      ctx.lineTo(endX, endY);

      ctx.strokeStyle =
        `hsla(${hue}, 100%, 68%, ${alpha})`;

      ctx.lineWidth = 1.2 + pulse * 2.2;

      ctx.shadowColor =
        `hsla(${hue}, 100%, 65%, .95)`;

      ctx.shadowBlur = 8 + pulse * 24;

      ctx.stroke();
    }
  });

  ctx.restore();
}


// FIREWORKS
function launchFirework(x, y) {
  const hue = 175 + Math.random() * 170;
  const count = 34 + Math.floor(Math.random() * 22);

  for (let i = 0; i < count; i++) {
    const angle =
      (Math.PI * 2 * i) / count + Math.random() * 0.12;

    const speed = 1.2 + Math.random() * 3.8;

    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 42 + Math.random() * 25,
      maxLife: 67,
      size: 1.2 + Math.random() * 1.7,
      hue: hue + Math.random() * 28
    });
  }
}

function updateFireworks() {
  if (!fireCtx) return;

  const ctx = fireCtx;

  ctx.clearRect(0, 0, screenWidth, screenHeight);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    p.x += p.vx;
    p.y += p.vy;

    p.vy += 0.035;
    p.vx *= 0.992;
    p.vy *= 0.992;

    p.life--;

    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);

    ctx.fillStyle = `hsl(${p.hue}, 100%, 70%)`;
    ctx.shadowColor = `hsl(${p.hue}, 100%, 65%)`;
    ctx.shadowBlur = 9;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}


// AUDIO VISUALIZER
function drawVisualizer() {
  if (!visualCtx || !visualCanvas) return;

  const ctx = visualCtx;
  const width = window.innerWidth;
  const height = window.innerWidth <= 600 ? 125 : 170;

  ctx.clearRect(0, 0, width, height);

  if (!analyser || !frequencyData) return;

  analyser.getByteFrequencyData(frequencyData);

  const barCount = 56;
  const gap = 3;

  const barWidth = Math.max(
    1,
    width / barCount - gap
  );

  const maxBarHeight = height * 0.82;

  const gradient = ctx.createLinearGradient(
    0,
    height,
    0,
    0
  );

  gradient.addColorStop(0, '#ff168c');
  gradient.addColorStop(0.55, '#9b5cff');
  gradient.addColorStop(1, '#77f7ff');

  ctx.fillStyle = gradient;
  ctx.shadowColor = '#b300ff';
  ctx.shadowBlur = 10;

  for (let i = 0; i < barCount; i++) {
    const bin = Math.min(
      frequencyData.length - 1,
      Math.floor(
        i * (frequencyData.length * 0.72) / barCount
      )
    );

    const level = frequencyData[bin] / 255;

    const barHeight = Math.max(
      2,
      level * maxBarHeight
    );

    const x = i * (width / barCount) + gap / 2;

    ctx.fillRect(
      x,
      height - barHeight,
      barWidth,
      barHeight
    );
  }

  ctx.shadowBlur = 0;
}


// BASS / BEAT DETECTION
function detectBeat(now) {
  if (!analyser || !frequencyData) return;

  analyser.getByteFrequencyData(frequencyData);

  const firstBassBin = 2;
  const lastBassBin = Math.min(
    15,
    frequencyData.length - 1
  );

  let bassSum = 0;
  let binCount = 0;

  for (let i = firstBassBin; i <= lastBassBin; i++) {
    bassSum += frequencyData[i];
    binCount++;
  }

  const bass = binCount ? bassSum / binCount : 0;

  const average = bassHistory.length
    ? bassHistory.reduce((sum, value) => sum + value, 0)
      / bassHistory.length
    : 0;

  const isPeak =
    bass > Math.max(42, average * 1.22) &&
    bass - previousBass > 7 &&
    now - lastBeatAt > 230;

  if (isPeak) {
    lastBeatAt = now;
    beatFlash = 1;

    const x =
      screenWidth * (0.16 + Math.random() * 0.68);

    const y =
      screenHeight * (0.12 + Math.random() * 0.36);

    launchFirework(x, y);

    if (bass > 115 && Math.random() > 0.38) {
      launchFirework(
        screenWidth * (0.2 + Math.random() * 0.6),
        screenHeight * 0.2
      );
    }
  }

  previousBass = bass;

  bassHistory.push(bass);

  if (bassHistory.length > 90) {
    bassHistory.shift();
  }
}


// MAIN ANIMATION
function animate(now) {
  drawLasers(now);

  if (isPlaying) {
    detectBeat(now);
  }

  updateFireworks();
  drawVisualizer();

  beatFlash *= 0.91;

  animationFrame =
    window.requestAnimationFrame(animate);
}

if (!reducedMotion) {
  animationFrame =
    window.requestAnimationFrame(animate);
}


// START FESTIVAL
async function startFestival() {
  if (!audio || !startButton || isStarting || isPlaying) {
    return;
  }

  isStarting = true;
  startButton.disabled = true;

  if (musicStatus) {
    musicStatus.textContent = 'Menyiapkan panggung...';
  }

  try {
    if (!audioContext) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        throw new Error(
          'Browser ini belum mendukung Web Audio API.'
        );
      }

      audioContext = new AudioContextClass();

      analyser = audioContext.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.72;

      frequencyData = new Uint8Array(
        analyser.frequencyBinCount
      );

      audioSource =
        audioContext.createMediaElementSource(audio);

      audioSource.connect(analyser);
      analyser.connect(audioContext.destination);
    }

    const resumePromise = audioContext.resume();
    const playPromise = audio.play();

    await Promise.all([
      resumePromise,
      playPromise
    ]);

    isPlaying = true;

    startButton.disabled = false;

    if (buttonText) {
      buttonText.textContent = 'FESTIVAL LIVE';
    }

    if (musicStatus) {
      musicStatus.textContent =
        'Music is live — lasers dan fireworks mengikuti hentakan bass!';
    }

  } catch (error) {
    console.error('Festival start error:', error);

    isPlaying = false;
    startButton.disabled = false;

    if (buttonText) {
      buttonText.textContent = 'TRY AGAIN';
    }

    if (musicStatus) {
      musicStatus.textContent =
        'Musik belum bisa diputar. Pastikan file music.mp3 ada di folder website.';
    }

  } finally {
    isStarting = false;
  }
}

startButton?.addEventListener('click', startFestival);

audio?.addEventListener('ended', () => {
  isPlaying = false;

  if (buttonText) {
    buttonText.textContent = 'PLAY AGAIN';
  }

  if (musicStatus) {
    musicStatus.textContent =
      'Musik selesai. Tekan tombol untuk memutar lagi.';
  }
});

audio?.addEventListener('error', () => {
  if (musicStatus) {
    musicStatus.textContent =
      'File music.mp3 tidak ditemukan atau formatnya tidak didukung.';
  }
});


// ==========================================================
// FIREBASE COMMENTS — ANONYMOUS AUTHENTICATION
// ==========================================================

async function setupComments() {
  const form = $('commentForm');
  const nameInput = $('commentName');
  const messageInput = $('commentMessage');
  const submitButton = $('commentSubmit');
  const status = $('commentStatus');
  const list = $('commentList');
  const count = $('commentCount');

  if (
    !form ||
    !nameInput ||
    !messageInput ||
    !submitButton ||
    !status ||
    !list ||
    !count
  ) {
    return;
  }

  // GANTI DENGAN CONFIG FIREBASE MILIKMU
  const firebaseConfig = {
    apiKey: 'PASTE_API_KEY_HERE',
    authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    appId: 'PASTE_APP_ID_HERE'
  };

  const configIsReady =
    firebaseConfig.apiKey !== 'PASTE_API_KEY_HERE' &&
    firebaseConfig.projectId !== 'YOUR_PROJECT_ID' &&
    firebaseConfig.appId !== 'PASTE_APP_ID_HERE';

  if (!configIsReady) {
    status.textContent =
      'Komentar belum aktif: isi firebaseConfig di script.js dan terapkan Firestore Rules.';
    return;
  }

  try {
    status.textContent =
      'Menghubungkan ke kolom komentar...';

    const [appSdk, authSdk, dbSdk] = await Promise.all([
      import(
        'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'
      ),
      import(
        'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'
      ),
      import(
        'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js'
      )
    ]);

    const app = appSdk.initializeApp(firebaseConfig);
    const auth = authSdk.getAuth(app);
    const db = dbSdk.getFirestore(app);

    // LOGIN ANONIM OTOMATIS
    const currentUser = await new Promise(
      (resolve, reject) => {
        let unsubscribe = () => {};

        unsubscribe = authSdk.onAuthStateChanged(
          auth,
          async (existingUser) => {
            unsubscribe();

            try {
              const user = existingUser ||
                (await authSdk.signInAnonymously(auth)).user;

              resolve(user);

            } catch (error) {
              reject(error);
            }
          },
          reject
        );
      }
    );

    // AMBIL KOMENTAR TERBARU
    const commentsQuery = dbSdk.query(
      dbSdk.collection(db, 'comments'),
      dbSdk.orderBy('createdAt', 'desc'),
      dbSdk.limit(50)
    );

    dbSdk.onSnapshot(
      commentsQuery,
      (snapshot) => {
        count.textContent =
          `${snapshot.size} komentar terbaru`;

        list.replaceChildren();

        if (snapshot.empty) {
          const empty = document.createElement('p');

          empty.className = 'comments-empty';

          empty.textContent =
            'Jadilah orang pertama yang meninggalkan komentar!';

          list.appendChild(empty);
          return;
        }

        const fragment =
          document.createDocumentFragment();

        snapshot.forEach((commentDoc) => {
          const data = commentDoc.data();

          const card = document.createElement('article');
          card.className = 'comment-card';

          const header = document.createElement('div');
          header.className = 'comment-card-header';

          const name = document.createElement('span');
          name.className = 'comment-card-name';

          name.textContent =
            typeof data.name === 'string'
              ? data.name
              : 'Guest';

          const time = document.createElement('time');
          time.className = 'comment-card-time';

          const date = data.createdAt?.toDate
            ? data.createdAt.toDate()
            : null;

          time.textContent = date
            ? new Intl.DateTimeFormat('id-ID', {
                dateStyle: 'medium',
                timeStyle: 'short'
              }).format(date)
            : 'Baru saja';

          header.append(name, time);

          const message = document.createElement('p');
          message.className = 'comment-card-message';

          message.textContent =
            typeof data.message === 'string'
              ? data.message
              : '';

          card.append(header, message);
          fragment.appendChild(card);
        });

        list.appendChild(fragment);
      },
      (error) => {
        console.error(
          'Firestore listener error:',
          error
        );

        status.textContent =
          'Komentar gagal dimuat. Periksa Firestore Rules dan konfigurasi Firebase.';
      }
    );

    // KIRIM KOMENTAR
    let lastCommentSentAt = 0;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      const name = nameInput.value.trim();
      const message = messageInput.value.trim();

      if (name.length < 2 || name.length > 24) {
        status.textContent =
          'Nama harus terdiri dari 2 sampai 24 karakter.';

        nameInput.focus();
        return;
      }

      if (message.length < 2 || message.length > 500) {
        status.textContent =
          'Komentar harus terdiri dari 2 sampai 500 karakter.';

        messageInput.focus();
        return;
      }

      if (Date.now() - lastCommentSentAt < 5000) {
        status.textContent =
          'Tunggu beberapa detik sebelum mengirim komentar lagi.';

        return;
      }

      submitButton.disabled = true;

      status.textContent = 'Mengirim komentar...';

      try {
        await dbSdk.addDoc(
          dbSdk.collection(db, 'comments'),
          {
            uid: currentUser.uid,
            name,
            message,
            createdAt: dbSdk.serverTimestamp()
          }
        );

        lastCommentSentAt = Date.now();
        messageInput.value = '';

        status.textContent =
          'Komentar berhasil dikirim. Terima kasih sudah berbagi vibes!';

      } catch (error) {
        console.error(
          'Comment submit error:',
          error
        );

        status.textContent =
          'Komentar gagal dikirim. Periksa koneksi, Authentication, dan Firestore Rules.';

      } finally {
        submitButton.disabled = false;
      }
    });

    status.textContent =
      'Siap! Tulis komentar tanpa perlu login.';

  } catch (error) {
    console.error('Firebase setup error:', error);

    status.textContent =
      'Kolom komentar belum tersambung. Periksa konfigurasi Firebase dan aktifkan Anonymous Authentication.';
  }
}

setupComments();


// CLEANUP
window.addEventListener('pagehide', () => {
  if (animationFrame) {
    window.cancelAnimationFrame(animationFrame);
  }
});
