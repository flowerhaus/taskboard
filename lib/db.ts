import { createClient } from "@libsql/client";

export const db = createClient(
  process.env.TURSO_DATABASE_URL
    ? {
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      }
    : {
        url: "file:local.db",
      }
);

export type Task = {
  id: number;
  title: string;
  description: string | null;
  status: "todo" | "in_progress" | "done";
  assigned_to: string;
  created_by: string;
  deadline: string | null;
  created_at: string;
  updated_at: string;
};

export type ChecklistItem = {
  id: number;
  task_id: number;
  text: string;
  done: number;
  sort_order: number;
  created_at: string;
};

export type TaskNote = {
  id: number;
  task_id: number;
  text: string;
  created_at: string;
};

export type TaskWithDetails = Task & {
  checklist: ChecklistItem[];
  notes: TaskNote[];
};
