import express from "express";
import cors from "cors";
import NodeCache from "node-cache";
import { HLTV } from "hltv";

const app = express();
app.use(cors());
const cache = new NodeCache({ stdTTL: 300 });

const ok = (res, data) => res.json({ ok: true, data });
const fail = (res, msg, code = 500) => res.status(code).json({ ok: false, error: msg });

app.get("/", (_, res) => res.send("HLTV proxy is live"));

app.get("/api/matches/today", async (req, res) => {
  try {
    const key = "matches_today";
    const cached = cache.get(key);
    if (cached) return ok(res, cached);
    const matches = await HLTV.getMatches();
    const today = new Date().toDateString();
    const todays = matches.filter(m => {
      try {
        const d = new Date(m.date ?? m.time);
        return d.toDateString() === today;
      } catch { return false; }
    }).map(m => ({
      id: m.id,
      event: m.event?.name || "",
      time: m.time || m.date || null,
      team1: m.team1?.name || "",
      team2: m.team2?.name || ""
    }));
    cache.set(key, todays);
    return ok(res, todays);
  } catch (e) {
    return fail(res, e.message || "failed to fetch matches", 502);
  }
});

app.get("/api/match/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const key = `match_${id}`;
    const cached = cache.get(key);
    if (cached) return ok(res, cached);
    const match = await HLTV.getMatch({ id: Number(id) });
    const payload = {
      id: match.id,
      event: match.event?.name,
      team1: match.team1?.name,
      team2: match.team2?.name,
      format: match.format,
      maps: match.maps?.map(m => ({ name: m.name, result: m.result })),
      players: (match.players || []).map(p => ({
        name: p.name,
        team: p.team,
        rating: p.rating,
      })),
      odds: match.odds || null
    };
    cache.set(key, payload);
    return ok(res, payload);
  } catch (e) {
    return fail(res, e.message || "failed to fetch match", 502);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("HLTV proxy running on " + PORT));
