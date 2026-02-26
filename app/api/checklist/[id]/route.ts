import { db, ChecklistItem } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const id = parseInt(params.id);
    const { done } = await request.json();

    const result = await db.execute({
      sql: "UPDATE checklist_items SET done = ? WHERE id = ? RETURNING *",
      args: [done ? 1 : 0, id],
    });

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    return NextResponse.json(result.rows[0] as unknown as ChecklistItem);
  } catch (error) {
    console.error("Failed to update checklist item:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const id = parseInt(params.id);
    await db.execute({ sql: "DELETE FROM checklist_items WHERE id = ?", args: [id] });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
