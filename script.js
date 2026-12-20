/* =========================================
   DJ DAMNNRAY FESTIVAL
   Intro • Train Loading • Laser • Fireworks
   Visualizer • Firebase Comments
========================================= */

const $ = (id) => document.getElementById(id);

const music = $("music");
const startButton = $("startButton");
const buttonText = $("buttonText");
const musicStatus = $("musicStatus");
const introScreen = $("introScreen");
const enterFestivalButton = $("enterFestivalButton");

const laserCanvas = $("lasers");
const fireworksCanvas = $("fireworks");
const visualizerCanvas = $("visualizer");

const laserCtx = laserCanvas?.getContext("2d");
const fireworksCtx = fireworksCanvas?.getContext("2d");
const visualizerCtx = visualizerCanvas?.getContext("2d");

const reducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

let audioContext = null;
let analyser = null;
let frequencyData = null;
let mediaSource = null;
let animationFrame = null;
let introTimeout = null;
let introDismissed = false;
let festivalStarting = false;

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

let particles = [];
let lastFirework = 0;
let lastBeat = 0;
let beatLevel = 0;

/* =========================================
   INTRO SCREEN
   Otomatis tutup setelah 10 detik.
   Tombol ENTER bisa melewati intro lebih cepat.
========================================= */

function dismissIntro() {
  if (introDismissed) return;

  introDismissed = true;

  if (introTimeout !== null) {
    window.clearTimeout(introTimeout);
    introTimeout = null;
  }

  introScreen?.classList.add("is-leaving");

  if (introScreen) {
    introScreen.setAttribute("aria-hidden", "true");

    window.setTimeout(() => {
      introScreen.remove();
    }, 850);
  }
}

if (introScreen) {
  introTimeout = window.setTimeout(dismissIntro, 10000);
}

enterFestivalButton?.addEventListener("click", () => {
  dismissIntro();
  startFestival();
});

/* =========================================
   CANVAS SIZE
========================================= */

function resizeCanvas(canvas, context) {
  if (!canvas || !context) return;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);

  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  context.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function resizeAll() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  resizeCanvas(laserCanvas, laserCtx);
  resizeCanvas(fireworksCanvas, fireworksCtx);
  resizeCanvas(visualizerCanvas, visualizerCtx);
}

window.addEventListener("resize", resizeAll);
resizeAll();

/* =========================================
   LASER EFFECT
========================================= */

function drawLasers(time) {
  if (!laserCtx) return;

  laserCtx.clearRect(0, 0, width, height);

  const energy = analyser ? beatLevel : 0.25;
  const movement = reducedMotion ? 0 : time * 0.00035;

  for (let i = 0; i < 7; i++) {
    const startX = width * (0.08 + i * 0.14);
    const startY = height * 0.02;

    const angle =
      Math.sin(movement + i * 1.4) * 0.65 +
      (i % 2 === 0 ? 0.35 : -0.35);

    const endX = startX + Math.sin(angle) * height * 0.8;
    const endY = height * 0.85;

    const gradient = laserCtx.createLinearGradient(
      startX, startY, endX, endY
    );

    const hue = (i * 48 + time * 0.025) % 360;

    gradient.addColorStop(0, `hsla(${hue}, 100%, 70%, 0.05)`);
    gradient.addColorStop(
      0.5,
      `hsla(${hue}, 100%, 65%, ${0.18 + energy * 0.3})`
    );
    gradient.addColorStop(1, `hsla(${hue}, 100%, 60%, 0)`);

    laserCtx.beginPath();
    laserCtx.moveTo(startX, startY);
    laserCtx.lineTo(endX, endY);
    laserCtx.strokeStyle = gradient;
    laserCtx.lineWidth = 2 + energy * 3;
    laserCtx.shadowBlur = 15 + energy * 20;
    laserCtx.shadowColor = `hsl(${hue}, 100%, 60%)`;
    laserCtx.stroke();
  }

  laserCtx.shadowBlur = 0;
}

/* =========================================
   FIREWORKS
========================================= */

