
const COUNT = 8;
const BAR_W = 7;
const BAR_H = 76;

let birds = [];
let ground;
let nextFlight = 0;

let audioContext = null;
let soundStarted = false;
let nextChirp = 0;

function setup() {
  createCanvas(540, 960);
  pixelDensity(1);

  ground = height * 0.78;

  for (let i = 0; i < COUNT; i++) {
    birds.push({
      x: width * (i + 1) / (COUNT + 1),
      lift: 0,
      depth: 0,
      state: "rest",
      timer: random(2500, 7000),
      pecksLeft: 0,
      flight: null
    });
  }

  nextFlight = millis() + random(10000, 20000);

  // 自動再生を試みる
  startAutomaticSound();
}

function draw() {
  background(255);

  updateFlights();

  for (let b of birds) {
    if (b.flight) {
      updateFlight(b);
    } else {
      updateBird(b);
    }

    drawBird(b);
  }

  // 地面
  stroke(0);
  strokeWeight(1);
  line(0, ground, width, ground);

  // 鳥の声
  birdSoundUpdate();
}

// --------------------------------
// 鳥のついばみ・静止・警戒
// --------------------------------

function updateBird(b) {
  b.timer -= deltaTime;

  if (b.state === "rest") {
    if (b.timer <= 0) {
      if (random() < 0.75) {
        b.pecksLeft = int(random(1, 4));
        startPeck(b);
      } else {
        b.state = "alertUp";
      }
    }
  }

  else if (b.state === "peckDown") {
    b.depth = lerp(b.depth, BAR_H * 0.45, 0.25);

    if (abs(b.depth - BAR_H * 0.45) < 0.3) {
      b.depth = BAR_H * 0.45;
      b.state = "peckUp";
    }
  }

  else if (b.state === "peckUp") {
    b.depth = lerp(b.depth, 0, 0.2);

    if (b.depth < 0.3) {
      b.depth = 0;
      b.pecksLeft--;

      if (b.pecksLeft > 0) {
        b.state = "peckPause";
        b.timer = random(180, 550);
      } else {
        b.state = "rest";
        b.timer = random(3000, 8000);
      }
    }
  }

  else if (b.state === "peckPause") {
    if (b.timer <= 0) {
      startPeck(b);
    }
  }

  else if (b.state === "alertUp") {
    b.lift = lerp(b.lift, BAR_H * 0.35, 0.09);

    if (b.lift > BAR_H * 0.32) {
      b.state = "alertHold";
      b.timer = random(900, 2200);
    }
  }

  else if (b.state === "alertHold") {
    if (b.timer <= 0) {
      b.state = "alertDown";
    }
  }

  else if (b.state === "alertDown") {
    b.lift = lerp(b.lift, 0, 0.07);

    if (b.lift < 0.3) {
      b.lift = 0;
      b.state = "rest";
      b.timer = random(2500, 7000);
    }
  }
}

function startPeck(b) {
  b.state = "peckDown";
  b.depth = 0;
}

// --------------------------------
// 10〜20秒ごとの飛び立ち
// --------------------------------

function updateFlights() {
  let now = millis();
  let flying = birds.some(b => b.flight !== null);

  if (!flying && now >= nextFlight) {
    let count = random() < 0.65 ? 1 : 2;
    let available = [...Array(COUNT).keys()];

    for (let i = available.length - 1; i > 0; i--) {
      let j = int(random(i + 1));
      [available[i], available[j]] =
        [available[j], available[i]];
    }

    for (let i = 0; i < count; i++) {
      let b = birds[available[i]];

      // 下部から中間〜上部へ
      let targetTop = random(height * 0.14, height * 0.55);
      let targetLift = ground - BAR_H - targetTop;

      b.flight = {
        start: now + i * 500,
        from: 0,
        to: targetLift
      };

      b.depth = 0;
    }

    nextFlight = now + random(10000, 20000);
  }
}

