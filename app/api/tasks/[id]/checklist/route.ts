import { db, ChecklistItem } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const taskId = parseInt(params.id);
    const { text } = await request.json();

    if (!text?.trim()) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const result = await db.execute({
      sql: "INSERT INTO checklist_items (task_id, text) VALUES (?, ?) RETURNING *",
      args: [taskId, text.trim()],
    });

    return NextResponse.json(result.rows[0] as unknown as ChecklistItem, { status: 201 });
  } catch (error) {
    console.error("Failed to create checklist item:", error);
    return NextResponse.json({ error: "Failed to create checklist item" }, { status: 500 });
  }
}