function createFirework(x, y) {
  const colors = [
    "#ff2bd6",
    "#00eaff",
    "#fff000",
    "#8b5cff",
    "#ff7a18",
    "#ffffff"
  ];

  const color = colors[
    Math.floor(Math.random() * colors.length)
  ];

  const count = reducedMotion ? 12 : 55;

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 4 + 1;

    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: Math.random() * 0.018 + 0.008,
      size: Math.random() * 2.5 + 1,
      color
    });
  }
}

function drawFireworks() {
  if (!fireworksCtx) return;

  fireworksCtx.clearRect(0, 0, width, height);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.035;
    p.vx *= 0.99;
    p.life -= p.decay;

    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    fireworksCtx.globalAlpha = p.life;
    fireworksCtx.fillStyle = p.color;
    fireworksCtx.shadowBlur = 12;
    fireworksCtx.shadowColor = p.color;

    fireworksCtx.beginPath();
    fireworksCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    fireworksCtx.fill();
  }

  fireworksCtx.globalAlpha = 1;
  fireworksCtx.shadowBlur = 0;
}

/* =========================================
   AUDIO ANALYSIS / BASS DETECTION
========================================= */

function readBass() {
  if (!analyser || !frequencyData) {
    beatLevel *= 0.92;
    return false;
  }

  analyser.getByteFrequencyData(frequencyData);

  let total = 0;
  let count = 0;

  for (let i = 2; i <= 15 && i < frequencyData.length; i++) {
    total += frequencyData[i];
    count++;
  }

  const normalized = (count ? total / count : 0) / 255;
  beatLevel = Math.max(0, normalized);

  const now = performance.now();
  const isBeat = normalized > 0.42 && now - lastBeat > 230;

  if (isBeat) {
    lastBeat = now;
    return true;
  }

  return false;
}

/* =========================================
   AUDIO VISUALIZER
========================================= */

function drawVisualizer() {
  if (!visualizerCtx) return;

  visualizerCtx.clearRect(0, 0, width, height);

  if (!analyser || !frequencyData) return;

  analyser.getByteFrequencyData(frequencyData);

  const bars = Math.min(64, frequencyData.length);
  const barWidth = width / bars;
  const baseY = height - 8;

  for (let i = 0; i < bars; i++) {
    const value = frequencyData[i] / 255;
    const barHeight = value * Math.min(height * 0.28, 180);
    const hue = (i / bars) * 280 + 170;

    const gradient = visualizerCtx.createLinearGradient(
      0,
      baseY - barHeight,
      0,
      baseY
    );

    gradient.addColorStop(0, `hsla(${hue}, 100%, 70%, 0.9)`);
    gradient.addColorStop(1, `hsla(${hue}, 100%, 50%, 0.05)`);

    visualizerCtx.fillStyle = gradient;
    visualizerCtx.shadowBlur = 8;
    visualizerCtx.shadowColor = `hsl(${hue}, 100%, 60%)`;

    visualizerCtx.fillRect(
      i * barWidth,
      baseY - barHeight,
      Math.max(1, barWidth - 2),
      barHeight
    );
  }

  visualizerCtx.shadowBlur = 0;
}

/* =========================================
   MAIN ANIMATION
========================================= */

function animate(time) {
  drawLasers(time);
  drawFireworks();
  drawVisualizer();

  const beatDetected = readBass();

  if (beatDetected && !reducedMotion) {
    createFirework(
      Math.random() * width,
      Math.random() * height * 0.55 + height * 0.08
    );
  }

  if (!reducedMotion && time - lastFirework > 2600) {
    lastFirework = time;

    if (Math.random() > 0.35) {
      createFirework(
        Math.random() * width,
        Math.random() * height * 0.5 + height * 0.1
      );
    }
  }

  animationFrame = requestAnimationFrame(animate);
}

function startAnimation() {
  if (animationFrame !== null) return;

  animationFrame = requestAnimationFrame(animate);
}

startAnimation();

/* =========================================
   START FESTIVAL / PLAY MUSIC
========================================= */

