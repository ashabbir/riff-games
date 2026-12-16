const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
let c = ctx,
  W,
  H,
  ground,
  mouse = { x: -1, y: -1 },
  keys = {},
  last = 0;
const white = "#fff4e6",
  orange = "#ff6839",
  blue = "#66eaff",
  green = "#a3fe7b",
  dark = "#111420",
  purple = "#e581ff";
function rect(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function oval(x, y, w, h, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 7);
  c.fill();
}
function poly(color, ...pts) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
}
function line(x, y, X, Y, color, w = 1) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.stroke();
}
function txt(s, x, y, size = 14, color = white, align = "left") {
  c.fillStyle = color;
  c.font = "bold " + size + "px monospace";
  c.textAlign = align;
  c.fillText(s, x, y);
}
function grad(y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function glow(x, y, r, color) {
  let g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  oval(x, y, r, r, g);
}
function rocket(x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  for (const a of [-1, 1]) {
    c.save();
    c.scale(a, 1);
    poly("#34303a", 8, -60, 23, -25, 27, 0, 12, -7);
    poly("#b1a7a0", 11, -55, 21, -24, 24, -5, 15, -10);
    poly("#635861", 9, -106, 21, -89, 20, -81, 10, -86);
    line(18, -19, 18, 1, "#211f27", 3);
    c.restore();
  }
  const g = c.createLinearGradient(-13, 0, 13, 0);
  ["#ffb278", "#653f38", "#716467", "#eee0ce", "#fff6d8", "#9b8176"].forEach(
    (v, i) => g.addColorStop(i / 5, v),
  );
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-13, -10);
  c.lineTo(-13, -96);
  c.quadraticCurveTo(-12, -116, 0, -130);
  c.quadraticCurveTo(13, -115, 13, -96);
  c.lineTo(13, -10);
  c.fill();
  for (let i = 12; i < 100; i += 4) rect(-13, -i, 26, 0.55, "#34283255");
  rect(-13, -31, 26, 6, "#ea4625");
  rect(-13, -13, 26, 5, dark);
  for (let i = -2; i <= 2; i++) rect(i * 4 - 2, -101, 3, 5, dark);
  for (let i = 0; i < 3; i++) rect(-10 + i * 8, -9, 5, 5, "#332e32");
  c.save();
  c.rotate(-Math.PI / 2);
  txt("R I F F", 44, 5, 8, dark);
  c.restore();
  c.restore();
}
function cover() {
  const r = seeded(205),
    x = W * 0.74,
    y = H * 0.705;
  rect(
    0,
    0,
    W,
    H,
    grad(0, H * 0.71, "#0a0e20", "#472035", "#ed5833", "#ffbb70"),
  );
  for (let i = 0; i < 850; i++)
    oval(r() * W, r() * H * 0.49, r() * 0.95, r() * 0.95, "#fff8e6aa");
  glow(x + H * 0.07, H * 0.4, H * 0.56, "#ff7438");
  oval(
    x + H * 0.07,
    H * 0.4,
    H * 0.19,
    H * 0.19,
    grad(H * 0.21, H * 0.38, "#fff6cf", "#ffbd65", "#ff723a"),
  );
  for (let i = 0; i < 110; i++) {
    let a = r() * W,
      b = (0.35 + r() * 0.25) * H;
    poly("#ffc7901a", a, b, a + W * r() * 0.35, b - 7, a + 30, b + 2);
  }
  for (let j = 0; j < 6; j++) {
    let col = [
      "#e97745",
      "#c35032",
      "#9b3126",
      "#75232a",
      "#481925",
      "#211521",
    ][j];
    let prev = 0;
    for (let a = -8; a < W; a += 5) {
      let b =
        H *
        (0.52 +
          j * 0.048 +
          0.06 * Math.sin(a * 0.014 + j * 2) +
          0.021 * Math.sin(a * 0.048 + j) +
          0.008 * r());
      if (j === 5)
        b =
          Math.max(y + (a - x) * 0.055, H * 0.8 - (a / W) * H * 0.14) + r() * 4;
      poly(col, a - 5, prev, a, b, a, H, a - 5, H);
      if (j < 5 && b > prev)
        poly("#ff974325", a - 5, prev, a, b, a - 32, b + 55);
      prev = b;
    }
  }
  const s = H / 400;
  for (let i = 0; i < 420; i++) {
    let a = r() * W,
      b = H * (0.71 + r() * 0.29),
      z = r() ** 4 * H * 0.034;
    poly(
      "#110f19",
      a - z,
      b,
      a - z * 0.6,
      b - z * 0.44,
      a + z * 0.3,
      b - z * 0.6,
      a + z,
      b,
    );
    line(a - z * 0.6, b - z * 0.44, a + z * 0.3, b - z * 0.6, "#994134");
  }
  for (let i = 0; i < 3; i++) {
    let a = x + (35 + i * 22) * s,
      b = y + 5 * s;
    oval(
      a,
      b,
      16 * s,
      12 * s,
      grad(b - 12 * s, 12 * s, "#ffdb91", "#b94f39", "#341f2b"),
    );
    rect(a - 16 * s, b - 4 * s, 32 * s, 6 * s, dark);
    rect(a - 10 * s, b - 3 * s, 12 * s, s, "#ffc469");
  }
  rocket(x, y, s);
  for (let i = 0; i < 60; i++)
    glow(x + (r() - 0.5) * W * 0.55, y + r() * 12, 12 + r() * 65, "#fc683814");
  for (let i = 0; i < 2; i++) {
    const a = x - (45 + i * 13) * s,
      b = y + 15 * s;
    oval(a, b - 14 * s, 3 * s, 3 * s, white);
    rect(a - 3 * s, b - 15 * s, 5 * s, 3 * s, dark);
    rect(a - 3 * s, b - 11 * s, 6 * s, 7 * s, "#f3af79");
    for (let j of [-1, 1])
      line(a + j * s, b - 5 * s, a + j * 2 * s, b, white, s * 2);
  }
}
let X = 42,
  Y = 21;
