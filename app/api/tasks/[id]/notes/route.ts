import { db, TaskNote } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const taskId = parseInt(params.id);
    const { text } = await request.json();

    if (!text?.trim()) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const result = await db.execute({
      sql: "INSERT INTO task_notes (task_id, text) VALUES (?, ?) RETURNING *",
      args: [taskId, text.trim()],
    });

    return NextResponse.json(result.rows[0] as unknown as TaskNote, { status: 201 });
  } catch (error) {
    console.error("Failed to create note:", error);
    return NextResponse.json({ error: "Failed to create note" }, { status: 500 });
  }
}