async function startFestival() {
  if (festivalStarting) return;

  if (!music) {
    if (musicStatus) {
      musicStatus.textContent =
        "Elemen pemutar musik tidak ditemukan.";
    }
    return;
  }

  festivalStarting = true;

  if (startButton) startButton.disabled = true;
  if (enterFestivalButton) enterFestivalButton.disabled = true;

  try {
    if (music.ended) music.currentTime = 0;

    music.volume = 1;

    await music.play();

    if (buttonText) {
      buttonText.textContent = "FESTIVAL IS LIVE!";
    }

    if (musicStatus) {
      musicStatus.textContent =
        "🔥 Musik menyala! Nikmati festivalnya!";
    }

    startButton?.classList.add("is-playing");

    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (AudioContextClass && !audioContext) {
        audioContext = new AudioContextClass();

        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;

        frequencyData = new Uint8Array(
          analyser.frequencyBinCount
        );

        mediaSource =
          audioContext.createMediaElementSource(music);

        mediaSource.connect(analyser);
        analyser.connect(audioContext.destination);
      }

      if (audioContext && audioContext.state === "suspended") {
        await audioContext.resume();
      }
    } catch (visualError) {
      console.warn("Visualizer error:", visualError);
    }

    createFirework(width * 0.5, height * 0.3);
    createFirework(width * 0.25, height * 0.4);
    createFirework(width * 0.75, height * 0.4);

  } catch (error) {
    console.error("Festival audio error:", error);

    if (buttonText) {
      buttonText.textContent = "TRY AGAIN";
    }

    if (musicStatus) {
      musicStatus.textContent =
        `Musik gagal diputar: ${error.message || error.name}`;
    }

  } finally {
    festivalStarting = false;

    if (startButton) startButton.disabled = false;
    if (enterFestivalButton) {
      enterFestivalButton.disabled = false;
    }
  }
}

startButton?.addEventListener("click", startFestival);

music?.addEventListener("ended", () => {
  if (buttonText) buttonText.textContent = "PLAY AGAIN";

  if (musicStatus) {
    musicStatus.textContent =
      "Festival selesai. Putar lagi?";
  }

  startButton?.classList.remove("is-playing");
});

music?.addEventListener("error", () => {
  if (musicStatus) {
    musicStatus.textContent =
      "File music.mp3 tidak ditemukan atau formatnya tidak bisa dibaca.";
  }
});

/* =========================================
   FIREBASE CONFIGURATION
========================================= */

const firebaseConfig = {
  apiKey: "AIzaSyCFrAFxKqXMeqroiHZIXp63WtFNdNwSfZo",
  authDomain: "dj-damnnray-festival.firebaseapp.com",
  projectId: "dj-damnnray-festival",
  storageBucket: "dj-damnnray-festival.firebasestorage.app",
  messagingSenderId: "418321128083",
  appId: "1:418321128083:web:496161f52a387d765f4b66",
  measurementId: "G-8D1Q42G1T5"
};

/* =========================================
   FIREBASE COMMENTS
========================================= */

