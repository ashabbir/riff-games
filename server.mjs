import {registry} from "./riff/registry.mjs"
import {arena} from "./riff/arena.mjs"
import { createRooms } from "./rooms.mjs";
import { createServer } from "node:http";
import { createReadStream, statSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const db = new DatabaseSync(process.env.DB || "riff.sqlite");
db.exec(`CREATE TABLE IF NOT EXISTS users(handle TEXT PRIMARY KEY,salt TEXT,hash BLOB);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,handle TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS packs(id INTEGER PRIMARY KEY,title TEXT,handle TEXT,name TEXT,levels TEXT,shared INTEGER,UNIQUE(title,handle,name));
CREATE TABLE IF NOT EXISTS scores(title TEXT,handle TEXT,points INTEGER,PRIMARY KEY(title,handle));`);
const sql = (q) => db.prepare(q),
  read = (f) => readFileSync(f, "utf8"),
  random = () => randomBytes(32).toString("hex");
const installer="dist/Riff-Launcher-arm64.dmg";
const titles = readdirSync(".")
  .filter((id) => /^[a-z0-9-]+$/.test(id) && existsSync(id + "/title.json"))
  .map((id) => ({ id, ...JSON.parse(read(id + "/title.json")) }));
const check = (ok, message = "Invalid request", status = 400) => {
  if (!ok) throw Object.assign(new Error(message), { status });
};
db.exec("CREATE TABLE IF NOT EXISTS team_scores(title TEXT,handle TEXT,points INTEGER,PRIMARY KEY(title,handle))");
db.exec("CREATE TABLE IF NOT EXISTS gemini_scores(title TEXT,handle TEXT,points INTEGER,PRIMARY KEY(title,handle))");
db.exec("CREATE TABLE IF NOT EXISTS codex_scores(title TEXT,handle TEXT,points INTEGER,PRIMARY KEY(title,handle))");
db.exec("CREATE TABLE IF NOT EXISTS duel_scores(title TEXT,handle TEXT,points INTEGER,PRIMARY KEY(title,handle))");
const rooms=createRooms((title,team,points,mode)=>{
  if(mode==="duel")return sql("INSERT INTO duel_scores VALUES(?,?,?) ON CONFLICT(title,handle) DO UPDATE SET points=points+1").run(title,team,points);
  sql("INSERT INTO team_scores VALUES(?,?,?) ON CONFLICT(title,handle) DO UPDATE SET points=max(points,excluded.points)").run(title,team,points);
});
setInterval(rooms.sweep,50).unref();
const attempts = new Map();
const registryService=registry(db)
const server=createServer(async (req, res) => {
  const send = (data, type = "application/json") => {
    res.setHeader("Content-Type", type + "; charset=utf-8");
    res.end(type === "application/json" ? JSON.stringify(data) : data);
  };
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "authorization,content-type");
  if (req.method === "OPTIONS") return res.end();
  try {
    const url = new URL(req.url, "http://localhost"),
      web = url.pathname.startsWith("/web/"),
      path = web ? url.pathname.slice(4) : url.pathname;
    if (web) {
      check(["/signup","/login","/logout","/library","/games"].includes(path),"Unknown route",404);
      if(req.method==="POST") check(req.headers["content-type"]==="application/json" &&
        req.headers["sec-fetch-site"]==="same-origin","Use the Riff website",403);
    }
    const cookie = req.headers.cookie?.match(/(?:^|; *)riff_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const token = (web || path === "/download" ? cookie : req.headers.authorization) || "";
    const user = sql("SELECT handle FROM sessions WHERE token=? AND expires>?").get(token, Date.now())?.handle;
    if(path.startsWith("/riff/"))return await registryService.route(req,res,path,user,send,check)
    const setSession = value => res.setHeader("Set-Cookie",
      "riff_session="+value+"; HttpOnly; SameSite=Lax; Path=/; Max-Age="+(value?604800:0)+
      (req.headers.origin?.startsWith("https://") ? "; Secure" : ""));
    if(/^\/images\/[a-z0-9-]+\.jpg$/.test(path)){
      const file="site"+path
      check(existsSync(file),"Image unavailable",404)
      res.setHeader("Content-Type","image/jpeg")
      res.setHeader("Cache-Control","public, max-age=600")
      return createReadStream(file).on("error",()=>res.destroy()).pipe(res)
    }
    if(path==="/download"){
      check(existsSync(installer),"Launcher unavailable",404)
      res.setHeader("Content-Type","application/x-apple-diskimage")
      res.setHeader("Content-Length",statSync(installer).size)
      res.setHeader("Content-Disposition",'attachment; filename="Riff-Launcher-arm64.dmg"')
      if(req.method==="HEAD")return res.end()
      return createReadStream(installer).on("error",()=>res.destroy()).pipe(res)
    }
    if(path==="/riff.svg")return send(read("site/riff.svg"),"image/svg+xml");
    if(path==="/scoreboard.css")return send(read("site/scoreboard.css"),"text/css");
    if (path === "/scoreboard.js" || path === "/" || path === "/library.js" || path === "/cover.js") {
      res.setHeader("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
      return path === "/" ? send(read("site/index.html"),"text/html") : send(read("site"+path),"text/javascript");
    }
    if(web && ["/library","/games"].includes(path)){
      if(path==="/library")check(user,"Sign in to see your library",401);
      const games=titles.map(({id,name,genre,levels})=>{
        const pictures=[{name,slug:"cover"},...levels.map((l,i)=>({name:l.name,slug:i}))]
        const images=pictures.map(({name,slug})=>({name,url:"/images/"+id+"-"+slug+".jpg"}))
          .filter(image=>existsSync("site"+image.url))
        return {id,name,genre,images,missions:levels.length,maps:id==="marsx"?registryService.pack.meta.maps?.length:undefined}
      })
      return send(path==="/games"?games:{user,games});
    }
    const title = titles.find(
      (t) => t.id === (url.searchParams.get("title") || titles[0]?.id),
    );
    if(!["/signup","/login","/logout"].includes(path)) check(title, "Unknown game", 404);
    const id = title?.id;
    if (path === "/scores") {
      const table=url.searchParams.get("mode")==="duel"?"duel_scores":url.searchParams.get("mode")==="coop"?"team_scores":url.searchParams.get("mode")==="gemini"?"gemini_scores":url.searchParams.get("mode")==="codex"?"codex_scores":"scores";
      const page=Math.max(1,Math.min(1000000,parseInt(url.searchParams.get("page"),10)||1));
      const total=sql("SELECT count(*) AS n FROM "+table+" WHERE title=?").get(id).n;
      const rows=sql("SELECT handle,points,rank() OVER(ORDER BY points DESC) AS rank FROM "+table+
        " WHERE title=? ORDER BY points DESC,handle LIMIT 10 OFFSET ?").all(id,(page-1)*10);
      return send({page,total,rows});
    }
    if (path === "/sample") {
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="expansion.json"',
      );
      return send(JSON.parse(read(id + "/sample.json")));
    }
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      check(raw.length <= 16384, "File too large");
    }
    let b;
    try {
      b = JSON.parse(raw || "{}");
    } catch {
      check(false);
    }
    check(b && typeof b === "object");
    if (path === "/lobby")
      return send({
        user,
        packs: sql(
          "SELECT * FROM packs WHERE title=? AND (shared=1 OR handle=?) ORDER BY id DESC",
        ).all(id, user || ""),
        scores: sql(
          "SELECT * FROM scores WHERE title=? ORDER BY points DESC LIMIT 10",
        ).all(id),
      });
    check(req.method === "POST");
    if (path === "/signup" || path === "/login") {
      const key = req.socket.remoteAddress,
        now = Date.now(),
        recent = (attempts.get(key) || []).filter((t) => now - t < 60000);
      check(recent.length < 25, "Try again in a minute", 429);
      attempts.set(key, [...recent, now]);
      check(
        typeof b.handle === "string" && /^[a-z0-9_]{3,20}$/i.test(b.handle),
        "Use 3–20 letters, numbers or underscores",
      );
      check(
        typeof b.password === "string" &&
          b.password.length >= 8 &&
          b.password.length <= 128,
        "Use 8–128 password characters",
      );
      const handle = b.handle.toLowerCase(),
        row = sql("SELECT * FROM users WHERE handle=?").get(handle);
      const salt = row?.salt || random(),
        hash = await promisify(scrypt)(b.password, salt, 64);
      if (path === "/signup")
        check(
          sql("INSERT OR IGNORE INTO users VALUES(?,?,?)").run(
            handle,
            salt,
            hash,
          ).changes,
          "Handle taken",
        );
      else
        check(
          row && timingSafeEqual(row.hash, hash),
          "Incorrect handle or password",
          401,
        );
      const session = random();
      sql("DELETE FROM sessions WHERE expires<=?").run(now);
      sql("INSERT INTO sessions VALUES(?,?,?)").run(
        session,
        handle,
        now + 604800000,
      );
      if(web){setSession(session);return send({ok:true})}
      return send({ token: session });
    }
    check(user, "Sign in to continue", 401);
    if(path==="/room"){
      check(id==="marsx","Co-op unavailable for this title");
      return send(rooms.request(title,user,b));
    }
    if (path === "/logout") {
      sql("DELETE FROM sessions WHERE token=?").run(token);
      if(web)setSession("");
    }
    else if (path === "/pack") {
      const label = (s) =>
        typeof s === "string" && /^[a-z0-9][a-z0-9 ._-]{0,39}$/i.test(s);
      const range = (v, min, max) =>
        Number.isInteger(v) && v >= min && v <= max;
      check(
        b.title === id &&
          label(b.name) &&
          Array.isArray(b.levels) &&
          range(b.levels.length, 1, 10),
        "Check title, pack name and levels against the template",
      );
      const levels = b.levels.map((l) => {
        check(
          l &&
            label(l.name) &&
            range(l.seed, 1, 999999) &&
            range(l.minutes, 10, 15) &&
            range(l.wave, 60, 120),
          "Invalid level settings",
        );
        return { name: l.name, seed: l.seed, minutes: l.minutes, wave: l.wave };
      });
      check(
        sql(
          "INSERT OR IGNORE INTO packs(title,handle,name,levels,shared) VALUES(?,?,?,?,0)",
        ).run(id, user, b.name, JSON.stringify(levels)).changes,
        "Pack name already used",
      );
    } else if (path === "/publish") {
      check(
        Number.isInteger(b.id) &&
          sql(
            "UPDATE packs SET shared=1 WHERE id=? AND handle=? AND title=?",
          ).run(b.id, user, id).changes,
        "Pack unavailable",
      );
    } else if (path === "/score") {
      check(Number.isInteger(b.points) && b.points >= 0 && b.points <= 1000000);
      sql(
        "INSERT INTO "+(b.mode==="gemini"?"gemini_scores":b.mode==="codex"?"codex_scores":"scores")+" VALUES(?,?,?) ON CONFLICT(title,handle) DO UPDATE SET points=max(points,excluded.points)",
      ).run(id, user, b.points);
    } else check(false, "Unknown route", 404);
    send({ ok: true });
  } catch (e) {
    res.statusCode = e.status || 500;
    send({ error: e.status ? e.message : "Server error" });
  }
}).listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("riff ready"),
);

arena(server,db,registryService.packs)
