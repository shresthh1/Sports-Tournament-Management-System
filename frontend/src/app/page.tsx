"use client";

import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Command,
  Download,
  Ellipsis,
  FileText,
  Filter,
  Flag,
  Grid2X2,
  Medal,
  Menu,
  Plus,
  Search,
  Settings2,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

type Tournament = {
  id: number;
  name: string;
  sport: string;
  venue: string;
  status: string;
  start_date: string;
  team_count: number;
};

type Match = {
  id: number;
  home_name: string;
  away_name: string;
  home_score: number | null;
  away_score: number | null;
  status: string;
  match_date: string;
  tournament_name: string;
};

type DashboardData = {
  stats: { tournaments: number; teams: number; liveMatches: number; completedMatches: number };
  tournaments: Tournament[];
  matches: Match[];
};

const sports: Record<string, string> = {
  Football: "⚽",
  Basketball: "🏀",
  Cricket: "🏏",
  Volleyball: "🏐",
  Tennis: "🎾",
};

const navItems = [
  { label: "Overview", icon: Grid2X2 },
  { label: "Tournaments", icon: Trophy },
  { label: "Teams & players", icon: Users },
  { label: "Fixtures & results", icon: CalendarDays },
  { label: "Reports", icon: FileText },
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(value));
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function Home() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("All tournaments");
  const [selectedNav, setSelectedNav] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/dashboard`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Dashboard request failed (${response.status}).`);
      setData((await response.json()) as DashboardData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load tournament data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filteredTournaments = useMemo(() => {
    const tournaments = data?.tournaments ?? [];
    return tournaments.filter((tournament) => {
      const matchesQuery = `${tournament.name} ${tournament.sport} ${tournament.venue}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesFilter = activeFilter === "All tournaments" || tournament.status === activeFilter;
      return matchesQuery && matchesFilter;
    });
  }, [activeFilter, data, query]);

  function handleNav(label: string) {
    setSelectedNav(label);
    if (label === "Tournaments") router.push("/manage");
    else if (label === "Teams & players") router.push("/manage?tab=teams");
    else if (label === "Fixtures & results") router.push("/manage?tab=matches");
    else if (label === "Reports" || label === "Rankings") router.push("/manage?tab=reports");
  }

  function downloadReport() {
    window.location.href = `${API_URL}/reports/overview.csv`;
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <a className="brand" href="#" aria-label="Fieldhouse home">
          <span className="brand-mark"><Trophy size={20} strokeWidth={2.2} /></span>
          <span>fieldhouse<span className="brand-period">.</span></span>
        </a>

        <div className="workspace-switcher">
          <div className="workspace-icon">N</div>
          <div className="workspace-copy"><strong>Northstar Club</strong><span>Free workspace</span></div>
          <ChevronDown size={16} className="muted-icon" />
        </div>

        <p className="nav-caption">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map(({ label, icon: Icon }) => (
            <button
              className={`nav-link ${selectedNav === label ? "nav-link-active" : ""}`}
              key={label}
              onClick={() => handleNav(label)}
            >
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {label === "Fixtures & results" && <span className="nav-count">8</span>}
            </button>
          ))}
        </nav>

        <p className="nav-caption tools-caption">TOOLS</p>
        <nav className="main-nav" aria-label="Tools">
          <button className="nav-link" onClick={() => router.push("/manage?tab=reports")}>
            <Medal size={18} strokeWidth={1.8} /><span>Rankings</span>
          </button>
          <button className="nav-link" onClick={() => router.push("/login")}>
            <Settings2 size={18} strokeWidth={1.8} /><span>Settings</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><Sparkles size={16} /></div>
            <strong>Make game day easier</strong>
            <p>Bring your whole season together in one place.</p>
            <button onClick={() => setNotice("Your plan details are ready to view.")}>Explore plans <ArrowRight size={14} /></button>
          </div>
          <button className="help-link" onClick={() => setNotice("Help center: support@fieldhouse.example")}>
            <CircleHelp size={17} /> Help center <ArrowUpRight size={14} />
          </button>
          <div className="profile-row">
            <div className="avatar avatar-indigo">JD</div>
            <div className="profile-copy"><strong>Jordan Davis</strong><span>Club organizer</span></div>
            <Ellipsis size={19} className="muted-icon" />
          </div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Open menu" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="breadcrumbs"><span>Northstar Club</span><span className="crumb-slash">/</span><strong>{selectedNav}</strong></div>
          <div className="topbar-actions">
            <div className="search-box">
              <Search size={16} />
              <input aria-label="Search tournaments" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search anything..." />
              <kbd><Command size={11} /> K</kbd>
            </div>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotice("You’re all caught up.")}>
              <Bell size={18} /><span className="notification-dot" />
            </button>
            <div className="top-avatar">JD</div>
          </div>
        </header>

        <div className="content-wrap">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="live-dot" /> YOUR CLUB, IN PLAY</div>
              <h1>Good morning, Jordan <span className="wave">✦</span></h1>
              <p className="welcome-copy">Here’s what’s happening across your tournaments today.</p>
            </div>
            <div className="welcome-actions">
              <button className="button button-outline" onClick={downloadReport}><Download size={16} /> Export report</button>
              <button className="button button-primary" onClick={() => router.push("/manage")}><Plus size={17} /> New tournament</button>
            </div>
          </section>

          {error && (
            <div className="error-banner" role="alert">
              <div><strong>Couldn’t connect to the tournament API.</strong><span>{error} Start the backend, then try again.</span></div>
              <button className="button button-outline" onClick={() => void loadDashboard()}>Retry</button>
            </div>
          )}

          <section className="stats-grid" aria-label="Club statistics">
            <StatCard label="Active tournaments" value={data?.stats.tournaments} icon={<Trophy size={17} />} trend="+2 this month" positive />
            <StatCard label="Registered teams" value={data?.stats.teams} icon={<Users size={17} />} trend="+12 this month" positive />
            <StatCard label="Matches in progress" value={data?.stats.liveMatches} icon={<Activity size={17} />} trend="Live right now" live />
            <StatCard label="Matches completed" value={data?.stats.completedMatches} icon={<Check size={17} />} trend="This season" />
          </section>

          <section className="feature-banner">
            <div className="feature-art" aria-hidden="true">
              <div className="art-ring art-ring-one" /><div className="art-ring art-ring-two" /><div className="art-ball">✦</div>
            </div>
            <div className="feature-copy">
              <span className="feature-label"><Sparkles size={12} /> SEASON SPOTLIGHT</span>
              <h2>Big energy. Bigger moments.</h2>
              <p>Northstar Spring Cup is underway. Keep the whole season moving, one match at a time.</p>
            </div>
            <div className="feature-right">
              <div className="feature-progress-copy"><span>Season progress</span><strong>62%</strong></div>
              <div className="progress-track"><span /></div>
              <button onClick={() => handleNav("Tournaments")}>View season <ArrowRight size={15} /></button>
            </div>
          </section>

          <div className="dashboard-columns">
            <section className="panel tournament-panel">
              <div className="section-heading">
                <div><div className="section-title-row"><h2>Tournaments</h2><span className="count-pill">{data?.tournaments.length ?? "—"}</span></div><p>Your competitions, all in one place.</p></div>
                <button className="text-button" onClick={() => handleNav("Tournaments")}>View all <ArrowRight size={14} /></button>
              </div>
              <div className="tournament-toolbar">
                <div className="filter-tabs" role="group" aria-label="Filter tournaments">
                  {["All tournaments", "In progress", "Upcoming"].map((filter) => (
                    <button className={activeFilter === filter ? "filter-active" : ""} key={filter} onClick={() => setActiveFilter(filter)}>{filter}</button>
                  ))}
                </div>
                <button className="filter-button" aria-label="Filter options" onClick={() => setNotice("Showing all tournament categories.")}><Filter size={15} /></button>
              </div>
              {loading ? <div className="empty-state">Loading tournaments…</div> : filteredTournaments.length ? (
                <div className="tournament-list">
                  {filteredTournaments.slice(0, 4).map((tournament, index) => (
                    <article className="tournament-item" key={tournament.id}>
                      <div className={`sport-icon sport-${index % 4}`}>{sports[tournament.sport] ?? "🏆"}</div>
                      <div className="tournament-info">
                        <div className="tournament-name-row"><h3>{tournament.name}</h3><span className={`status-pill ${tournament.status === "In progress" ? "status-live" : "status-upcoming"}`}><i />{tournament.status}</span></div>
                        <div className="tournament-meta"><span>{tournament.sport}</span><b>·</b><span>{tournament.venue}</span><b>·</b><span>{tournament.team_count} teams</span></div>
                      </div>
                      <div className="tournament-date"><span>{tournament.status === "In progress" ? "Started" : "Starts"}</span><strong>{formatDate(tournament.start_date)}</strong></div>
                      <button className="more-button" aria-label={`More options for ${tournament.name}`} onClick={() => setNotice(`${tournament.name} details selected.`)}><Ellipsis size={18} /></button>
                    </article>
                  ))}
                </div>
              ) : <div className="empty-state">No tournaments match this search.</div>}
              <button className="add-tournament" onClick={() => router.push("/manage")}><Plus size={16} /> Create a tournament</button>
            </section>

            <section className="panel matches-panel">
              <div className="section-heading">
                <div><div className="section-title-row"><h2>Match day</h2><span className="match-day-label"><span className="live-dot" /> TODAY</span></div><p>Scores and fixtures from your club.</p></div>
                <button className="text-button" onClick={() => handleNav("Fixtures & results")}>Schedule <ArrowRight size={14} /></button>
              </div>
              <div className="match-list">
                {loading ? <div className="empty-state">Loading matches…</div> : data?.matches.slice(0, 4).map((match) => {
                  const live = match.status === "Live";
                  return (
                    <article className="match-item" key={match.id}>
                      <div className="match-time"><strong>{live ? "LIVE" : new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(match.match_date))}</strong><span>{match.tournament_name}</span></div>
                      <div className="match-teams">
                        <div className="team-line"><span className="team-avatar team-purple">{initials(match.home_name)}</span><strong>{match.home_name}</strong></div>
                        <div className="team-line"><span className="team-avatar team-orange">{initials(match.away_name)}</span><strong>{match.away_name}</strong></div>
                      </div>
                      <div className={`match-score ${live ? "score-live" : ""}`}><strong>{match.home_score ?? "–"}</strong><strong>{match.away_score ?? "–"}</strong></div>
                    </article>
                  );
                })}
                {!loading && !data?.matches.length && <div className="empty-state">No fixtures scheduled yet.</div>}
              </div>
              <button className="match-footer" onClick={() => handleNav("Fixtures & results")}><CalendarDays size={15} /> Open match center <ArrowRight size={14} /></button>
            </section>
          </div>

          <section className="bottom-grid">
            <div className="insight-card">
              <div className="insight-icon"><Activity size={17} /></div>
              <div className="insight-content"><span className="insight-label">CLUB INSIGHT</span><strong>Your season is picking up pace</strong><p>Match participation is up <b>18%</b> compared to last month. Keep it going!</p></div>
              <div className="insight-trend"><ArrowUpRight size={16} />18%</div>
            </div>
            <div className="tip-card"><div className="tip-icon"><Shield size={16} /></div><div><strong>Everything in one place</strong><p>Keep fixtures, scores, and standings up to date for your teams.</p></div><button aria-label="More information" onClick={() => setNotice("Manage team access from Settings.")}><ArrowDownRight size={16} /></button></div>
          </section>

          <footer className="page-footer"><span>© 2025 Fieldhouse</span><span><a href="#" onClick={(event) => { event.preventDefault(); setNotice("Privacy information is available from your administrator."); }}>Privacy</a><a href="#" onClick={(event) => { event.preventDefault(); setNotice("Terms information is available from your administrator."); }}>Terms</a><span className="system-status"><i /> All systems operational</span></span></footer>
        </div>
      </section>
      {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={15} /></button></div>}
    </main>
  );
}

function StatCard({ label, value, icon, trend, positive = false, live = false }: { label: string; value?: number; icon: React.ReactNode; trend: string; positive?: boolean; live?: boolean }) {
  return (
    <article className="stat-card">
      <div className="stat-top"><span className="stat-icon">{icon}</span>{live && <span className="live-label"><i /> LIVE</span>}<button aria-label={`${label} details`}><Ellipsis size={18} /></button></div>
      <p>{label}</p>
      <div className="stat-bottom"><strong>{value ?? "—"}</strong><span className={positive ? "trend-positive" : live ? "trend-live" : "trend-neutral"}>{positive && <ArrowUpRight size={13} />}{live && <Clock3 size={13} />}{trend}</span></div>
    </article>
  );
}