async function setupComments() {
  const form = $("commentForm");
  const nameInput = $("commentName");
  const messageInput = $("commentMessage");
  const submitButton = $("commentSubmit");
  const status = $("commentStatus");
  const list = $("commentList");
  const count = $("commentCount");

  if (
    !form ||
    !nameInput ||
    !messageInput ||
    !submitButton ||
    !status ||
    !list ||
    !count
  ) {
    console.error("Elemen komentar tidak ditemukan di HTML.");
    return;
  }

  const setStatus = (message) => {
    status.textContent = message;
  };

  try {
    setStatus("Menghubungkan ke Firebase...");

    const [appSdk, authSdk, firestoreSdk] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js")
    ]);

    const app = appSdk.initializeApp(firebaseConfig);
    const auth = authSdk.getAuth(app);
    const db = firestoreSdk.getFirestore(app);

    await auth.authStateReady();

    let user = auth.currentUser;

    if (!user) {
      const credential =
        await authSdk.signInAnonymously(auth);

      user = credential.user;
    }

    if (!user) {
      throw new Error("Autentikasi pengunjung gagal.");
    }

    const commentsRef =
      firestoreSdk.collection(db, "comments");

    const commentsQuery = firestoreSdk.query(
      commentsRef,
      firestoreSdk.orderBy("createdAt", "desc"),
      firestoreSdk.limit(50)
    );

    setStatus(
      "Firebase terhubung! Silakan tinggalkan komentar."
    );

    const unsubscribe = firestoreSdk.onSnapshot(
      commentsQuery,

      (snapshot) => {
        list.replaceChildren();

        count.textContent = `${snapshot.size} komentar`;

        if (snapshot.empty) {
          const empty = document.createElement("p");

          empty.className = "comments-empty";
          empty.textContent =
            "Belum ada komentar. Jadilah yang pertama!";

          list.appendChild(empty);
          return;
        }

        snapshot.forEach((docSnapshot) => {
          const data = docSnapshot.data();

          const card = document.createElement("article");
          card.className = "comment-card";

          const header = document.createElement("div");
          header.className = "comment-card-header";

          const name = document.createElement("strong");
          name.className = "comment-author";
          name.textContent = data.name || "Anonymous";

          const date = document.createElement("time");
          date.className = "comment-date";

          if (data.createdAt?.toDate) {
            const dateValue = data.createdAt.toDate();

            date.dateTime = dateValue.toISOString();

            date.textContent = dateValue.toLocaleString(
              "id-ID",
              {
                dateStyle: "medium",
                timeStyle: "short"
              }
            );
          } else {
            date.textContent = "Baru saja";
          }

          const message = document.createElement("p");
          message.className = "comment-message";
          message.textContent = data.message || "";

          header.append(name, date);
          card.append(header, message);
          list.appendChild(card);
        });
      },

      (error) => {
        console.error("Firestore listener error:", error);

        setStatus(
          `Gagal membaca komentar: ${error.code || error.message}`
        );
      }
    );

    let lastSubmit = 0;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const name = nameInput.value.trim();
      const message = messageInput.value.trim();

      if (name.length < 2 || name.length > 24) {
        setStatus(
          "Nama harus terdiri dari 2–24 karakter."
        );
        return;
      }

      if (message.length < 2 || message.length > 500) {
        setStatus(
          "Komentar harus terdiri dari 2–500 karakter."
        );
        return;
      }

      if (Date.now() - lastSubmit < 5000) {
        setStatus(
          "Tunggu sebentar sebelum mengirim komentar lagi."
        );
        return;
      }

      if (!auth.currentUser) {
        setStatus(
          "Sesi pengunjung belum siap. Muat ulang halaman."
        );
        return;
      }

      submitButton.disabled = true;
      setStatus("Mengirim komentar...");

      try {
        await firestoreSdk.addDoc(commentsRef, {
          uid: auth.currentUser.uid,
          name,
          message,
          createdAt: firestoreSdk.serverTimestamp()
        });

        lastSubmit = Date.now();
        messageInput.value = "";

        setStatus("Komentar berhasil dikirim! 🎉");

      } catch (error) {
        console.error("Comment submit error:", error);

        setStatus(
          `Gagal mengirim komentar: ${error.code || error.message}`
        );

      } finally {
        submitButton.disabled = false;
      }
    });

    window.addEventListener(
      "pagehide",
      unsubscribe,
      { once: true }
    );

  } catch (error) {
    console.error("Firebase setup error:", error);

    setStatus(
      `Firebase gagal terhubung: ${
        error.code || error.message || "Periksa konfigurasi."
      }`
    );
  }
}

setupComments();

/* =========================================
   CLEANUP
========================================= */

window.addEventListener("pagehide", () => {
  if (introTimeout !== null) {
    window.clearTimeout(introTimeout);
    introTimeout = null;
  }

  if (animationFrame !== null) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }

  if (audioContext && audioContext.state !== "closed") {
    audioContext.close().catch(console.error);
  }
});
