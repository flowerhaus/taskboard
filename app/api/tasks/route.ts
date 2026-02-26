import { db, Task, ChecklistItem, TaskNote, TaskWithDetails } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const tasksResult = await db.execute(
      "SELECT * FROM tasks ORDER BY CASE status WHEN 'in_progress' THEN 0 WHEN 'todo' THEN 1 WHEN 'done' THEN 2 END, deadline ASC NULLS LAST, created_at DESC"
    );
    const tasks = tasksResult.rows as unknown as Task[];

    // Fetch all checklists and notes in batch
    const checklistResult = await db.execute("SELECT * FROM checklist_items ORDER BY sort_order, id");
    const notesResult = await db.execute("SELECT * FROM task_notes ORDER BY created_at DESC");

    const checklists = checklistResult.rows as unknown as ChecklistItem[];
    const notes = notesResult.rows as unknown as TaskNote[];

    // Group by task_id
    const checklistMap = new Map<number, ChecklistItem[]>();
    checklists.forEach((c) => {
      if (!checklistMap.has(c.task_id)) checklistMap.set(c.task_id, []);
      checklistMap.get(c.task_id)!.push(c);
    });

    const notesMap = new Map<number, TaskNote[]>();
    notes.forEach((n) => {
      if (!notesMap.has(n.task_id)) notesMap.set(n.task_id, []);
      notesMap.get(n.task_id)!.push(n);
    });

    const tasksWithDetails: TaskWithDetails[] = tasks.map((t) => ({
      ...t,
      checklist: checklistMap.get(t.id) || [],
      notes: notesMap.get(t.id) || [],
    }));

    return NextResponse.json(tasksWithDetails);
  } catch (error) {
    console.error("Failed to fetch tasks:", error);
    return NextResponse.json({ error: "Failed to fetch tasks" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, description, assigned_to, deadline } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const result = await db.execute({
      sql: `INSERT INTO tasks (title, description, assigned_to, deadline) VALUES (?, ?, ?, ?) RETURNING *`,
      args: [title.trim(), description?.trim() || null, assigned_to || "medarbejder", deadline || null],
    });

    const task = result.rows[0] as unknown as Task;
    return NextResponse.json({ ...task, checklist: [], notes: [] } as TaskWithDetails, { status: 201 });
  } catch (error) {
    console.error("Failed to create task:", error);
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  }
}
