import { db, Task } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { title, description, status, assigned_to, deadline } = body;
    const id = parseInt(params.id);

    // Build dynamic update query
    const updates: string[] = [];
    const args: any[] = [];

    if (title !== undefined) {
      updates.push("title = ?");
      args.push(title.trim());
    }
    if (description !== undefined) {
      updates.push("description = ?");
      args.push(description?.trim() || null);
    }
    if (status !== undefined) {
      updates.push("status = ?");
      args.push(status);
    }
    if (assigned_to !== undefined) {
      updates.push("assigned_to = ?");
      args.push(assigned_to);
    }
    if (deadline !== undefined) {
      updates.push("deadline = ?");
      args.push(deadline || null);
    }

    updates.push("updated_at = datetime('now')");
    args.push(id);

    const result = await db.execute({
      sql: `UPDATE tasks SET ${updates.join(", ")} WHERE id = ? RETURNING *`,
      args,
    });

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    return NextResponse.json(result.rows[0] as unknown as Task);
  } catch (error) {
    console.error("Failed to update task:", error);
    return NextResponse.json(
      { error: "Failed to update task" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = parseInt(params.id);
    const result = await db.execute({
      sql: "DELETE FROM tasks WHERE id = ? RETURNING id",
      args: [id],
    });

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete task:", error);
    return NextResponse.json(
      { error: "Failed to delete task" },
      { status: 500 }
    );
  }
}