function updateFlight(b) {
  let f = b.flight;
  let now = millis();

  if (now < f.start) return;

  let elapsed = now - f.start;

  const riseTime = 1900;
  const hoverTime = 1300;
  const fallTime = 2100;

  if (elapsed < riseTime) {
    b.lift = lerp(
      f.from,
      f.to,
      easeInOut(elapsed / riseTime)
    );
  }

  else if (elapsed < riseTime + hoverTime) {
    b.lift = f.to;
  }

  else if (elapsed < riseTime + hoverTime + fallTime) {
    let t = (
      elapsed - riseTime - hoverTime
    ) / fallTime;

    b.lift = lerp(f.to, 0, easeInOut(t));
  }

  else {
    b.lift = 0;
    b.flight = null;
    b.state = "rest";
    b.timer = random(3000, 7000);
  }
}

function easeInOut(t) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - pow(-2 * t + 2, 3) / 2;
}

// --------------------------------
// 黒い棒の描画
// --------------------------------

function drawBird(b) {
  noStroke();
  fill(0);

  let h = BAR_H - b.depth;

  rect(
    b.x - BAR_W / 2,
    ground - h - b.lift,
    BAR_W,
    h
  );
}

// --------------------------------
// 鳥の声・自動再生
// --------------------------------

function startAutomaticSound() {
  const AudioClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioClass) return;

  try {
    audioContext = new AudioClass();

    audioContext.resume().then(() => {
      if (audioContext.state === "running") {
        soundStarted = true;
        nextChirp = millis() + 1200;
      }
    }).catch(() => {
      soundStarted = false;
    });

  } catch (e) {
    soundStarted = false;
  }
}

// 4種類の鳴き方をランダムに選ぶ
function playBirdCall() {
  if (!audioContext || audioContext.state !== "running") return;

  const now = audioContext.currentTime;

  let pattern = int(random(4));
  let notes = [];

  if (pattern === 0) {
    // 高い短いさえずり
    notes = [
      [0, 2600, 3400, 0.12],
      [0.18, 2900, 3800, 0.10],
      [0.38, 2500, 3500, 0.14]
    ];
  }

  else if (pattern === 1) {
    // 低めのチュルル
    notes = [
      [0, 1700, 2300, 0.20],
      [0.12, 2100, 2800, 0.18],
      [0.28, 1900, 2600, 0.22]
    ];
  }

  else if (pattern === 2) {
    // 短いチッ、チッ
    notes = [
      [0, 3200, 3900, 0.07],
      [0.28, 3000, 3700, 0.07]
    ];
  }

  else {
    // ゆっくりした鳴き声
    notes = [
      [0, 2100, 3200, 0.30],
      [0.42, 1800, 2700, 0.22]
    ];
  }

  for (let n of notes) {
    playBirdNote(
      now + n[0],
      n[1] * random(0.92, 1.08),
      n[2] * random(0.92, 1.08),
      n[3]
    );
  }
}

function playBirdNote(start, f1, f2, duration) {
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.type = "sine";

  osc.frequency.setValueAtTime(f1, start);
  osc.frequency.exponentialRampToValueAtTime(
    f2,
    start + duration * 0.65
  );

  let volume = random(0.045, 0.085);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(
    volume,
    start + 0.015
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    start + duration
  );

  osc.connect(gain);
  gain.connect(audioContext.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function birdSoundUpdate() {
  if (!soundStarted || !audioContext) return;
  if (audioContext.state !== "running") return;
  if (millis() < nextChirp) return;

  // ときどき長い静寂
  if (random() < 0.18) {
    nextChirp = millis() + random(6000, 10000);
    return;
  }

  playBirdCall();
  nextChirp = millis() + random(1800, 5500);
}

// --------------------------------
// 画面サイズ
// --------------------------------

function windowResized() {
  let w = min(windowWidth, windowHeight * 9 / 16);

  resizeCanvas(w, w * 16 / 9);
  ground = height * 0.78;

  for (let i = 0; i < birds.length; i++) {
    birds[i].x = width * (i + 1) / (COUNT + 1);
  }
}
