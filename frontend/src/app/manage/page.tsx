"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, Download, LogOut, Plus, RefreshCw, Shield, Trophy, Users } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";
type Tournament = { id: number; name: string; sport: string; venue: string; status: string; start_date: string; end_date: string; team_count?: number };
type Team = { id: number; name: string; short_name: string; tournament_count: number };
type Player = { id: number; name: string; email: string | null; jersey_number: number | null; position: string; team_id: number; team_name: string };
type Match = { id: number; tournament_id: number; home_team_id: number; away_team_id: number; home_name: string; away_name: string; home_score: number | null; away_score: number | null; status: string; match_date: string; tournament_name: string };
type Tab = "tournaments" | "teams" | "matches" | "reports";

async function request(path: string, token: string, init: RequestInit = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init.headers },
  });
  const body = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(body?.error || `Request failed (${response.status}).`);
  return body;
}

export default function ManagePage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("tournaments");
  const [token, setToken] = useState("");
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [standings, setStandings] = useState<Array<Record<string, string | number>>>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const storedToken = window.localStorage.getItem("fieldhouse-token");
    if (!storedToken) { router.replace("/login"); return; }
    setToken(storedToken);
    try {
      setUser(JSON.parse(window.localStorage.getItem("fieldhouse-user") || "null"));
    } catch {
      window.localStorage.removeItem("fieldhouse-user");
    }
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "teams" || tabParam === "matches" || tabParam === "reports") setTab(tabParam);
  }, [router]);

  async function loadData(activeToken = token) {
    if (!activeToken) return;
    setError("");
    try {
      const [tournamentResult, teamResult, playerResult, matchResult] = await Promise.all([
        request("/tournaments", activeToken), request("/teams", activeToken), request("/players", activeToken), request("/matches", activeToken),
      ]);
      setTournaments(tournamentResult.tournaments);
      setTeams(teamResult.teams);
      setPlayers(playerResult.players);
      setMatches(matchResult.matches);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not load management data.";
      if (message.includes("session") || message.includes("Sign in")) {
        window.localStorage.removeItem("fieldhouse-token");
        router.replace("/login");
      } else setError(message);
    }
  }

  useEffect(() => { if (token) void loadData(token); }, [token]);

  async function submitAction(event: FormEvent<HTMLFormElement>, path: string, payload: object) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true); setError(""); setSuccess("");
    try {
      await request(path, token, { method: "POST", body: JSON.stringify(payload) });
      setSuccess("Saved successfully.");
      await loadData();
      formElement.reset();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your changes.");
    } finally {
      setBusy(false);
    }
  }

  async function updateMatchScore(event: FormEvent<HTMLFormElement>, match: Match) {
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(""); setSuccess("");
    try {
      await request(`/matches/${match.id}/score`, token, {
        method: "PATCH",
        body: JSON.stringify({ homeScore: Number(form.get("homeScore")), awayScore: Number(form.get("awayScore")), status: String(form.get("status")) }),
      });
      setSuccess("Match score updated."); await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update the score.");
    } finally { setBusy(false); }
  }

  async function removeTournament(tournament: Tournament) {
    if (!window.confirm(`Delete ${tournament.name} and its fixtures?`)) return;
    setError(""); setSuccess("");
    try { await request(`/tournaments/${tournament.id}`, token, { method: "DELETE" }); setSuccess("Tournament deleted."); await loadData(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not delete the tournament."); }
  }

  async function loadStandings(tournamentId: number) {
    setError("");
    try {
      const result = await request(`/reports/standings?tournamentId=${tournamentId}`, token);
      setStandings(result.standings);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load standings."); }
  }

  function signOut() {
    window.localStorage.removeItem("fieldhouse-token");
    window.localStorage.removeItem("fieldhouse-user");
    router.push("/login");
  }

  return (
    <main className="manage-page">
      <header className="manage-header"><a className="brand" href="/"><span className="brand-mark"><Trophy size={20} /></span><span>fieldhouse<span className="brand-period">.</span></span></a><div className="manage-account"><span><Shield size={15} />{user?.name ?? "Club member"}</span><button onClick={signOut}><LogOut size={15} /> Sign out</button></div></header>
      <div className="manage-wrap">
        <a className="manage-back" href="/" onClick={(event) => { event.preventDefault(); router.push("/"); }}><ArrowLeft size={15} /> Dashboard</a>
        <div className="manage-title-row"><div><span className="auth-eyebrow">CLUB ADMINISTRATION</span><h1>Manage your season</h1><p>Create competitions, register teams, and keep match results current.</p></div><button className="button button-outline" onClick={() => void loadData()}><RefreshCw size={15} /> Refresh data</button></div>
        <div className="manage-tabs" role="tablist">{(["tournaments", "teams", "matches", "reports"] as Tab[]).map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? "manage-tab-active" : ""} onClick={() => setTab(item)}>{item === "tournaments" ? <Trophy size={16} /> : item === "teams" ? <Users size={16} /> : item === "matches" ? <CalendarDays size={16} /> : <Download size={16} />}{item[0].toUpperCase() + item.slice(1)}</button>)}</div>
        {error && <div className="manage-message manage-error" role="alert">{error}</div>}
        {success && <div className="manage-message manage-success" role="status">{success}</div>}

        {tab === "tournaments" && <div className="manage-grid"><section className="manage-card"><h2>Create a tournament</h2><p>Set the event details and date range.</p><form className="manage-form" onSubmit={(event) => {
          const form = new FormData(event.currentTarget);
          void submitAction(event, "/tournaments", { name: form.get("name"), sport: form.get("sport"), venue: form.get("venue"), startDate: form.get("startDate"), endDate: form.get("endDate") });
        }}>
          <label>Tournament name<input name="name" required minLength={2} placeholder="e.g. Summer League" /></label><label>Sport<select name="sport"><option>Football</option><option>Basketball</option><option>Cricket</option><option>Volleyball</option><option>Tennis</option></select></label><label>Venue<input name="venue" required placeholder="Sports ground or arena" /></label><div className="form-two"><label>Start date<input type="date" name="startDate" required /></label><label>End date<input type="date" name="endDate" required /></label></div><button className="button button-primary" disabled={busy}><Plus size={15} /> Create tournament</button>
        </form></section><section className="manage-card"><h2>Your tournaments <span className="count-pill">{tournaments.length}</span></h2><div className="manage-list">{tournaments.map((tournament) => <article key={tournament.id} className="manage-list-row"><div><strong>{tournament.name}</strong><span>{tournament.sport} · {tournament.team_count ?? 0} teams · {tournament.status}</span></div><button className="danger-link" onClick={() => void removeTournament(tournament)}>Delete</button></article>)}{!tournaments.length && <p className="manage-empty">No tournaments yet.</p>}</div></section></div>}

        {tab === "teams" && <div className="manage-grid"><section className="manage-card"><h2>Register a team</h2><p>Add a team to one of your tournaments.</p><form className="manage-form" onSubmit={(event) => { const form = new FormData(event.currentTarget); void submitAction(event, "/teams", { name: form.get("name"), shortName: form.get("shortName"), tournamentId: Number(form.get("tournamentId")) }); }}>
          <label>Team name<input name="name" required minLength={2} placeholder="e.g. Riverside Rovers" /></label><label>Team code<input name="shortName" required minLength={2} maxLength={5} placeholder="RR" /></label><label>Tournament<select name="tournamentId" required defaultValue=""><option value="" disabled>Select a tournament</option>{tournaments.map((tournament) => <option key={tournament.id} value={tournament.id}>{tournament.name}</option>)}</select></label><button className="button button-primary" disabled={busy}><Plus size={15} /> Register team</button>
        </form></section><section className="manage-card"><h2>Registered teams <span className="count-pill">{teams.length}</span></h2><div className="manage-list">{teams.map((team) => <article key={team.id} className="manage-list-row"><div><strong>{team.name} <span className="team-code">{team.short_name}</span></strong><span>{team.tournament_count} tournament{team.tournament_count === 1 ? "" : "s"}</span></div></article>)}{!teams.length && <p className="manage-empty">No teams registered yet.</p>}</div></section><section className="manage-card"><h2>Register a player</h2><p>Add a player profile to a team roster.</p><form className="manage-form" onSubmit={(event) => { const form = new FormData(event.currentTarget); void submitAction(event, "/players", { name: form.get("name"), email: form.get("email") || undefined, teamId: Number(form.get("teamId")), jerseyNumber: form.get("jerseyNumber") ? Number(form.get("jerseyNumber")) : undefined, position: form.get("position") }); }}>
          <label>Player name<input name="name" required minLength={2} placeholder="Full name" /></label><label>Email (optional)<input name="email" type="email" placeholder="player@club.com" /></label><div className="form-two"><label>Jersey number<input name="jerseyNumber" type="number" min="0" max="999" /></label><label>Position<input name="position" placeholder="Forward" /></label></div><label>Team<select name="teamId" required defaultValue=""><option value="" disabled>Select a team</option>{teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}</select></label><button className="button button-primary" disabled={busy}><Plus size={15} /> Add player</button>
        </form><div className="manage-list"><h3 className="subsection-title">Players <span className="count-pill">{players.length}</span></h3>{players.map((player) => <article key={player.id} className="manage-list-row"><div><strong>{player.name}{player.jersey_number !== null && <span className="team-code">#{player.jersey_number}</span>}</strong><span>{player.team_name}{player.position ? ` · ${player.position}` : ""}</span></div><button className="danger-link" onClick={async () => { try { await request(`/players/${player.id}`, token, { method: "DELETE" }); setSuccess("Player removed."); await loadData(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not remove player."); } }}>Remove</button></article>)}{!players.length && <p className="manage-empty">No players registered yet.</p>}</div></section></div>}

        {tab === "matches" && <div className="manage-grid"><section className="manage-card"><h2>Schedule a match</h2><p>Choose two teams registered for the same tournament.</p><form className="manage-form" onSubmit={(event) => { const form = new FormData(event.currentTarget); void submitAction(event, "/matches", { tournamentId: Number(form.get("tournamentId")), homeTeamId: Number(form.get("homeTeamId")), awayTeamId: Number(form.get("awayTeamId")), matchDate: form.get("matchDate") }); }}>
          <label>Tournament<select name="tournamentId" required defaultValue=""><option value="" disabled>Select tournament</option>{tournaments.map((tournament) => <option key={tournament.id} value={tournament.id}>{tournament.name}</option>)}</select></label><label>Home team<select name="homeTeamId" required defaultValue=""><option value="" disabled>Select home team</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label>Away team<select name="awayTeamId" required defaultValue=""><option value="" disabled>Select away team</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label>Kickoff<input type="datetime-local" name="matchDate" required /></label><button className="button button-primary" disabled={busy}><Plus size={15} /> Schedule match</button>
        </form></section><section className="manage-card"><h2>Fixtures & results <span className="count-pill">{matches.length}</span></h2><div className="manage-list">{matches.map((match) => <form key={match.id} className="score-row" onSubmit={(event) => { event.preventDefault(); void updateMatchScore(event, match); }}><div className="score-match-info"><strong>{match.home_name} <span>vs</span> {match.away_name}</strong><span>{match.tournament_name} · {match.status}</span></div><input name="homeScore" type="number" min="0" defaultValue={match.home_score ?? 0} aria-label={`${match.home_name} score`} required /><b>:</b><input name="awayScore" type="number" min="0" defaultValue={match.away_score ?? 0} aria-label={`${match.away_name} score`} required /><select name="status" defaultValue={match.status === "Completed" ? "Completed" : "Live"} aria-label="Match status"><option>Live</option><option>Completed</option></select><button disabled={busy}>Save</button></form>)}{!matches.length && <p className="manage-empty">No fixtures scheduled yet.</p>}</div></section></div>}

        {tab === "reports" && <section className="manage-card reports-card"><h2>Reports & standings</h2><p>Export an overview or calculate live tournament standings.</p><a className="button button-outline" href={`${API_URL}/reports/overview.csv`}><Download size={15} /> Download overview CSV</a><div className="standings-controls"><label>Choose tournament<select id="standings-tournament" defaultValue="" onChange={(event) => { if (event.target.value) void loadStandings(Number(event.target.value)); }}><option value="" disabled>Select tournament</option>{tournaments.map((tournament) => <option value={tournament.id} key={tournament.id}>{tournament.name}</option>)}</select></label></div>{standings.length > 0 && <div className="standings-table-wrap"><table className="standings-table"><thead><tr><th>Team</th><th>Played</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>{standings.map((row) => <tr key={String(row.teamId)}><td>{row.team}</td><td>{row.played}</td><td>{row.wins}</td><td>{row.draws}</td><td>{row.losses}</td><td>{row.goalDifference}</td><td><strong>{row.points}</strong></td></tr>)}</tbody></table></div>}</section>}
      </div>
    </main>
  );
}
