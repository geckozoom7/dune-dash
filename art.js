(() => {
  "use strict";

  const pixel = 4;
  const field = document.createElement("canvas");
  const paint = field.getContext("2d");
  const color = {
    ink: "#522d40",
    plum: "#713e51",
    lightPlum: "#90566a",
    scarf: "#ffc059",
    scarfShadow: "#df7943",
  };

  function rect(fill, x, y, width, height) {
    paint.fillStyle = fill;
    paint.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  }

  function shape(fill, points) {
    paint.fillStyle = fill;
    paint.beginPath();
    points.forEach(([x, y], index) => {
      const method = index === 0 ? "moveTo" : "lineTo";
      paint[method](Math.round(x), Math.round(y));
    });
    paint.closePath();
    paint.fill();
  }

  function disk(fill, x, y, radius) {
    for (let row = -radius; row <= radius; row += 1) {
      const half = Math.floor(Math.sqrt(radius ** 2 - row ** 2));
      rect(fill, x - half, y + row, half * 2 + 1, 1);
    }
  }

  function wrap(value, period) {
    return ((value % period) + period) % period;
  }

  function rock(x, y, width, height, distant = false) {
    const shade = distant ? "#9e5850" : color.ink;
    shape(shade, [[x, y], [x + 2, y - height + 2], [x + width * .45, y - height],
      [x + width - 2, y - height + 2], [x + width, y], [x, y]]);
    if (width >= 7) rect(distant ? "#c07558" : color.lightPlum, x + 3, y - height + 2, width - 6, 1);
  }

  function ridge(width, baseline, distance, vertices, fill) {
    const tileWidth = vertices.at(-1)[0];
    for (let start = -wrap(distance, tileWidth); start < width; start += tileWidth) {
      const points = vertices.map(([x, height]) => [start + x, baseline - height]);
      points.push([start + tileWidth, baseline + 1], [start, baseline + 1]);
      shape(fill, points);
    }
  }

  const farRidge = [[0, 11], [13, 16], [25, 24], [37, 24], [47, 18], [66, 13], [86, 7],
    [100, 11], [119, 16], [132, 15], [151, 5], [177, 12], [196, 21], [207, 20], [231, 9], [255, 11]];
  const middleRidge = [[0, 8], [14, 13], [32, 14], [45, 10], [65, 7], [88, 11], [113, 8],
    [133, 3], [148, 5], [167, 14], [184, 15], [201, 21], [218, 18], [239, 10], [255, 8]];
  const nearRidge = [[0, 13], [15, 12], [32, 6], [49, 2], [75, 5], [90, 9], [107, 10],
    [130, 5], [146, 7], [169, 11], [194, 6], [216, 6], [237, 11], [255, 13]];

  function cloud(x, y, width) {
    rect("#ffe1b942", x + 3, y + 2, width - 5, 1);
    rect("#ffe7c580", x, y + 1, width - 2, 1);
    rect("#ffe7c580", x + 7, y, width - 14, 1);
  }

  function scenery(width, height, floor, distance) {
    const sky = paint.createLinearGradient(0, 0, 0, floor);
    sky.addColorStop(0, "#efad9f");
    sky.addColorStop(.55, "#f6c1a0");
    sky.addColorStop(1, "#fbd99b");
    rect(sky, 0, 0, width, height);

    const sunX = Math.floor(width * (width < 175 ? .79 : .745));
    const sunRadius = width < 175 ? 16 : 20;
    disk("#ffde9c70", sunX, 39, sunRadius + 3);
    disk("#ffe9aa", sunX, 39, sunRadius);
    rect("#f7c697", sunX - sunRadius + 2, 46, sunRadius * 2 - 4, 1);
    rect("#f7c697", sunX - sunRadius + 4, 50, sunRadius * 2 - 8, 1);
    rect("#f7c697", sunX - sunRadius + 7, 54, sunRadius * 2 - 14, 1);

    for (let tile = -wrap(distance * .017, 269); tile < width; tile += 269) {
      cloud(tile + 18, 32, 34);
      cloud(tile + 68, 18, 23);
      cloud(tile + 116, 29, 26);
      cloud(tile + 222, 19, 30);
      cloud(tile + 233, 46, 23);
      for (let point = 0; point < 15; point += 1) {
        rect("#ffebc88a", tile + (point * 53 + 31) % 269, 10 + (point * 23) % 39, 1, 1);
      }
    }

    ridge(width, floor - 4, distance * .045, farRidge, "#ca8790");
    ridge(width, floor - 1, distance * .105, middleRidge, "#dc937e");
    ridge(width, floor, distance * .21, nearRidge, "#e6a171");

    for (let tile = -wrap(distance * .32, 121); tile < width; tile += 121) {
      rock(tile + 11, floor - 3, 5, 3, true);
      rock(tile + 67, floor - 3, 6, 3, true);
      rock(tile + 105, floor - 4, 8, 3, true);
    }

    rect("#c87855", 0, floor, width, height - floor);
    rect("#844c4d", 0, floor, width, 1);
    rect("#e29a68", 0, floor + 1, width, 2);
    rect("#d68b5f", 0, floor + 3, width, 2);
    rect("#be6d51", 0, floor + 15, width, height - floor - 15);

    for (let tile = -wrap(distance, 112); tile < width; tile += 112) {
      for (let mark = 0; mark < 27; mark += 1) {
        const x = tile + (mark * 67 + 9) % 112;
        const y = floor + 5 + (mark * 19) % 13;
        rect(mark % 3 === 0 ? "#e09b6c" : "#a85e4f", x, y, 1 + mark % 4, 1);
      }
    }
  }

  function cactus(x, bottom, height, wide = false, distant = false) {
    const body = distant ? "#a05250" : color.ink;
    const highlight = distant ? "#bc6f59" : color.lightPlum;
    const top = bottom - height;
    const arm = Math.round(height * .64);
    const armWidth = wide ? 4 : 3;
    rect(body, x + 1, top, 2, 1);
    rect(body, x, top + 1, 4, height - 1);
    rect(body, x - armWidth, bottom - arm, 2, 5);
    rect(body, x - armWidth + 1, bottom - arm + 3, armWidth, 2);
    rect(body, x + 4, bottom - arm + 1, armWidth, 2);
    rect(body, x + 3 + armWidth, bottom - arm - 3, 2, 5);
    rect(highlight, x + 1, top + 2, 1, height - 4);
  }

  function obstacle(entity, scene) {
    const x = Math.round(entity.x / pixel);
    const y = Math.round(entity.y / pixel);
    const width = Math.round(entity.width / pixel);
    const height = Math.round(entity.height / pixel);
    const bottom = y + height;

    if (entity.type === "cactus") {
      const pair = width >= 14;
      const stem = x + (pair ? 4 : Math.round(width / 2) - 2);
      cactus(stem, bottom, height, width > 10);
      if (pair) cactus(x + width - 6, bottom, Math.max(7, height - 4), false);
    }
    if (entity.type === "rock") {
      rock(x, bottom, width, height);
    }
    if (entity.type === "bird") {
      paint.save();
      paint.translate(x * 2 + width, 0);
      paint.scale(-1, 1);
      shape(color.ink, [[x, y + 4], [x + 4, y + 5], [x + 5, y + 3], [x + width - 5, y + 3],
        [x + width - 4, y + 1], [x + width - 1, y + 1], [x + width - 1, y + 5],
        [x + width - 5, y + 5], [x + width - 7, y + 7], [x + 4, y + 7], [x + 2, y + 6], [x, y + 6]]);
      rect(color.scarf, x + width - 1, y + 3, 2, 1);
      rect("#ffdeb0", x + width - 3, y + 2, 1, 1);
      const raised = scene.reducedMotion || Math.floor(scene.time * 8 + entity.variant) % 2 === 0;
      shape(color.plum, raised
        ? [[x + 5, y + 5], [x + 3, y], [x + 6, y + 1], [x + 10, y + 4]]
        : [[x + 5, y + 4], [x + 10, y + 5], [x + 7, y + height], [x + 5, y + height]]);
      paint.restore();
    }
  }

  function runner(entity, scene) {
    const x = Math.round(entity.x / pixel);
    const y = Math.round(entity.y / pixel);
    const floor = Math.round(scene.ground / pixel);
    const running = scene.status === "playing" && !scene.reducedMotion;
    const step = running ? Math.floor(scene.distance / 30) % 2 : 0;

    rect("#7d47464d", x - 1, floor, entity.ducking ? 18 : 15, 1);

    if (entity.ducking) {
      shape(color.ink, [[x, y + 3], [x + 3, y + 5], [x + 6, y + 4], [x + 10, y + 4],
        [x + 11, y + 1], [x + 16, y + 1], [x + 17, y + 2], [x + 17, y + 5],
        [x + 13, y + 5], [x + 12, y + 7], [x + 5, y + 7], [x + 2, y + 6], [x, y + 5]]);
      rect(color.scarf, x + 8, y + 4, 4, 1);
      rect(color.plum, x + 6, y + 6, 5, 1);
      rect(color.ink, x + 6 + step * 2, y + 7, 3, 2);
      rect(color.ink, x + 11 - step, y + 7, 3, 2);
      rect("#ffebc5", x + 14, y + 2, 1, 1);
      return;
    }

    shape(color.ink, [[x, y + 6], [x + 2, y + 8], [x + 4, y + 8], [x + 5, y + 7],
      [x + 7, y + 6], [x + 7, y + 2], [x + 9, y], [x + 13, y], [x + 14, y + 1],
      [x + 14, y + 5], [x + 11, y + 5], [x + 11, y + 7], [x + 12, y + 7],
      [x + 12, y + 9], [x + 10, y + 9], [x + 10, y + 11], [x + 8, y + 13],
      [x + 5, y + 13], [x + 3, y + 11], [x + 1, y + 10], [x, y + 9]]);
    rect(color.plum, x + 8, y + 1, 4, 1);
    rect(color.plum, x + 5, y + 9, 2, 2);
    rect(color.plum, x + 7, y + 10, 2, 2);
    rect("#ffebc5", x + 10, y + 2, 1, 1);
    rect("#a96266", x + 12, y + 4, 2, 1);
    rect(color.scarf, x + 6, y + 6, 5, 1);
    rect(color.scarfShadow, x + 5, y + 6, 2, 2);
    rect(color.scarf, x + 3, y + 6 + step, 2, 1);

    if (entity.jumping) {
      rect(color.ink, x + 5, y + 12, 2, 2);
      rect(color.ink, x + 8, y + 11, 2, 3);
      rect(color.plum, x + 9, y + 13, 2, 1);
      return;
    }

    const front = step === 0 ? 16 : 14;
    const back = step === 0 ? 14 : 16;
    rect(color.plum, x + 5, y + 12, 2, back - 12);
    rect(color.plum, x + 5 - step, y + back - 1, 3, 1);
    rect(color.ink, x + 8, y + 12, 2, front - 12);
    rect(color.ink, x + 8 + step, y + front - 1, 3, 1);
  }

  window.RunnerArt = {
    draw(context, scene) {
      const width = Math.ceil(scene.width / pixel);
      const height = Math.ceil(scene.height / pixel);
      const floor = Math.round(scene.ground / pixel);
      const distance = scene.distance / pixel;
      if (field.width !== width) field.width = width;
      if (field.height !== height) field.height = height;

      scenery(width, height, floor, distance);
      if (scene.status === "ready") {
        cactus(width - 27, floor, 15, true, true);
        cactus(width - 17, floor, 8, false, true);
        rock(width - 33, floor, 5, 3, true);
      }
      scene.obstacles.forEach((entity) => obstacle(entity, scene));
      runner(scene.player, scene);
      context.imageSmoothingEnabled = false;
      context.drawImage(field, 0, 0, width * pixel, height * pixel);
    },
  };
})();
