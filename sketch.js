
const COUNT = 8;
const BAR_W = 7;
const BAR_H = 38;

let birds = [];
let ground;
let nextFlight = 0;

let audioContext;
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

  stroke(0);
  strokeWeight(1);
  line(0, ground, width, ground);

  // 鳥の声
  if (soundStarted && millis() > nextChirp) {
    playChirp();
    nextChirp = millis() + random(2500, 6000);
  }
}

// -------------------------
// 鳥のついばみ・警戒・静止
// -------------------------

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
    if (b.timer <= 0) startPeck(b);
  }

  else if (b.state === "alertUp") {
    b.lift = lerp(b.lift, BAR_H * 0.35, 0.09);

    if (b.lift > BAR_H * 0.32) {
      b.state = "alertHold";
      b.timer = random(900, 2200);
    }
  }

  else if (b.state === "alertHold") {
    if (b.timer <= 0) b.state = "alertDown";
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

// -------------------------
// 1〜2本の飛び立ち
// -------------------------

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

// -------------------------
// 描画
// -------------------------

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

// -------------------------
// 鳥の声
// タップして音声開始
// -------------------------

function touchStarted() {
  startSound();
  return false;
}

function mousePressed() {
  startSound();
}

function startSound() {
  if (soundStarted) {
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
    return;
  }

  const AudioClass =
    window.AudioContext || window.webkitAudioContext;

  audioContext = new AudioClass();
  audioContext.resume();

  soundStarted = true;
  nextChirp = millis() + 300;
}

function playChirp() {
  if (!audioContext) return;

  const now = audioContext.currentTime;

  function birdNote(delay, frequency, duration, volume) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();

    osc.type = "sine";

    osc.frequency.setValueAtTime(
      frequency,
      now + delay
    );

    osc.frequency.exponentialRampToValueAtTime(
      frequency * 1.35,
      now + delay + duration * 0.45
    );

    gain.gain.setValueAtTime(
      0.0001,
      now + delay
    );

    gain.gain.linearRampToValueAtTime(
      volume,
      now + delay + 0.015
    );

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + delay + duration
    );

    osc.connect(gain);
    gain.connect(audioContext.destination);

    osc.start(now + delay);
    osc.stop(now + delay + duration);
  }

  // 1〜3音の不規則なさえずり
  birdNote(0, random(2200, 2900), 0.12, 0.09);

  if (random() < 0.7) {
    birdNote(0.17, random(2600, 3400), 0.10, 0.075);
  }

  if (random() < 0.3) {
    birdNote(0.34, random(2100, 2800), 0.13, 0.07);
  }
}

// -------------------------
// 画面サイズ対応
// -------------------------

function windowResized() {
  let w = min(windowWidth, windowHeight * 9 / 16);

  resizeCanvas(w, w * 16 / 9);

  ground = height * 0.78;

  for (let i = 0; i < birds.length; i++) {
    birds[i].x = width * (i + 1) / (COUNT + 1);
  }
}
