require("dotenv").config();

const path = require("node:path");
const fs = require("node:fs");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { DatabaseSync } = require("node:sqlite");

const app = express();
const port = Number(process.env.PORT || 5000);
const jwtSecret = process.env.JWT_SECRET;
const allowedOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:3000";
const sqlitePath = path.resolve(__dirname, "..", process.env.SQLITE_FILE || "./data/tournament.sqlite");

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be set to a random string of at least 32 characters.");
}
if (process.env.NODE_ENV === "production" && process.env.ADMIN_PASSWORD === "ChangeMe123!ReplaceBeforeDeployment") {
  throw new Error("Change the bootstrap ADMIN_PASSWORD before running in production.");
}

fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
const db = new DatabaseSync(sqlitePath);
db.exec("PRAGMA foreign_keys = ON");
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'organizer', 'team_manager', 'referee', 'spectator')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS tournaments (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    sport TEXT NOT NULL,
    venue TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Upcoming', 'In progress', 'Completed')),
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY,
    team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT,
    jersey_number INTEGER,
    position TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (team_id, jersey_number)
  );
  CREATE TABLE IF NOT EXISTS tournament_teams (
    tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    PRIMARY KEY (tournament_id, team_id)
  );
  CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY,
    tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    home_team_id INTEGER NOT NULL REFERENCES teams(id),
    away_team_id INTEGER NOT NULL REFERENCES teams(id),
    match_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Scheduled', 'Live', 'Completed')),
    home_score INTEGER,
    away_score INTEGER,
    CHECK (home_team_id != away_team_id)
  );
