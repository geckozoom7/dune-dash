(function () {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const scoreOutput = document.getElementById("score");
  const bestOutput = document.getElementById("best-score");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayText = document.getElementById("overlay-text");
  const startButton = document.getElementById("start-button");
  const startLabel = document.getElementById("start-label");
  const pauseButton = document.getElementById("pause-button");
  const pauseLabel = document.getElementById("pause-label");
  const jumpButton = document.getElementById("jump-button");
  const duckButton = document.getElementById("duck-button");
  const context = canvas.getContext("2d");

  if (!context) {
    overlayText.textContent = "当前浏览器无法绘制游戏画面。";
    for (const button of [startButton, pauseButton, jumpButton, duckButton]) {
      button.disabled = true;
    }
    return;
  }

  const ground = 326;
  const worldHeight = 400;
  const standWidth = 54;
  const standHeight = 63;
  const duckWidth = 67;
  const duckHeight = 37;
  const initialSpeed = 350;
  const maximumSpeed = 730;
  const gravity = 1280;
  const jumpVelocity = 550;
  const stepTime = 1 / 120;
  const bestScoreKey = "dune-dash-best-score";
  const jumpKeys = new Set(["Space", "ArrowUp", "KeyW"]);
  const duckKeys = new Set(["ArrowDown", "KeyS"]);
  const heldDuckKeys = new Set();
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

  const player = {
    x: 153,
    y: ground - standHeight,
    width: standWidth,
    height: standHeight,
    ducking: false,
    jumping: false,
  };

  let worldWidth = 1000;
  let obstacles = [];
  let status = "ready";
  let time = 0;
  let distance = 0;
  let speed = initialSpeed;
  let score = 0;
  let bestScore = readBestScore();
  let storedBestScore = bestScore;
  let distanceToObstacle = 0;
  let playerVelocity = 0;
  let playerBottom = ground;
  let jumpBuffer = 0;
  let duckPointer = null;
  let duckUntil = 0;
  let frameId = null;
  let previousFrameTime = null;
  let remainingTime = 0;

  function readBestScore() {
    try {
      const saved = Number(window.localStorage.getItem(bestScoreKey));
      return Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  }

  function formatScore(value) {
    return String(value).padStart(5, "0");
  }

  function saveBestScore() {
    if (bestScore <= storedBestScore) return;

    try {
      bestScore = Math.max(bestScore, readBestScore());
      window.localStorage.setItem(bestScoreKey, String(bestScore));
      bestOutput.textContent = formatScore(bestScore);
    } catch {
      // The record remains available for this page if storage is blocked.
    }
    storedBestScore = bestScore;
  }

  function clearControls() {
    heldDuckKeys.clear();
    if (duckPointer !== null && duckButton.hasPointerCapture(duckPointer)) {
      duckButton.releasePointerCapture(duckPointer);
    }
    duckPointer = null;
    duckUntil = 0;
    jumpBuffer = 0;
    duckButton.removeAttribute("data-held");
  }

  function setStatus(nextStatus) {
    status = nextStatus;
    canvas.dataset.status = status;
    previousFrameTime = null;
    remainingTime = 0;
    overlay.hidden = status === "playing";
    pauseButton.disabled = status === "ready" || status === "over";
    duckButton.disabled = status !== "playing";

    const pauseText = status === "paused" ? "继续" : "暂停";
    pauseButton.setAttribute("aria-label", `${pauseText}游戏`);
    if (pauseLabel) pauseLabel.textContent = pauseText;

    if (status === "playing") {
      canvas.focus({ preventScroll: true });
    } else {
      clearControls();
      saveBestScore();

      if (status === "ready") {
        overlayTitle.textContent = "沙丘快跑";
        overlayText.textContent = "跳过仙人掌，低头躲飞鸟。看看你能跑多远。";
        startLabel.textContent = "开始游戏";
      } else if (status === "paused") {
        overlayTitle.textContent = "已暂停";
        overlayText.textContent = "准备好就继续跑。";
        startLabel.textContent = "继续游戏";
      } else {
        overlayTitle.textContent = "游戏结束";
        overlayText.textContent = `这次跑了 ${score} 分。`;
        startLabel.textContent = "再跑一次";
      }

      if (status !== "ready" && !document.hidden) {
        startButton.focus({ preventScroll: true });
      }
    }

    scheduleFrame();
  }

  function createObstacle(x, first = false) {
    const roll = Math.random();
    const variant = Math.floor(Math.random() * 3);

    if (!first && distance > 2600 && roll < 0.34) {
      return { x, y: ground - (variant === 2 ? 106 : 79), width: 61, height: 35, type: "bird", variant };
    }

    if (!first && roll > 0.62) {
      const height = 29 + variant * 5;
      return { x, y: ground - height, width: 45 + variant * 8, height, type: "rock", variant };
    }

    const height = 47 + variant * 8;
    return { x, y: ground - height, width: 35 + variant * 8, height, type: "cactus", variant };
  }

  function startRun() {
    clearControls();
    time = 0;
    distance = 0;
    speed = initialSpeed;
    score = 0;
    playerVelocity = 0;
    playerBottom = ground;
    Object.assign(player, {
      y: ground - standHeight,
      width: standWidth,
      height: standHeight,
      ducking: false,
      jumping: false,
    });
    obstacles = [createObstacle(worldWidth + 22, true)];
    distanceToObstacle = 420;
    scoreOutput.textContent = formatScore(score);
    setStatus("playing");
  }

  function startOrResume() {
    if (status === "paused") setStatus("playing");
    else if (status !== "playing") startRun();
  }

  function requestJump() {
    if (status === "paused") {
      setStatus("playing");
      return;
    }
    if (status !== "playing") startRun();
    jumpBuffer = 0.12;
  }

  function togglePause() {
    if (status === "playing") setStatus("paused");
    else if (status === "paused") setStatus("playing");
  }

  function updatePlayer() {
    const wantsDuck = heldDuckKeys.size > 0 || duckPointer !== null || time < duckUntil;
    duckButton.toggleAttribute("data-held", wantsDuck);

    if (jumpBuffer > 0 && playerBottom === ground) {
      playerVelocity = -jumpVelocity;
      jumpBuffer = 0;
    }
    jumpBuffer = Math.max(0, jumpBuffer - stepTime);

    if (playerBottom < ground || playerVelocity < 0) {
      if (wantsDuck) playerVelocity = Math.max(playerVelocity, 330);
      playerVelocity += gravity * stepTime;
      playerBottom = Math.min(ground, playerBottom + playerVelocity * stepTime);
      if (playerBottom === ground) playerVelocity = 0;
    }

    player.jumping = playerBottom < ground;
    player.ducking = wantsDuck && !player.jumping;
    player.width = player.ducking ? duckWidth : standWidth;
    player.height = player.ducking ? duckHeight : standHeight;
    player.y = playerBottom - player.height;
  }

  function hitsPlayer(obstacle) {
    const obstacleInset = obstacle.type === "bird" ? 7 : 4;
    return player.x + 9 < obstacle.x + obstacle.width - obstacleInset
      && player.x + player.width - 10 > obstacle.x + obstacleInset
      && player.y + 5 < obstacle.y + obstacle.height - 4
      && player.y + player.height - 3 > obstacle.y + 5;
  }

  function updateGame() {
    time += stepTime;
    speed = Math.min(maximumSpeed, initialSpeed + time * 8);
    const travelled = speed * stepTime;
    distance += travelled;
    distanceToObstacle -= travelled;
    updatePlayer();

    for (const obstacle of obstacles) obstacle.x -= travelled;
    while (obstacles[0] && obstacles[0].x + obstacles[0].width < 0) obstacles.shift();

    if (distanceToObstacle <= 0) {
      obstacles.push(createObstacle(worldWidth + 22));
      distanceToObstacle += 115 + speed * (0.93 + Math.random() * 0.55);
    }

    const nextScore = Math.floor(distance / 18);
    if (nextScore !== score) {
      score = nextScore;
      scoreOutput.textContent = formatScore(score);
      if (score > bestScore) {
        bestScore = score;
        bestOutput.textContent = formatScore(bestScore);
      }
    }

    if (obstacles.some(hitsPlayer)) setStatus("over");
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;

    const density = Math.min(2, window.devicePixelRatio || 1);
    const pixelWidth = Math.max(1, Math.round(bounds.width * density));
    const pixelHeight = Math.max(1, Math.round(bounds.height * density));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    const newWidth = worldHeight * bounds.width / bounds.height;
    const previousPlayerX = player.x;
    worldWidth = newWidth;
    player.x = Math.min(153, newWidth * 0.153);
    for (const obstacle of obstacles) obstacle.x += player.x - previousPlayerX;
    scheduleFrame();
  }

  function draw() {
    context.setTransform(canvas.width / worldWidth, 0, 0, canvas.height / worldHeight, 0, 0);
    window.RunnerArt.draw(context, {
      width: worldWidth,
      height: worldHeight,
      ground,
      status,
      time,
      distance,
      speed,
      score,
      player,
      obstacles,
      reducedMotion: motionPreference.matches,
    });
  }

  function scheduleFrame() {
    if (frameId === null) frameId = window.requestAnimationFrame(frame);
  }

  function frame(timestamp) {
    frameId = null;
    if (status === "playing") {
      if (previousFrameTime !== null) {
        remainingTime += Math.min(0.05, (timestamp - previousFrameTime) / 1000);
      }
      previousFrameTime = timestamp;

      while (remainingTime >= stepTime && status === "playing") {
        remainingTime -= stepTime;
        updateGame();
      }

      if (status === "playing") scheduleFrame();
    }
    draw();
  }

  startButton.addEventListener("click", startOrResume);
  pauseButton.addEventListener("click", togglePause);
  jumpButton.addEventListener("click", requestJump);

  duckButton.addEventListener("pointerdown", (event) => {
    if (status !== "playing" || event.button !== 0 || duckPointer !== null) return;
    duckPointer = event.pointerId;
    duckButton.setPointerCapture(event.pointerId);
  });

  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    duckButton.addEventListener(eventName, (event) => {
      if (duckPointer === event.pointerId) duckPointer = null;
    });
  }

  duckButton.addEventListener("click", (event) => {
    if (status === "playing" && event.detail === 0) duckUntil = time + 0.5;
  });

  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const { code } = event;
    if ((code === "Space" || code === "Enter") && event.target instanceof HTMLButtonElement) return;

    if (jumpKeys.has(code)) {
      event.preventDefault();
      if (!event.repeat) requestJump();
    } else if (duckKeys.has(code) && status === "playing") {
      event.preventDefault();
      heldDuckKeys.add(code);
    } else if ((code === "Escape" || code === "KeyP") && (status === "playing" || status === "paused")) {
      event.preventDefault();
      if (!event.repeat) togglePause();
    } else if (code === "Enter" || (code === "KeyR" && status === "over")) {
      event.preventDefault();
      if (!event.repeat) startOrResume();
    }
  });

  window.addEventListener("keyup", (event) => heldDuckKeys.delete(event.code));
  window.addEventListener("blur", clearControls);
  window.addEventListener("pagehide", saveBestScore);
  window.addEventListener("resize", resizeCanvas);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && status === "playing") setStatus("paused");
  });
  motionPreference.addEventListener("change", scheduleFrame);

  if ("ResizeObserver" in window) new ResizeObserver(resizeCanvas).observe(canvas);
  bestOutput.textContent = formatScore(bestScore);
  scoreOutput.textContent = formatScore(score);
  setStatus("ready");
  resizeCanvas();
})();
