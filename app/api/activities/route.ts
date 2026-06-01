import { NextResponse } from "next/server";
import { listActivities, addActivity, removeActivity } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const activities = await listActivities();
  return NextResponse.json({ activities });
}

export async function POST(req: Request) {
  const { text, description } = await req
    .json()
    .catch(() => ({ text: "", description: "" }));
  const clean = typeof text === "string" ? text.trim().slice(0, 80) : "";
  const cleanDescription =
    typeof description === "string" ? description.trim().slice(0, 200) : "";
  if (!clean) {
    return NextResponse.json({ error: "Activity name required" }, { status: 400 });
  }
  const activity = await addActivity(clean, cleanDescription);
  return NextResponse.json({ activity });
}

export async function DELETE(req: Request) {
  const { id } = await req.json().catch(() => ({ id: "" }));
  if (!id || typeof id !== "string") {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  await removeActivity(id);
  return NextResponse.json({ ok: true });
}
