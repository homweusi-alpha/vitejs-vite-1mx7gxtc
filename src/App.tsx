import { useState, useEffect } from "react";
import "./App.css";

const REFERENCE_MONDAY = new Date(2026, 3, 14);

function getMondayOf(date) {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  d.setHours(0, 0, 0, 0);
  return d;
}

function getWeekIndex(date) {
  const diff = getMondayOf(date) - REFERENCE_MONDAY;
  return Math.round(diff / (7 * 24 * 60 * 60 * 1000));
}

function isKidHome(kidId, date) {
  const dow = date.getDay();
  const wi = getWeekIndex(date);
  const ourWeekend = wi % 2 === 1;
  const olderWed = wi % 2 === 0;
  if (kidId === "noble") {
    if (dow >= 1 && dow <= 5) return true;
    return ourWeekend;
  }
  if (dow === 1) return true;
  if (dow === 2) return olderWed;
  if (dow >= 3 && dow <= 5) return true;
  if (dow === 0 || dow === 6) return ourWeekend;
  return false;
}

function getWeekDays(anchor) {
  const monday = getMondayOf(anchor);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

const KIDS = [
  { id: "lyla", name: "Lyla", age: 14, color: "#E8A598", accent: "#C4736A", emoji: "🌸" },
  { id: "will",  name: "Will",  age: 11, color: "#7EB8D4", accent: "#4A8FAB", emoji: "⚡" },
  { id: "noble", name: "Noble", age: 9,  color: "#A8C97F", accent: "#6A9A42", emoji: "🦎" },
];

const DEFAULT_CHORES = {
  laila: [
    { id: "l1", name: "Make bed", category: "bedroom" },
    { id: "l2", name: "Clean bathroom sink & mirror", category: "bathroom" },
    { id: "l3", name: "Vacuum her room", category: "bedroom" },
    { id: "l4", name: "Unload dishwasher", category: "kitchen" },
    { id: "l5", name: "Wipe kitchen counters", category: "kitchen" },
  ],
  will: [
    { id: "w1", name: "Make bed", category: "bedroom" },
    { id: "w2", name: "Take out trash & recycling", category: "house" },
    { id: "w3", name: "Sweep kitchen floor", category: "kitchen" },
    { id: "w4", name: "Tidy living room", category: "house" },
    { id: "w5", name: "Feed pets", category: "pets" },
  ],
  noble: [
    { id: "n1", name: "Make bed", category: "bedroom" },
    { id: "n2", name: "Put away toys & backpack", category: "bedroom" },
    { id: "n3", name: "Help set the table", category: "kitchen" },
    { id: "n4", name: "Water plants", category: "house" },
    { id: "n5", name: "Wipe down bathroom counter", category: "bathroom" },
  ],
};

const ICONS = { bedroom: "🛏", bathroom: "🚿", kitchen: "🍽", house: "🏠", pets: "🐾", other: "✨" };

const dateKey = (d) => d.toISOString().split("T")[0];

export default function App() {
  const [today] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [chores, setChores] = useState(DEFAULT_CHORES);
  const [completions, setCompletions] = useState({});
  const [activeKidId, setActiveKidId] = useState("lyla");
  const [view, setView] = useState("today");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMsg, setAiMsg] = useState("");
  const [newChore, setNewChore] = useState("");
  const [adding, setAdding] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const c = localStorage.getItem("hm-chores");
      const x = localStorage.getItem("hm-completions");
      if (c) setChores(JSON.parse(c));
      if (x) setCompletions(JSON.parse(x));
    } catch {}
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) try { localStorage.setItem("hm-chores", JSON.stringify(chores)); } catch {}
  }, [chores, loaded]);

  useEffect(() => {
    if (loaded) try { localStorage.setItem("hm-completions", JSON.stringify(completions)); } catch {}
  }, [completions, loaded]);

  const weekDays = getWeekDays(selectedDate);
  const activeKid = KIDS.find(k => k.id === activeKidId);
  const activeKidHome = isKidHome(activeKidId, selectedDate);
  const activeChores = chores[activeKidId] || [];

  function compKey(kidId, date, choreId) { return `${kidId}_${dateKey(date)}_${choreId}`; }
  function isComplete(kidId, date, choreId) { return !!completions[compKey(kidId, date, choreId)]; }
  function toggle(kidId, date, choreId) {
    const k = compKey(kidId, date, choreId);
    setCompletions(prev => ({ ...prev, [k]: !prev[k] }));
  }

  function kidDayRate(kidId, date) {
    if (!isKidHome(kidId, date)) return null;
    const c = chores[kidId] || [];
    if (!c.length) return 0;
    return Math.round(c.filter(ch => isComplete(kidId, date, ch.id)).length / c.length * 100);
  }

  function houseRate() {
    const home = KIDS.filter(k => isKidHome(k.id, selectedDate));
    if (!home.length) return 0;
    const total = home.reduce((s, k) => s + (chores[k.id] || []).length, 0);
    const done = home.reduce((s, k) => s + (chores[k.id] || []).filter(ch => isComplete(k.id, selectedDate, ch.id)).length, 0);
    return total === 0 ? 0 : Math.round(done / total * 100);
  }

  function addChore() {
    if (!newChore.trim()) return;
    const id = `${activeKidId[0]}${Date.now()}`;
    setChores(prev => ({ ...prev, [activeKidId]: [...(prev[activeKidId] || []), { id, name: newChore.trim(), category: "other" }] }));
    setNewChore("");
    setAdding(false);
  }

  function removeChore(kidId, choreId) {
    setChores(prev => ({ ...prev, [kidId]: prev[kidId].filter(c => c.id !== choreId) }));
  }

  async function generateChores() {
    setAiLoading(true); setAiMsg("");
    const k = activeKid;
    const existing = activeChores.map(c => c.name).join(", ");
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 400,
          messages: [{ role: "user", content: `Suggest 4 age-appropriate daily household chores for ${k.name}, age ${k.age}. ${existing ? `They already have: ${existing}. Suggest different ones.` : ""} Return ONLY a JSON array of objects: [{"name":"Make bed","category":"bedroom"}]. Categories: bedroom,bathroom,kitchen,house,pets,other. No markdown.` }]
        })
      });
      const data = await res.json();
      const suggestions = JSON.parse(data.content[0].text.replace(/```json|```/g, "").trim());
      setChores(prev => ({ ...prev, [activeKidId]: [...(prev[activeKidId] || []), ...suggestions.map((s, i) => ({ id: `ai_${Date.now()}_${i}`, ...s }))] }));
      setAiMsg(`Added ${suggestions.length} chores for ${k.name}!`);
    } catch { setAiMsg("Couldn't generate chores right now."); }
    setAiLoading(false);
    setTimeout(() => setAiMsg(""), 4000);
  }

  async function encourage() {
    setAiLoading(true); setAiMsg("");
    const rate = kidDayRate(activeKidId, selectedDate);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 150,
          messages: [{ role: "user", content: `Write one short warm encouraging sentence for ${activeKid.name} (age ${activeKid.age}) who completed ${rate}% of their chores today. Fun and genuine, not over the top.` }]
        })
      });
      const data = await res.json();
      setAiMsg(data.content[0].text);
    } catch { setAiMsg(`${activeKid.name} is doing great!`); }
    setAiLoading(false);
    setTimeout(() => setAiMsg(""), 6000);
  }

  const activeRate = kidDayRate(activeKidId, selectedDate);
  const homeKids = KIDS.filter(k => isKidHome(k.id, selectedDate));

  if (!loaded) return <div className="loading">Loading your home...</div>;

  return (
    <div className="app">
      <div className="header">
        <div>
          <div className="logo">Home <span className="logo-accent">Manager</span></div>
          <div className="subtext">{selectedDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="house-rate">{houseRate()}%</div>
          <div className="subtext">House Progress</div>
        </div>
      </div>

      <div className="date-nav">
        {weekDays.map(d => {
          const isSel = dateKey(d) === dateKey(selectedDate);
          const isToday = dateKey(d) === dateKey(today);
          return (
            <div key={dateKey(d)} className={`day-cell ${isSel ? "day-sel" : ""} ${isToday && !isSel ? "day-today" : ""}`} onClick={() => setSelectedDate(d)}>
              <div className="day-label">{d.toLocaleDateString("en-US", { weekday: "short" })}</div>
              <div className="day-num">{d.getDate()}</div>
              <div className="day-dots">
                {KIDS.map(k => <div key={k.id} className="dot" style={{ background: isKidHome(k.id, d) ? (isSel ? "#2C2416" : k.color) : "transparent", border: isKidHome(k.id, d) ? "none" : `1px solid ${isSel ? "#2C241655" : "#ffffff33"}` }} />)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="who-home">
        <span className="subtext" style={{ textTransform: "uppercase", letterSpacing: "0.1em" }}>Home today:</span>
        {KIDS.map(k => (
          <span key={k.id} className="kid-badge" style={{ background: isKidHome(k.id, selectedDate) ? k.color + "33" : "#E8E0D0", color: isKidHome(k.id, selectedDate) ? k.accent : "#B0A898", border: `1px solid ${isKidHome(k.id, selectedDate) ? k.color + "66" : "#D8D0C0"}`, textDecoration: isKidHome(k.id, selectedDate) ? "none" : "line-through" }}>
            {k.emoji} {k.name}
          </span>
        ))}
        {homeKids.length === 0 && <span className="subtext" style={{ fontStyle: "italic" }}>No kids home today</span>}
      </div>

      <div className="tabs">
        {[["today", "Daily Chores"], ["week", "Week View"], ["google", "Google Home"]].map(([v, label]) => (
          <button key={v} className={`tab ${view === v ? "tab-active" : ""}`} onClick={() => setView(v)}>{label}</button>
        ))}
      </div>

      {(aiLoading || aiMsg) && (
        <div className="ai-msg">{aiLoading ? <span className="pulse">Thinking...</span> : aiMsg}</div>
      )}

      <div className="main fade-in">

        {view === "today" && (
          <div>
            <div className="kid-tabs">
              {KIDS.map(k => {
                const rate = kidDayRate(k.id, selectedDate);
                const home = isKidHome(k.id, selectedDate);
                return (
                  <button key={k.id} className={`kid-tab ${activeKidId === k.id ? "kid-tab-active" : ""}`}
                    style={{ borderColor: activeKidId === k.id ? k.color : "#E8E0D0", background: activeKidId === k.id ? k.color + "22" : "white", opacity: home ? 1 : 0.45 }}
                    onClick={() => setActiveKidId(k.id)}>
                    <div style={{ fontSize: "18px" }}>{k.emoji}</div>
                    <div className="kid-tab-name">{k.name}</div>
                    {home && rate !== null ? <div style={{ fontSize: "10px", color: k.accent }}>{rate}%</div> : <div className="subtext" style={{ fontSize: "9px" }}>away</div>}
                  </button>
                );
              })}
            </div>

            {!activeKidHome ? (
              <div className="away-msg">
                <div style={{ fontSize: "36px" }}>{activeKid.emoji}</div>
                <div className="away-name">{activeKid.name} is away today</div>
                <div className="subtext">See you soon!</div>
              </div>
            ) : (
              <div>
                <div className="progress-header">
                  <span className="section-title">{activeKid.name}'s chores</span>
                  <span style={{ color: activeKid.accent, fontWeight: 600, fontSize: "13px" }}>{activeRate}% done</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${activeRate}%`, background: `linear-gradient(90deg, ${activeKid.color}, ${activeKid.accent})` }} />
                </div>

                {activeChores.map(chore => {
                  const done = isComplete(activeKidId, selectedDate, chore.id);
                  return (
                    <div key={chore.id} className="chore-row" style={{ background: done ? activeKid.color + "18" : "white", border: `1px solid ${done ? activeKid.color + "55" : "#E8E0D0"}` }} onClick={() => toggle(activeKidId, selectedDate, chore.id)}>
                      <div className="chore-check" style={{ borderColor: done ? activeKid.accent : "#D4C9B0", background: done ? activeKid.accent : "transparent" }}>
                        {done && <span style={{ color: "white", fontSize: "12px" }}>✓</span>}
                      </div>
                      <span className="chore-name" style={{ textDecoration: done ? "line-through" : "none", color: done ? "#9A8F7A" : "#2C2416" }}>
                        {ICONS[chore.category] || "✨"} {chore.name}
                      </span>
                      <button className="remove-btn" onClick={e => { e.stopPropagation(); removeChore(activeKidId, chore.id); }}>×</button>
                    </div>
                  );
                })}

                {adding ? (
                  <div className="add-row">
                    <input value={newChore} onChange={e => setNewChore(e.target.value)} onKeyDown={e => e.key === "Enter" && addChore()} placeholder="Chore name..." autoFocus className="add-input" />
                    <button onClick={addChore} className="btn-primary" style={{ background: activeKid.accent }}>Add</button>
                    <button onClick={() => setAdding(false)} className="btn-secondary">Cancel</button>
                  </div>
                ) : (
                  <div className="action-row">
                    <button onClick={() => setAdding(true)} className="btn-ghost" style={{ borderColor: activeKid.color, color: activeKid.accent }}>+ Add chore</button>
                    <button onClick={generateChores} disabled={aiLoading} className="btn-ai">✨ AI suggest</button>
                    <button onClick={encourage} disabled={aiLoading} className="btn-ai">💬 Encourage</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {view === "week" && (
          <div>
            <div className="section-title" style={{ marginBottom: "14px", fontStyle: "italic", color: "#6B4F2A" }}>
              Week of {weekDays[0].toLocaleDateString("en-US", { month: "long", day: "numeric" })}
            </div>
            {KIDS.map(k => (
              <div key={k.id} className="week-card">
                <div className="week-card-header" style={{ background: k.color + "22" }}>
                  <span style={{ fontSize: "18px" }}>{k.emoji}</span>
                  <span className="section-title">{k.name}</span>
                  <span className="subtext">age {k.age}</span>
                </div>
                <div className="week-grid">
                  {weekDays.map(d => {
                    const home = isKidHome(k.id, d);
                    const rate = kidDayRate(k.id, d);
                    const isSel = dateKey(d) === dateKey(selectedDate);
                    return (
                      <div key={dateKey(d)} className="week-cell" style={{ background: isSel ? k.color + "22" : "transparent", opacity: home ? 1 : 0.35, cursor: home ? "pointer" : "default" }}
                        onClick={() => { if (home) { setSelectedDate(d); setActiveKidId(k.id); setView("today"); } }}>
                        <div className="day-label">{d.toLocaleDateString("en-US", { weekday: "short" })}</div>
                        <div style={{ fontSize: "13px", margin: "3px 0" }}>{d.getDate()}</div>
                        {home ? (
                          <div className="ring" style={{ background: rate === 100 ? k.accent : rate > 0 ? `conic-gradient(${k.accent} ${rate * 3.6}deg, #E8E0D0 0deg)` : "#E8E0D0" }}>
                            {rate === 100 && <span style={{ color: "white", fontSize: "11px" }}>✓</span>}
                            {rate > 0 && rate < 100 && <span className="ring-inner" style={{ color: k.accent }}>{rate}%</span>}
                          </div>
                        ) : <div className="subtext" style={{ fontSize: "9px", marginTop: "6px" }}>away</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {view === "google" && (
          <div>
            <div className="card" style={{ marginBottom: "16px" }}>
              <div className="section-title" style={{ marginBottom: "6px" }}>🏠 Google Home Integration</div>
              <div className="body-text">Connect this app to your Google Home devices so your wife can hear chore reminders through the speakers, and the kids can check in with their voice.</div>
            </div>
            <div className="card" style={{ background: "#FFFBF4", border: "1px solid #E8D4A8", marginBottom: "12px" }}>
              <div className="label" style={{ marginBottom: "10px" }}>Setup Steps</div>
              {[
                ["1", "Google Cloud Console", "Create a project at console.cloud.google.com and enable the Google Home API"],
                ["2", "OAuth Credentials", "Set up OAuth 2.0 credentials so the app can talk to your Home devices"],
                ["3", "Google Home SDK", "Register your app in the Google Home Developer Console and link your home"],
                ["4", "Paste credentials below", "Add your Client ID and Client Secret to connect"],
              ].map(([n, title, desc]) => (
                <div key={n} className="step-row">
                  <div className="step-num">{n}</div>
                  <div>
                    <div className="step-title">{title}</div>
                    <div className="body-text">{desc}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="card">
              <div className="label" style={{ marginBottom: "12px" }}>Credentials</div>
              {["Google Client ID", "Google Client Secret"].map(label => (
                <div key={label} style={{ marginBottom: "10px" }}>
                  <div className="label" style={{ marginBottom: "4px" }}>{label}</div>
                  <input placeholder={`Paste your ${label}...`} className="cred-input" />
                </div>
              ))}
              <button className="connect-btn">Connect to Google Home</button>
              <div className="subtext" style={{ textAlign: "center", marginTop: "8px", fontStyle: "italic" }}>Once connected, chore reminders will announce on your home speakers</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}