`);

function seedDemoData() {
  const tournamentCount = db.prepare("SELECT COUNT(*) AS count FROM tournaments").get().count;
  if (tournamentCount === 0) {
    const demoDate = (dayOffset, hour) => {
      const date = new Date();
      date.setDate(date.getDate() + dayOffset);
      date.setHours(hour, 0, 0, 0);
      return date.toISOString();
    };
    const addTournament = db.prepare("INSERT INTO tournaments (name, sport, venue, status, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?)");
    const tournaments = [
      ["Northstar Spring Cup", "Football", "Riverside Sports Park", "In progress", demoDate(-4, 9), demoDate(18, 18)],
      ["City Hoops Classic", "Basketball", "Northstar Arena", "In progress", demoDate(-9, 10), demoDate(12, 18)],
      ["Community Cricket League", "Cricket", "Meadowlands Ground", "Upcoming", demoDate(14, 9), demoDate(30, 18)],
      ["Spring Volleyball Open", "Volleyball", "Eastside Courts", "Upcoming", demoDate(19, 9), demoDate(33, 18)],
    ];
    for (const tournament of tournaments) addTournament.run(...tournament);

    const addTeam = db.prepare("INSERT INTO teams (name, short_name) VALUES (?, ?)");
    const teams = [
      ["Riverside Rovers", "RR"], ["Northstar United", "NU"], ["Eastside Athletic", "EA"],
      ["Harbor City FC", "HC"], ["Metro Hoopers", "MH"], ["Summit Basketball", "SB"],
      ["Westside Wolves", "WW"], ["Lakeside Lions", "LL"], ["Meadowland XI", "MX"], ["Cedar Park CC", "CP"],
    ];
    for (const team of teams) addTeam.run(...team);

    const addTournamentTeam = db.prepare("INSERT INTO tournament_teams (tournament_id, team_id) VALUES (?, ?)");
    for (const teamId of [1, 2, 3, 4]) addTournamentTeam.run(1, teamId);
    for (const teamId of [5, 6, 7, 8]) addTournamentTeam.run(2, teamId);
    for (const teamId of [9, 10]) addTournamentTeam.run(3, teamId);
    for (const teamId of [1, 3]) addTournamentTeam.run(4, teamId);

    const addMatch = db.prepare("INSERT INTO matches (tournament_id, home_team_id, away_team_id, match_date, status, home_score, away_score) VALUES (?, ?, ?, ?, ?, ?, ?)");
    addMatch.run(1, 1, 2, demoDate(0, 14), "Live", 2, 1);
    addMatch.run(1, 3, 4, demoDate(0, 15), "Scheduled", null, null);
    addMatch.run(2, 5, 6, demoDate(0, 16), "Scheduled", null, null);
    addMatch.run(2, 7, 8, demoDate(0, 17), "Scheduled", null, null);
    addMatch.run(1, 1, 3, demoDate(-1, 14), "Completed", 2, 0);
    addMatch.run(2, 5, 7, demoDate(-2, 16), "Completed", 78, 71);
    addMatch.run(1, 2, 4, demoDate(-3, 14), "Completed", 1, 1);
    addMatch.run(2, 6, 8, demoDate(-4, 16), "Completed", 64, 69);
  }

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword && !db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail.toLowerCase())) {
    const passwordHash = bcrypt.hashSync(adminPassword, 12);
    db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')").run("Club Administrator", adminEmail.toLowerCase(), passwordHash);
  }
}

seedDemoData();
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "100kb" }));

function issueToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name }, jwtSecret, { expiresIn: process.env.JWT_EXPIRES_IN || "8h" });
}

function authenticate(req, res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Sign in to continue." });
  try {
    req.user = jwt.verify(token, jwtSecret);
    return next();
  } catch {
    return res.status(401).json({ error: "Your session is invalid or expired. Sign in again." });
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: "Your account cannot perform this action." });
    return next();
  };
}

function validDate(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function tournamentRows() {
  return db.prepare(`
    SELECT t.*, COUNT(tt.team_id) AS team_count
    FROM tournaments t LEFT JOIN tournament_teams tt ON tt.tournament_id = t.id
    GROUP BY t.id ORDER BY t.start_date
  `).all();
}

function matchRows() {
  return db.prepare(`
    SELECT m.*, home.name AS home_name, away.name AS away_name, t.name AS tournament_name, t.sport
    FROM matches m
    JOIN teams home ON home.id = m.home_team_id
    JOIN teams away ON away.id = m.away_team_id
    JOIN tournaments t ON t.id = m.tournament_id
    ORDER BY CASE m.status WHEN 'Live' THEN 0 WHEN 'Scheduled' THEN 1 ELSE 2 END, m.match_date DESC
  `).all();
}

function standingsFor(tournamentId) {
  const teams = db.prepare(`
    SELECT teams.id, teams.name, teams.short_name FROM teams
    JOIN tournament_teams ON tournament_teams.team_id = teams.id
    WHERE tournament_teams.tournament_id = ?
  `).all(tournamentId);
  const rows = new Map(teams.map((team) => [team.id, { teamId: team.id, team: team.name, played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }]));
  const matches = db.prepare("SELECT * FROM matches WHERE tournament_id = ? AND status = 'Completed'").all(tournamentId);
  for (const match of matches) {
    const home = rows.get(match.home_team_id);
    const away = rows.get(match.away_team_id);
    if (!home || !away || match.home_score === null || match.away_score === null) continue;
    home.played++; away.played++;
    home.goalsFor += match.home_score; home.goalsAgainst += match.away_score;
    away.goalsFor += match.away_score; away.goalsAgainst += match.home_score;
    if (match.home_score > match.away_score) { home.wins++; home.points += 3; away.losses++; }
    else if (match.home_score < match.away_score) { away.wins++; away.points += 3; home.losses++; }
    else { home.draws++; away.draws++; home.points++; away.points++; }
  }
  return [...rows.values()]
    .map((row) => ({ ...row, goalDifference: row.goalsFor - row.goalsAgainst }))
    .sort((a, b) => b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor || a.team.localeCompare(b.team));
}

function toCsv(rows) {
  if (!rows.length) return "";
  const columns = Object.keys(rows[0]);
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return [columns.join(","), ...rows.map((row) => columns.map((column) => escape(row[column])).join(","))].join("\r\n");
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.post("/api/auth/register", (req, res) => {
  const { name, email, password } = req.body || {};
  if (typeof name !== "string" || name.trim().length < 2 || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== "string" || password.length < 10) {
    return res.status(400).json({ error: "Provide a name, valid email, and password with at least 10 characters." });
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(normalizedEmail)) return res.status(409).json({ error: "An account with that email already exists." });
  const passwordHash = bcrypt.hashSync(password, 12);
  const result = db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'team_manager')").run(name.trim(), normalizedEmail, passwordHash);
  const user = { id: Number(result.lastInsertRowid), name: name.trim(), email: normalizedEmail, role: "team_manager" };
  return res.status(201).json({ user, token: issueToken(user) });
});

app.post("/api/auth/login", (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const user = db.prepare("SELECT id, name, email, role, password_hash FROM users WHERE email = ?").get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) return res.status(401).json({ error: "Email or password is incorrect." });
  return res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, token: issueToken(user) });
});

app.get("/api/auth/me", authenticate, (req, res) => {
  const user = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(req.user.sub);
  if (!user) return res.status(404).json({ error: "Account not found." });
  return res.json({ user });
});

app.get("/api/dashboard", (_req, res) => {
  const stats = {
    tournaments: db.prepare("SELECT COUNT(*) AS count FROM tournaments WHERE status != 'Completed'").get().count,
    teams: db.prepare("SELECT COUNT(*) AS count FROM teams").get().count,
    liveMatches: db.prepare("SELECT COUNT(*) AS count FROM matches WHERE status = 'Live'").get().count,
    completedMatches: db.prepare("SELECT COUNT(*) AS count FROM matches WHERE status = 'Completed'").get().count,
  };
  const matches = matchRows();
  return res.json({ stats, tournaments: tournamentRows(), matches: matches.filter((match) => match.status !== "Completed").slice(0, 8) });
});

app.get("/api/tournaments", (_req, res) => res.json({ tournaments: tournamentRows() }));

app.post("/api/tournaments", authenticate, requireRoles("admin", "organizer"), (req, res) => {
  const { name, sport, venue, startDate, endDate } = req.body || {};
  if ([name, sport, venue].some((value) => typeof value !== "string" || !value.trim()) || !validDate(startDate) || !validDate(endDate) || new Date(endDate) < new Date(startDate)) {
    return res.status(400).json({ error: "Provide a name, sport, venue, and a valid date range." });
  }
  const result = db.prepare("INSERT INTO tournaments (name, sport, venue, status, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?)").run(name.trim(), sport.trim(), venue.trim(), new Date(startDate) > new Date() ? "Upcoming" : "In progress", new Date(startDate).toISOString(), new Date(endDate).toISOString());
  return res.status(201).json({ tournament: db.prepare("SELECT * FROM tournaments WHERE id = ?").get(Number(result.lastInsertRowid)) });
});

app.patch("/api/tournaments/:id", authenticate, requireRoles("admin", "organizer"), (req, res) => {
  const id = Number(req.params.id);
  const current = db.prepare("SELECT * FROM tournaments WHERE id = ?").get(id);
  if (!current) return res.status(404).json({ error: "Tournament not found." });
  const { name, sport, venue, status, startDate, endDate } = req.body || {};
  if ([name, sport, venue].some((value) => value !== undefined && (typeof value !== "string" || !value.trim()))) {
    return res.status(400).json({ error: "Tournament name, sport, and venue must be non-empty text." });
  }
  const nextStatus = status ?? current.status;
  if (typeof nextStatus !== "string" || !["Upcoming", "In progress", "Completed"].includes(nextStatus)) return res.status(400).json({ error: "Tournament status is invalid." });
  const nextStartDate = startDate ?? current.start_date;
  const nextEndDate = endDate ?? current.end_date;
  if (!validDate(nextStartDate) || !validDate(nextEndDate) || new Date(nextEndDate) < new Date(nextStartDate)) return res.status(400).json({ error: "Tournament dates are invalid." });
  db.prepare("UPDATE tournaments SET name = ?, sport = ?, venue = ?, status = ?, start_date = ?, end_date = ? WHERE id = ?").run(name?.trim() || current.name, sport?.trim() || current.sport, venue?.trim() || current.venue, nextStatus, new Date(nextStartDate).toISOString(), new Date(nextEndDate).toISOString(), id);
  return res.json({ tournament: db.prepare("SELECT * FROM tournaments WHERE id = ?").get(id) });
});

app.delete("/api/tournaments/:id", authenticate, requireRoles("admin", "organizer"), (req, res) => {
  const result = db.prepare("DELETE FROM tournaments WHERE id = ?").run(Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: "Tournament not found." });
  return res.status(204).end();
});

app.get("/api/teams", (_req, res) => {
  const teams = db.prepare(`
    SELECT teams.id, teams.name, teams.short_name, COUNT(DISTINCT tournament_teams.tournament_id) AS tournament_count
    FROM teams LEFT JOIN tournament_teams ON tournament_teams.team_id = teams.id
    GROUP BY teams.id ORDER BY teams.name
  `).all();
  return res.json({ teams });
});

app.get("/api/players", (req, res) => {
  const teamId = req.query.teamId ? Number(req.query.teamId) : null;
  if (req.query.teamId && (!Number.isInteger(teamId) || !db.prepare("SELECT id FROM teams WHERE id = ?").get(teamId))) {
    return res.status(400).json({ error: "Provide a valid teamId." });
  }
  const players = teamId
    ? db.prepare("SELECT players.*, teams.name AS team_name FROM players JOIN teams ON teams.id = players.team_id WHERE team_id = ? ORDER BY players.name").all(teamId)
    : db.prepare("SELECT players.*, teams.name AS team_name FROM players JOIN teams ON teams.id = players.team_id ORDER BY teams.name, players.name").all();
  return res.json({ players });
});

app.post("/api/players", authenticate, requireRoles("admin", "organizer", "team_manager"), (req, res) => {
  const { name, email, teamId, jerseyNumber, position } = req.body || {};
  const team = db.prepare("SELECT id FROM teams WHERE id = ?").get(Number(teamId));
  if (typeof name !== "string" || name.trim().length < 2 || !team) return res.status(400).json({ error: "Provide a player name and existing team." });
  if (email && (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return res.status(400).json({ error: "Player email is invalid." });
  if (jerseyNumber !== undefined && jerseyNumber !== null && (!Number.isInteger(jerseyNumber) || jerseyNumber < 0 || jerseyNumber > 999)) return res.status(400).json({ error: "Jersey number must be a whole number between 0 and 999." });
  if (position !== undefined && typeof position !== "string") return res.status(400).json({ error: "Player position must be text." });
  try {
    const result = db.prepare("INSERT INTO players (team_id, name, email, jersey_number, position) VALUES (?, ?, ?, ?, ?)").run(Number(teamId), name.trim(), email?.trim().toLowerCase() || null, jerseyNumber ?? null, position?.trim() || "");
    const player = db.prepare("SELECT players.*, teams.name AS team_name FROM players JOIN teams ON teams.id = players.team_id WHERE players.id = ?").get(Number(result.lastInsertRowid));
    return res.status(201).json({ player });
  } catch (error) {
    if (error.code === "ERR_SQLITE_ERROR" && error.errcode === 2067) return res.status(409).json({ error: "That jersey number is already registered for this team." });
    throw error;
  }
});

app.delete("/api/players/:id", authenticate, requireRoles("admin", "organizer", "team_manager"), (req, res) => {
  const result = db.prepare("DELETE FROM players WHERE id = ?").run(Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: "Player not found." });
  return res.status(204).end();
});

app.post("/api/teams", authenticate, requireRoles("admin", "organizer", "team_manager"), (req, res) => {
  const { name, shortName, tournamentId } = req.body || {};
  if (typeof name !== "string" || name.trim().length < 2 || typeof shortName !== "string" || shortName.trim().length < 2) return res.status(400).json({ error: "Team name and short name are required." });
  const tournament = db.prepare("SELECT id FROM tournaments WHERE id = ?").get(Number(tournamentId));
  if (!tournament) return res.status(400).json({ error: "Select an existing tournament." });
  const createTeam = db.prepare("INSERT INTO teams (name, short_name) VALUES (?, ?)");
  const linkTeam = db.prepare("INSERT INTO tournament_teams (tournament_id, team_id) VALUES (?, ?)");
  db.exec("BEGIN");
  try {
    const result = createTeam.run(name.trim(), shortName.trim().toUpperCase());
    linkTeam.run(Number(tournamentId), Number(result.lastInsertRowid));
    db.exec("COMMIT");
    return res.status(201).json({ team: db.prepare("SELECT * FROM teams WHERE id = ?").get(Number(result.lastInsertRowid)) });
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
});

app.get("/api/matches", (req, res) => {
  const tournamentId = req.query.tournamentId ? Number(req.query.tournamentId) : null;
  if (req.query.tournamentId && !Number.isInteger(tournamentId)) return res.status(400).json({ error: "Provide a valid tournamentId." });
  const matches = matchRows().filter((match) => !tournamentId || match.tournament_id === tournamentId);
  return res.json({ matches });
});

app.post("/api/matches", authenticate, requireRoles("admin", "organizer"), (req, res) => {
  const { tournamentId, homeTeamId, awayTeamId, matchDate } = req.body || {};
  if (!validDate(matchDate) || !Number.isInteger(Number(tournamentId)) || !Number.isInteger(Number(homeTeamId)) || !Number.isInteger(Number(awayTeamId)) || Number(homeTeamId) === Number(awayTeamId)) {
    return res.status(400).json({ error: "Provide a tournament, two different teams, and a valid match date." });
  }
  const teams = db.prepare("SELECT COUNT(*) AS count FROM tournament_teams WHERE tournament_id = ? AND team_id IN (?, ?)").get(Number(tournamentId), Number(homeTeamId), Number(awayTeamId));
  if (teams.count !== 2) return res.status(400).json({ error: "Both teams must be registered for this tournament." });
  const result = db.prepare("INSERT INTO matches (tournament_id, home_team_id, away_team_id, match_date, status) VALUES (?, ?, ?, ?, 'Scheduled')").run(Number(tournamentId), Number(homeTeamId), Number(awayTeamId), new Date(matchDate).toISOString());
  return res.status(201).json({ match: db.prepare("SELECT * FROM matches WHERE id = ?").get(Number(result.lastInsertRowid)) });
});

app.patch("/api/matches/:id/score", authenticate, requireRoles("admin", "organizer", "referee"), (req, res) => {
  const matchId = Number(req.params.id);
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId);
  if (!match) return res.status(404).json({ error: "Match not found." });
  const { homeScore, awayScore, status } = req.body || {};
  if (!Number.isInteger(homeScore) || homeScore < 0 || !Number.isInteger(awayScore) || awayScore < 0 || (status && !["Live", "Completed"].includes(status))) {
    return res.status(400).json({ error: "Scores must be non-negative whole numbers; status must be Live or Completed." });
  }
  db.prepare("UPDATE matches SET home_score = ?, away_score = ?, status = ? WHERE id = ?").run(homeScore, awayScore, status || "Live", matchId);
  return res.json({ match: db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId) });
});

app.get("/api/reports/standings", (req, res) => {
  const tournamentId = Number(req.query.tournamentId);
  if (!Number.isInteger(tournamentId) || !db.prepare("SELECT id FROM tournaments WHERE id = ?").get(tournamentId)) return res.status(400).json({ error: "Provide a valid tournamentId." });
  return res.json({ tournamentId, standings: standingsFor(tournamentId) });
});

app.get("/api/reports/overview.csv", (_req, res) => {
  const rows = db.prepare(`
    SELECT t.name AS tournament, t.sport, t.status, teams.name AS team, teams.short_name AS team_code
    FROM tournament_teams tt JOIN tournaments t ON t.id = tt.tournament_id JOIN teams ON teams.id = tt.team_id
    ORDER BY t.start_date, teams.name
  `).all();
  res.type("text/csv").attachment("tournament-overview.csv").send(toCsv(rows));
});

app.get("/api/reports/:tournamentId/standings.csv", (req, res) => {
  const tournamentId = Number(req.params.tournamentId);
  if (!db.prepare("SELECT id FROM tournaments WHERE id = ?").get(tournamentId)) return res.status(404).json({ error: "Tournament not found." });
  res.type("text/csv").attachment(`tournament-${tournamentId}-standings.csv`).send(toCsv(standingsFor(tournamentId)));
});

app.use((error, _req, res, _next) => {
  console.error(error);
  if (res.headersSent) return;
  return res.status(500).json({ error: "An unexpected server error occurred." });
});

const server = app.listen(port, () => {
  console.log(`Tournament API listening on http://localhost:${port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
