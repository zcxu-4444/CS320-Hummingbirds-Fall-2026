import { vi, expect } from "vitest";
export const ID = "00000000-0000-4000-8000-000000000001";
export const USER = "00000000-0000-4000-8000-000000000002";
export const OTHER = "00000000-0000-4000-8000-000000000003";
export const NOW = "2026-12-08T12:00:00.000Z";
export const FUTURE = "2026-12-09T12:00:00.000Z";
export const activity = {
  id: ID,
  host_id: USER,
  title: "Study",
  description: "",
  category: "study",
  custom_category: null,
  location_name: "Library",
  start_time: FUTURE,
  capacity: 10,
  is_private: false,
  created_at: NOW,
  status: "open",
};
export function db(...results: any[]) {
  const queries = results.map((result) => {
    const q: any = {};
    for (const method of [
      "select",
      "eq",
      "gte",
      "gt",
      "order",
      "limit",
      "or",
      "insert",
      "update",
      "delete",
    ])
      q[method] = vi.fn().mockReturnValue(q);
    q.single = vi.fn().mockResolvedValue(result);
    q.maybeSingle = vi.fn().mockResolvedValue(result);
    q.then = (resolve: any, reject: any) =>
      Promise.resolve(result).then(resolve, reject);
    return q;
  });
  const from = vi.fn();
  queries.forEach((q) => from.mockReturnValueOnce(q));
  return { supabase: { from }, user: { id: USER }, queries };
}
export function args(method = "GET", body?: unknown, id = ID, query = ""): any {
  return {
    request: new Request("http://localhost/api/activities" + query, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    params: { id },
  };
}
export async function check(response: Response, status: number, code?: string) {
  expect(response.status).toBe(status);
  const body = await response.json();
  if (code) expect(body.error.code).toBe(code);
  return body;
}
