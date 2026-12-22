// Keep the current tab and its action sequence when the home UI hot-reloads.
const token = localStorage.royalToken || crypto.randomUUID();
const tab = crypto.randomUUID();
localStorage.royalToken = token;
let serial = 0;

export async function api(op: string, body: Record<string, unknown> = {}) {
  const response = await fetch("/api/room", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, op, token, tab, serial: ++serial }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('방에 연결하지 못했어요.');
  return response.json();
}
