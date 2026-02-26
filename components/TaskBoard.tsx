"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { TaskWithDetails, ChecklistItem, TaskNote } from "@/lib/db";

type TaskStatus = "todo" | "in_progress" | "done";
type ViewMode = "today" | "all";

const STATUS_CONFIG = {
  todo: { label: "To Do", icon: "○" },
  in_progress: { label: "I gang", icon: "◉" },
  done: { label: "Færdig", icon: "✓" },
} as const;

const COL_CONFIG = {
  in_progress: { color: "var(--status-progress)", bg: "var(--status-progress-bg)" },
  todo: { color: "var(--status-todo)", bg: "var(--status-todo-bg)" },
  done: { color: "var(--status-done)", bg: "var(--status-done-bg)" },
};

type PendingDelete = { task: TaskWithDetails; seconds: number };

export default function TaskBoard() {
  const [tasks, setTasks] = useState<TaskWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<ViewMode>("today");
  const [expandedTasks, setExpandedTasks] = useState<Set<number>>(new Set());
  const [addingChecklistTo, setAddingChecklistTo] = useState<number | null>(null);
  const [pendingDeletes, setPendingDeletes] = useState<Map<number, PendingDelete>>(new Map());
  const [activeRecording, setActiveRecording] = useState<number | null>(null);
  const [form, setForm] = useState({ title: "", description: "", assigned_to: "medarbejder", deadline: "" });

  const deleteTimers = useRef<Map<number, NodeJS.Timeout>>(new Map());
  const recognitionRef = useRef<any>(null);

  // ── Speech Recognition setup ──
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) {
      const r = new SR();
      r.lang = "da-DK";
      r.continuous = false;
      r.interimResults = false;
      recognitionRef.current = r;
    }
    return () => {
      deleteTimers.current.forEach(clearInterval);
    };
  }, []);

  // ── Fetch ──
  const fetchTasks = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks");
      if (res.ok) setTasks(await res.json());
    } catch (err) {
      console.error("Failed to fetch:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    const interval = setInterval(fetchTasks, 30000);
    return () => clearInterval(interval);
  }, [fetchTasks]);

  // ── Task actions ──
  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setForm({ title: "", description: "", assigned_to: "medarbejder", deadline: "" });
        setShowForm(false);
        await fetchTasks();
      }
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id: number, status: TaskStatus) => {
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    } catch (err) {
      console.error(err);
    }
  };

  const deleteTask = (id: number) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    setTasks((prev) => prev.filter((t) => t.id !== id));

    let seconds = 10;
    const pd = new Map(pendingDeletes);
    pd.set(id, { task, seconds });
    setPendingDeletes(pd);

    const timer = setInterval(() => {
      setPendingDeletes((prev) => {
        const next = new Map(prev);
        const entry = next.get(id);
        if (!entry) { clearInterval(timer); return next; }
        entry.seconds--;
        if (entry.seconds <= 0) {
          clearInterval(timer);
          next.delete(id);
          // Actually delete from server
          fetch(`/api/tasks/${id}`, { method: "DELETE" }).catch(console.error);
        }
        return next;
      });
    }, 1000);

    deleteTimers.current.set(id, timer);
  };

  const undoDelete = (id: number) => {
    const entry = pendingDeletes.get(id);
    if (!entry) return;
    const timer = deleteTimers.current.get(id);
    if (timer) clearInterval(timer);
    deleteTimers.current.delete(id);

    setTasks((prev) => [...prev, entry.task].sort((a, b) => a.id - b.id));
    setPendingDeletes((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  };

  // ── Checklist ──
  const addChecklistItem = async (taskId: number, text: string) => {
    if (!text.trim()) return;
    try {
      const res = await fetch(`/api/tasks/${taskId}/checklist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        const item = await res.json();
        setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, checklist: [...t.checklist, item] } : t));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleChecklistItem = async (itemId: number, taskId: number, done: boolean) => {
    try {
      const res = await fetch(`/api/checklist/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !done }),
      });
      if (res.ok) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, checklist: t.checklist.map((c) => (c.id === itemId ? { ...c, done: done ? 0 : 1 } : c)) }
              : t
          )
        );
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Notes ──
  const addNote = async (taskId: number, text: string) => {
    if (!text.trim()) return;
    try {
      const res = await fetch(`/api/tasks/${taskId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        const note = await res.json();
        setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, notes: [note, ...t.notes] } : t));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ── Voice ──
  const startVoice = (taskId: number) => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      alert("Din browser understøtter ikke stemmegenkendelse. Prøv Chrome.");
      return;
    }
    if (activeRecording === taskId) {
      recognition.stop();
      setActiveRecording(null);
      return;
    }
    setActiveRecording(taskId);

    recognition.onresult = (e: any) => {
      const text = e.results[0][0].transcript;
      const input = document.getElementById(`note-input-${taskId}`) as HTMLInputElement;
      if (input) {
        input.value = (input.value ? input.value + " " : "") + text;
        input.focus();
      }
      setActiveRecording(null);
    };
    recognition.onerror = () => setActiveRecording(null);
    recognition.onend = () => setActiveRecording(null);
    recognition.start();
  };

  // ── Helpers ──
  const toggleExpand = (id: number) => {
    setExpandedTasks((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const getDeadlineClass = (deadline: string | null) => {
    if (!deadline) return "";
    const days = (new Date(deadline).getTime() - Date.now()) / 864e5;
    return days < 0 ? "overdue" : days <= 2 ? "soon" : "";
  };

  const fmtDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString("da-DK", { day: "numeric", month: "short", year: "numeric" }) : "";

  const fmtTime = (t: string) => {
    const d = new Date(t);
    return d.toLocaleDateString("da-DK", { day: "numeric", month: "short" }) + " kl. " +
      d.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" });
  };

  const getTodayTasks = () =>
    tasks.filter((t) => {
      if (t.status === "done") return false;
      if (t.status === "in_progress") return true;
      if (t.deadline) return (new Date(t.deadline).getTime() - Date.now()) / 864e5 <= 3;
      return false;
    });

  const statusClass = (current: string, btn: string) => {
    if (current !== btn) return "";
    return btn === "todo" ? "active-todo" : btn === "in_progress" ? "active-progress" : "active-done";
  };

  // ── Task Card ──
  const TaskCard = ({ task: t }: { task: TaskWithDetails }) => {
    const expanded = expandedTasks.has(t.id);
    const checkDone = t.checklist.filter((c) => c.done).length;
    const checkTotal = t.checklist.length;
    const checkPct = checkTotal > 0 ? (checkDone / checkTotal) * 100 : 0;
    const isRecording = activeRecording === t.id;

    return (
      <div className={`task-card ${t.status === "done" ? "done" : ""}`}>
        <div className="task-card-inner">
          <div className="task-title">{t.title}</div>
          {t.description && <div className="task-description">{t.description}</div>}

          <div className="status-selector">
            {(["todo", "in_progress", "done"] as const).map((s) => (
              <button key={s} className={`status-btn ${statusClass(t.status, s)}`} onClick={() => updateStatus(t.id, s)}>
                {STATUS_CONFIG[s].icon}&ensp;{STATUS_CONFIG[s].label}
              </button>
            ))}
          </div>

          {checkTotal > 0 && (
            <div>
              <div className="checklist-progress">{checkDone} af {checkTotal} delmål</div>
              <div className="checklist-progress-bar"><div className="checklist-progress-fill" style={{ width: `${checkPct}%` }} /></div>
            </div>
          )}

          <button className="task-expand-btn" onClick={() => toggleExpand(t.id)}>
            {expanded ? "▾ Skjul detaljer" : "▸ Vis detaljer"}
            {checkTotal > 0 ? ` (${checkDone}/${checkTotal} delmål)` : ""}
            {t.notes.length > 0 ? ` · ${t.notes.length} noter` : ""}
          </button>

          {expanded && (
            <>
              {/* Checklist */}
              <div className="checklist">
                {t.checklist.map((c) => (
                  <div key={c.id} className={`checklist-item ${c.done ? "checked" : ""}`} onClick={() => toggleChecklistItem(c.id, t.id, !!c.done)}>
                    <div className="checklist-checkbox">{c.done ? "✓" : ""}</div>
                    <span className="checklist-text">{c.text}</span>
                  </div>
                ))}

                {addingChecklistTo === t.id ? (
                  <div className="checklist-input-row">
                    <input
                      type="text" id={`checklist-input-${t.id}`} placeholder="Nyt delmål..."
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const input = e.target as HTMLInputElement;
                          addChecklistItem(t.id, input.value);
                          input.value = "";
                        }
                      }}
                    />
                    <button className="btn btn-primary" style={{ padding: "10px 20px" }}
                      onClick={() => {
                        const input = document.getElementById(`checklist-input-${t.id}`) as HTMLInputElement;
                        if (input) { addChecklistItem(t.id, input.value); input.value = ""; input.focus(); }
                      }}>+</button>
                  </div>
                ) : (
                  <button className="add-checklist-btn" onClick={() => setAddingChecklistTo(t.id)}>+ Tilføj delmål</button>
                )}
              </div>

              {/* Notes */}
              <div className="notes-section">
                <div className="notes-header">📝 Logbog</div>
                {t.notes.length > 0 ? (
                  <div className="notes-list">
                    {t.notes.map((n) => (
                      <div key={n.id} className="note-item">
                        <div className="note-time">{fmtTime(n.created_at)}</div>
                        <div className="note-text">{n.text}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 12 }}>Ingen noter endnu</div>
                )}

                <div className="note-input-row">
                  <input type="text" id={`note-input-${t.id}`} placeholder="Skriv en note..."
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const input = e.target as HTMLInputElement;
                        addNote(t.id, input.value);
                        input.value = "";
                      }
                    }}
                  />
                  <button className={`voice-btn ${isRecording ? "recording" : ""}`} onClick={() => startVoice(t.id)}>
                    🎤
                    <span className="voice-btn-label">{isRecording ? "Lytter..." : "Indtal"}</span>
                  </button>
                  <button className="note-add-btn" onClick={() => {
                    const input = document.getElementById(`note-input-${t.id}`) as HTMLInputElement;
                    if (input) { addNote(t.id, input.value); input.value = ""; }
                  }}>Gem</button>
                </div>
              </div>
            </>
          )}

          <div className="task-meta">
            <span className="task-badge">👤 {t.assigned_to}</span>
            {t.deadline && <span className={`task-badge badge-deadline ${getDeadlineClass(t.deadline)}`}>📅 {fmtDate(t.deadline)}</span>}
            <button className="delete-btn" onClick={() => deleteTask(t.id)}>🗑 Slet</button>
          </div>
        </div>
      </div>
    );
  };

  // ── Main render ──
  if (loading) {
    return <div className="app-container"><div className="loading"><div className="spinner" /><span>Henter opgaver...</span></div></div>;
  }

  const todayTasks = getTodayTasks();
  const grouped = { in_progress: tasks.filter((t) => t.status === "in_progress"), todo: tasks.filter((t) => t.status === "todo"), done: tasks.filter((t) => t.status === "done") };
  const now = new Date();
  const dateStr = now.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="app-container">
      <header className="header">
        <div className="header-top">
          <div>
            <h1>Task<span>board</span></h1>
            <p>Hold styr på opgaverne</p>
          </div>
          <button className="new-task-toggle" onClick={() => setShowForm(!showForm)}>
            {showForm ? "✕\u2002Luk" : "+\u2002Ny opgave"}
          </button>
        </div>
        <div className="stats">
          <div className="stat"><span className="stat-dot" style={{ background: "var(--status-todo)" }} /><span className="stat-count">{grouped.todo.length}</span> To do</div>
          <div className="stat"><span className="stat-dot" style={{ background: "var(--status-progress)" }} /><span className="stat-count">{grouped.in_progress.length}</span> I gang</div>
          <div className="stat"><span className="stat-dot" style={{ background: "var(--status-done)" }} /><span className="stat-count">{grouped.done.length}</span> Færdig</div>
        </div>
      </header>

      {showForm && (
        <form className="new-task-form" onSubmit={createTask}>
          <div className="form-row"><div className="form-group"><label>Opgave *</label><input type="text" placeholder="Hvad skal laves?" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus /></div></div>
          <div className="form-row"><div className="form-group"><label>Beskrivelse</label><textarea placeholder="Yderligere detaljer eller noter..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div></div>
          <div className="form-row">
            <div className="form-group"><label>Tildelt til</label><select value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}><option value="medarbejder">Medarbejder</option><option value="jeppe">Jeppe</option></select></div>
            <div className="form-group"><label>Deadline</label><input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Annuller</button>
            <button type="submit" className="btn btn-primary" disabled={!form.title.trim() || saving}>{saving ? "Opretter..." : "Opret opgave"}</button>
          </div>
        </form>
      )}

      <div className="view-tabs">
        <button className={`view-tab ${view === "today" ? "active" : ""}`} onClick={() => setView("today")}>☀️&ensp;I dag <span className="tab-count">{todayTasks.length}</span></button>
        <button className={`view-tab ${view === "all" ? "active" : ""}`} onClick={() => setView("all")}>📋&ensp;Alle opgaver <span className="tab-count">{tasks.length}</span></button>
      </div>

      {view === "today" ? (
        <>
          <div className="today-banner">
            <h2>☀️ {dateStr.charAt(0).toUpperCase() + dateStr.slice(1)}</h2>
            <p>{todayTasks.length > 0 ? `Du har ${todayTasks.length} opgave${todayTasks.length > 1 ? "r" : ""} der kræver opmærksomhed` : "Ingen presserende opgaver i dag — godt arbejde!"}</p>
          </div>
          {todayTasks.length > 0 ? todayTasks.map((t) => <TaskCard key={t.id} task={t} />) : (
            <div className="empty-state"><div className="empty-state-icon">🎉</div><h3>Alt er under kontrol</h3><p>Skift til &quot;Alle opgaver&quot; for det fulde overblik</p></div>
          )}
        </>
      ) : (
        tasks.length === 0 ? (
          <div className="empty-state"><div className="empty-state-icon">📋</div><h3>Ingen opgaver endnu</h3><p>Klik &quot;+ Ny opgave&quot; for at komme i gang</p></div>
        ) : (
          <div className="task-columns">
            {(["in_progress", "todo", "done"] as const).map((status) => {
              const items = grouped[status];
              if (!items.length) return null;
              const c = COL_CONFIG[status];
              return (
                <section key={status}>
                  <div className="column-header">
                    <span className="column-icon" style={{ background: c.bg, color: c.color }}>{STATUS_CONFIG[status].icon}</span>
                    <span className="column-title">{STATUS_CONFIG[status].label}</span>
                    <span className="column-count">{items.length}</span>
                  </div>
                  {items.map((t) => <TaskCard key={t.id} task={t} />)}
                </section>
              );
            })}
          </div>
        )
      )}

      {/* Undo toasts */}
      {pendingDeletes.size > 0 && (
        <div className="toast-container">
          {Array.from(pendingDeletes.entries()).map(([id, pd]) => (
            <div key={id} className="toast">
              <span className="toast-text">🗑 &quot;{pd.task.title}&quot; slettet</span>
              <span className="toast-timer">{pd.seconds}s</span>
              <button className="toast-undo" onClick={() => undoDelete(id)}>Fortryd</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