function terrain(seed) {world.reset(seed)}
function screen(u) {
  return {
    x: W / 2 + (u.x - u.y - cam.x + cam.y) * X,
    y: (H - 110) / 2 + (u.x + u.y - cam.x - cam.y) * Y,
  };
}
function tile(p) {
  const a = (p.x - W / 2) / X,
    b = (p.y - (H - 110) / 2) / Y;
  return {
    x: Math.round(cam.x + (a + b) / 2),
    y: Math.round(cam.y + (b - a) / 2),
  };
}
function sprite(u, x, y) {
  const k = u.k,
    a = u.enemy ? purple : blue;
  oval(x + 4, y + 3, u.speed ? 12 : 22, u.speed ? 5 : 10, "#300e2399");
  c.save();
  c.translate(x, y);
  if (y < H - 156) c.scale(1.22, 1.22);
  if (k === "HQ") {
    oval(0, 0, 40, 19, dark);
    oval(0, -3, 37, 17, "#a09893");
    oval(0, -4, 32, 14, "#403947");
    const lift = Math.max(0, 2 - time);
    if (lift) {
      glow(0, -lift * 90, 46, "#ffe696");
      poly(orange, -6, -lift * 90, 0, 0, 6, -lift * 90);
    }
    rocket(0, -lift * 90, 0.68);
  } else if (u.resource) {
    glow(0, -6, 32, k === "Gas" ? "#56ff8988" : "#48dfff99");
    if (k === "Gas") {
      oval(0, 0, 18, 8, dark);
      oval(0, -2, 14, 5, green);
      for (let j = 0; j < 6; j++)
        oval(
          Math.sin(j * 3) * 10,
          -(j * 8 + time * 12) % 36,
          5,
          6,
          "#97ff9380",
        );
    } else
      for (let j = -1; j <= 1; j++) {
        let b = j * 10,
          h = j ? 19 : 32;
        poly(
          "#1676ad",
          b - 6,
          0,
          b - 7,
          -h * 0.6,
          b * 1.4,
          -h,
          b + 6,
          -h * 0.65,
          b + 6,
          0,
        );
        poly(
          blue,
          b - 6,
          0,
          b - 7,
          -h * 0.6,
          b * 1.4,
          -h,
          b + 1,
          -h * 0.5,
          b,
          0,
        );
      }
  } else if (u.enemy) {
    let z = k === "Core" ? 3 : k === "Nest" ? 2 : k === "Tank" ? 1.5 : 1;
    c.scale(z, z);
    for (let j = -1; j <= 1; j++)
      for (let side of [-1, 1]) {
        const b = side * (11 + Math.sin(time * 7 + j) * 2);
        poly(
          "#552063",
          0,
          -4,
          b,
          -12 + j * 5,
          b * 1.3,
          4 + j * 4,
          b,
          -6 + j * 5,
        );
        line(0, -4, b, -12 + j * 5, purple, 1);
      }
    oval(0, -7, 9, 8, grad(-15, 16, purple, "#6c2081", "#280f40"));
    oval(0, -6, 4, 3, k === "Spit" ? orange : green);
    glow(0, -6, 12, "#8aff7655");
  } else {
    const z = u.speed ? (k === "Mech" ? 14 : k === "Rover" ? 13 : 8) : 21;
    for (const side of [-1, 1]) rect(side * z - 3, -z * 0.55, 6, z * 0.7, dark);
    rect(-z, -z, z * 2, z, "#303446");
    poly("#8394aa", -z, -z, 0, -1.5 * z, z, -z, 0, -0.55 * z);
    poly("#e3e5e7", -z, -z, 0, -1.5 * z, z, -z, 0, -0.8 * z);
    rect(-z * 0.7, -z * 0.56, z * 1.4, 2, blue);
    if (k === "Solar") {
      rect(-21, -23, 42, 18, "#213360");
      for (let j = 0; j < 6; j++) rect(-20 + j * 7, -22, 5, 16, "#547dd0");
    } else if (k !== "Bot") {
      oval(0, -z * 1.23, z * 0.6, z * 0.5, k === "Forge" ? orange : white);
      rect(-z * 0.4, -z * 1.4, z * 0.85, z * 0.35, dark);
      if (u.damage) line(1, -z, 1.3 * z, -z * 1.6, "#38384b", 4);
    }
  }
  c.restore();
}
function bar(x, y, w, f, color) {
  rect(x, y, w, 5, "#070811");
  rect(x, y, w * f, 5, color);
}
function draw() {
  ctx.clearRect(0,0,W,H);
  world.render();
  const shade = c.createRadialGradient(
    W / 2,
    H * 0.43,
    H * 0.21,
    W / 2,
    H * 0.43,
    W * 0.61,
  );
  shade.addColorStop(0, "#10081100");
  shade.addColorStop(1, "#040419d9");
  rect(0, 0, W, H, shade);
  for (let u of [...units].sort((a, b) => a.x + a.y - b.x - b.y)) {
    if (!visible.has(idx(u))) continue;
    const { x, y } = screen(u),
      selected = selection.includes(u);
    if (u.k === "Bot" && u.cargo)
      oval(x, y - 14, 4, 4, u.cargo === "Gas" ? green : blue);
    if (u.k === "Bot" && u.target?.max && dist(u, u.target) < 1.3) {
      const end = screen(u.target);
      line(x, y - 7, end.x, end.y - 4, "#ffc66c", 1.4);
      glow(end.x, end.y - 4, 9, "#fffba6");
    }
    if (selected || u.hp < u.max)
      bar(x - 18, y + 13, 36, u.hp / u.max, u.enemy ? purple : green);
    if (u.progress < 1) bar(x - 18, y + 19, 36, u.progress, orange);
  }
  for (const s of shots) {
    const a = screen(s),
      b = screen(s.t),
      f = s.age / s.duration;
    glow(
      a.x + (b.x - a.x) * f,
      a.y + (b.y - a.y) * f - 8,
      s.pulse ? 20 : 10,
      s.pulse ? "#ff9933" : s.enemy ? "#ccff44" : "#fffacc",
    );
  }
  for(const building of selection.filter(producer)){
    const rally=ghost==="Rally"?tile(mouse):building.rally;
    if(!rally)continue;
    const a=screen(building), b=screen(rally);
    c.setLineDash([5,5]);line(a.x,a.y,b.x,b.y,blue,2);c.setLineDash([]);
    line(b.x,b.y,b.x,b.y-34,white,2);
    poly(blue,b.x,b.y-34,b.x+22,b.y-27,b.x,b.y-20);
  }
  if(selection[0]?.k==="Bot"){
    selection[0].buildQueue.forEach((site,i)=>{
      const a=screen(site);
      oval(a.x,a.y-40,11,11,dark);
      txt(String(i+1),a.x,a.y-36,12,orange,"center");
    });
  }
  const zone = ghost==="Guard" ? tile(mouse) : selection.find(u=>u.guard)?.guard;
  if(zone){
    const a=screen(zone);
    c.beginPath();
    c.ellipse(a.x,a.y,guardRadius*X*Math.SQRT2,guardRadius*Y*Math.SQRT2,0,0,Math.PI*2);
    c.fillStyle="#50eeb411";c.fill();
    c.strokeStyle="#72ffbfaa";c.stroke();
    txt("GUARD",a.x,a.y,12,green,"center");
  }
  if(ghost==="Attack"){
    const {x,y}=mouse;
    c.beginPath();c.arc(x,y,17,0,Math.PI*2);c.strokeStyle=orange;c.stroke();
    line(x-24,y,x+24,y,orange);line(x,y-24,x,y+24,orange);
  }else if (ghost && ghost!=="Guard" && ghost!=="Rally") {
    let p = tile(mouse),
      { x, y } = screen(p);
    if (defenses.includes(ghost)) {
      const radius = (specs[ghost][3]+.25)*Math.SQRT2;
      c.beginPath();
      c.ellipse(x,y,radius*X,radius*Y,0,0,Math.PI*2);
      c.fillStyle="#88ffff10";
      c.fill();
      c.strokeStyle=valid(p)?blue:orange;
      c.stroke();
    }
    c.globalAlpha = 0.6;
    sprite({ k: ghost, damage: specs[ghost][4] }, x, y);
    c.globalAlpha = 1;
    poly(
      valid(p) ? "#00ff7988" : "#ff002288",
      x - X,
      y,
      x,
      y - Y,
      x + X,
      y,
      x,
      y + Y,
    );
  }
  if (drag) {
    rect(drag.x, drag.y, mouse.x - drag.x, mouse.y - drag.y, "#50ff9222");
    c.strokeStyle = green;
    c.strokeRect(drag.x, drag.y, mouse.x - drag.x, mouse.y - drag.y);
  }
  hud();
}
function clockStr(t) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}
const hot = "QERFTYZXV";
function hud() {
  const y = H - 156;
  rect(0, 0, W, 45, dark);
  txt("Ⅱ  riff: " + title.name, 15, 29, 17);
  if(coop?.active)txt((coop.duel?"1v1 ":"CO-OP ")+coop.code+" · "+coop.members.length+" players",174,28,13,blue);
  if(rival)txt(rival.status||"Vs "+rival.name,174,28,13,orange);
  const counters = [
    ["ORE " + ore, blue],
    ["GAS " + gas, green],
    ["SUPPLY " + supply() + "/" + cap(), white],
    [(level.duel||level.scenario?"TIME ":"EXIT ") + clockStr(level.minutes * 60 - time), orange],
  ];
  counters.forEach(([v, color], i) => txt(v, W - (4 - i) * 125, 28, 15, color));
  txt(
    level.duel?level.name+" · 1v1":nextWave>=level.minutes*60||nextWave<time?"Final stand":"Wave " + (wave + 1) + " in " + clockStr(nextWave - time),
    W - 20,
    68,
    14,
    white,
    "right",
  );
  if(level.scenario){
    rect(10,51,309,27,"#101420dc")
    txt(objective(level),19,69,13,green)
  }
  if (time < until) {
    rect(W / 2 - 228, 54, 456, 30, "#131321dd");
    txt(notice, W / 2, 74, 14, white, "center");
  }
  rect(0, y, W, 156, dark);
  rect(0, y, W, 2, "#564853");
  const scale = 132 / N;
  rect(12, y + 12, 132, 132, "#080912");
  for (const i of fog) {
    const p = point(i);
    rect(
      12 + p.x * scale,
      y + 12 + p.y * scale,
      scale,
      scale,
      visible.has(i) ? "#b05234" : "#52292a",
    );
  }
  if(level.duel)for(const p of landingZones)rect(12+p.x*scale,y+12+p.y*scale,3,3,"#f5c36f")
  for (const u of units)
    if (visible.has(idx(u)))
      rect(
        12 + u.x * scale,
        y + 12 + u.y * scale,
        4,
        4,
        u.enemy ? purple : u.resource ? green : blue,
      );
  c.strokeStyle = white;
  c.strokeRect(6 + cam.x * scale, y + 6 + cam.y * scale, 15, 15);
  if (ping?.until > time) {
    c.strokeStyle = orange;
    c.beginPath();
    c.arc(
      12 + ping.x * scale,
      y + 12 + ping.y * scale,
      6 + (time % 1) * 9,
      0,
      7,
    );
    c.stroke();
  }
  const u = selection[0];
  if (u) {
    c.clearRect(166,y+23,98,106);
    c.strokeStyle="#67d6ed88";
    c.strokeRect(166,y+23,98,106);
    txt(
      u.name + (selection.length > 1 ? " × " + selection.length : ""),
      280,
      y + 38,
      17,
    );
    if(u.k==="Bot" && u.buildQueue.length)txt("Queue "+u.buildQueue.length+" · "+u.buildQueue.slice(0,3).map(v=>v.k).join(" › "),280,y+125,11,orange);
    if(soldier(u))txt("R"+u.rank+" · "+u.kills+" kills · "+(u.counter?"Counter":u.guard?"Guard":u.pursuit?"Attack":"Ready"),280,y+126,12,orange);
    txt(Math.ceil(u.hp) + " / " + u.max + " HP", 280, y + 62, 13, green);
    bar(280, y + 70, 146, u.hp / u.max, green);
    if (u === hq) {
      bar(280, y + 80, 146, shield / 180, blue);
      txt("Shield " + Math.ceil(shield), 280, y + 104, 13, blue);
    } else
      txt(
        u.k === "Bot"
          ? u.escape ? "Retreating" : u.buildQueue.length ? "Building" : u.cargo
            ? "Hauling " + u.cargo
            : u.mine
              ? "Mining"
              : "Builder"
          : "ATK " + u.damage * (tech ? 1.5 : 1) + "   RNG " + u.range,
        280,
        y + 101,
        13,
        blue,
      );
  } else txt("Drag to select units", 172, y + 74);
  if (W > 1100) {
    txt("MISSION  /  " + level.name.toUpperCase(), 478, y + 42, 14, orange);
    txt(level.duel?"Destroy rival HQ · Gold dots mark base sites":objective(level), 478, y + 69, 13);
    txt(
      (level.duel?"Rival losses  ":"Swarm defeated  ") + kills + (tech ? "    +50% ATK" : ""),
      478,
      y + 95,
      13,
      green,
    );
  }
  txt("Esc · Menu / Controls", W - 390, y + 137, 12, "#aaa", "right");
  for (let i = 0; i < 9; i++) {
    const k = commands()[i],
      x = W - 372 + (i % 3) * 122,
      b = y + 8 + Math.floor(i / 3) * 48;
    rect(
      x,
      b,
      117,
      43,
      k === ghost && k ? "#a84229" : k ? "#344151" : "#1a202c",
    );
    if(k==="Rally"){
      txt(hot[i]+"  Rally",x+6,b+17,13);
      txt("Set destination",x+6,b+34,11,blue);
      continue;
    }
    if(k==="Attack"||k==="Guard"){
      txt(hot[i]+"  "+k,x+6,b+17,13,white);
      txt(k==="Attack"?"Pursue group":"Hold area",x+6,b+34,11,green);
      continue;
    }
    if (i===8) {
      txt("DEFENSES",x+9,b+17,13,orange);
      txt(freeDefenses ? freeDefenses+" FREE LEFT" : "AUTO FIRE",x+9,b+34,12,green);
    }
    if (
      k &&
      mouse.x > x &&
      mouse.x < x + 117 &&
      mouse.y > b &&
      mouse.y < b + 43
    ) {
      rect(W - 374, y - 35, 374, 35, dark);
      txt(
        specs[k][0] +
          "  /  " +
          {
            Solar: "+8 supply",
            Camp: "Infantry and drones",
            Tower: "Rapid single target",
            Cannon: "Area damage",
            Forge: "Heavy units and tech",
            Tech: "+50% damage",
            Bot: "Mine, build and repair",
            Rover: "Plasma splash",
            Mech: "Heavy armor",
            Drone: "Area damage",
            Marine: "Ranged infantry",
          }[k],
        W - 360,
        y - 13,
        13,
        white,
      );
    }
    if (k) {
      txt(hot[i] + "  " + (k==="Tower"?"Laser":k), x + 6, b + 17, 13);
      txt(
        defenses.includes(k) && freeDefenses ? "FREE" : specs[k][5] + " ore " + specs[k][6] + " gas",
        x + 6,
        b + 34,
        11,
        blue,
      );
    }
  }
}
function hit(p) {
  // A tall building can hide the feet of a unit on the tile behind it.
  let nearest=null, distance=Math.max(12,X*.33);
  for(const unit of units){
    if(!unit.speed || !visible.has(idx(unit)))continue;
    const center=screen(unit);
    center.y-=X*(unit.k==="Drone"?1:.3);
    const delta=dist(center,p);
    if(delta<distance){distance=delta;nearest=unit}
  }
  if(nearest)return nearest;
  const picked=world.pick(p.x,p.y);
  if(picked)return picked;
  return units
    .filter((u) => visible.has(idx(u)))
    .map((u) => {
      const a = screen(u);
      a.y -= u === hq ? 31 : 8;
      return [u, dist(p, a) / (u === hq ? 38 : u.speed ? 15 : 23)];
    })
    .sort((a, b) => a[1] - b[1])
    .find((a) => a[1] <= 1)?.[0];
}
function clamp(n) {
  return Math.max(0, Math.min(N - 1, n));
}
canvas.onwheel=e=>{
 if(!running||paused)return;
 X=Math.max(22,Math.min(118,X*Math.exp(-e.deltaY*.0015)));Y=X/2;
};
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onmousemove = (e) => (mouse = { x: e.clientX, y: e.clientY });
canvas.onmouseleave = () => {
  mouse = { x: -1, y: -1 };
  drag = null;
};
canvas.onmousedown = (e) => {
  if (!running || paused) return;
  canvas.onmousemove(e);
  let { x, y } = mouse;
  if (y < 45) {
    if (x < 150) pause();
    return;
  }
  if (y >= H - 156) {
    if (x >= 12 && x < 144)
      cam = { x: clamp((x - 12)*N/132), y: clamp((y - H + 144)*N/132) };
    if (x >= W - 372)
      issue(
        commands()[
          Math.floor((x - W + 372) / 122) + 3 * Math.floor((y - H + 148) / 48)
        ],
      );
    return;
  }
  const p = tile(mouse);
  if (e.button === 2) {
    if (ghost) {
      ghost = null;
      return;
    }
    const t = hit(mouse);
    if (!inside(p.x, p.y)) return;
    if (coop?.active) sendOrder("Move",p,t);
    else moveSelection(p,t);
  } else if (ghost==="Attack") coop?.active ? sendOrder("Attack",null,hit(mouse)) : squadOrder(ghost,hit(mouse));
  else if (ghost) issue(ghost, p);
  else drag = mouse;
};
let lastPick=null;
canvas.onmouseup = (e) => {
  if (!drag || !running || paused) return;
  canvas.onmousemove(e);
  if (dist(mouse, drag) < 6) {
    const u = hit(mouse);
    selection = u && !u.enemy && !u.resource ? [u] : [];
    const repeated = lastPick?.unit===u && e.timeStamp-lastPick.at<450;
    lastPick={unit:u,at:e.timeStamp};
    if ((e.detail===2 || repeated) && selection.length){
      selection=units.filter(v=>v.k===u.k && !v.enemy && v.hp>0);
      say(selection.length+" selected · "+u.name,1.5);
    }
  } else
    selection = units.filter((u) => {
      const { x, y } = screen(u);
      return (
        !u.enemy &&
        u.speed &&
        (x - drag.x) * (x - mouse.x) <= 0 &&
        (y - drag.y) * (y - mouse.y) <= 0
      );
    });
  drag = null;
};
onkeydown = (e) => {
  if (!running || paused) return;
  const k = e.key.toUpperCase();
  keys[k] = true;
  if (k === "ESCAPE") {
    e.preventDefault();
    if (e.repeat) return;
    if (ghost) ghost = null;
    else pause();
  }
  if (k === " ") cam = { x: hq.x, y: hq.y };
  if (/^\d$/.test(k)) {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) groups[k] = selection.slice();
    else selection = (groups[k] || []).filter((u) => u.hp > 0);
    ghost = null;
  }
  if (k==="R" && selection[0]?.k==="Bot" && !e.repeat) issue("Tower");
  if (hot.includes(k) && !e.repeat) issue(commands()[hot.indexOf(k)]);
};
onkeyup = (e) => (keys[e.key.toUpperCase()] = false);
onblur = () => {
  keys = {};
  drag = null;
};
onresize = () => {
  W = canvas.width = innerWidth;
  H = canvas.height = innerHeight;
  if (!running) cover();
};
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (running && !paused) {
    const x =
      (keys.D || mouse.x > W - 9 ? 1 : 0) -
      (keys.A || (mouse.x >= 0 && mouse.x < 9) ? 1 : 0);
    const y =
      (keys.S || mouse.y > H - 9 ? 1 : 0) -
      (keys.W || (mouse.y >= 0 && mouse.y < 9) ? 1 : 0);
    cam.x = clamp(cam.x + (x + y) * dt * 10);
    cam.y = clamp(cam.y + (y - x) * dt * 10);
    if(!coop?.active){directWave();tick(dt)}
    if (running) draw();
  }
  requestAnimationFrame(frame);
}
W = canvas.width = innerWidth;
H = canvas.height = innerHeight;
requestAnimationFrame(frame);
