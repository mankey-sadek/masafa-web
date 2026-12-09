import type { Ticket, TicketDetail, TicketMessage } from "./support-view";

const now = Date.now();
const iso = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();
let tickets: TicketDetail[] = [
  {
    id: "00000000-0000-4000-8000-0000000000t1", number: 1042, accountId: "00000000-0000-4000-8000-0000000000c1", app: "CUSTOMER", category: "ORDER",
    subject: "الطلب وصل ناقص صنف", jobType: "order", jobId: "00000000-0000-4000-8000-0000000000o1", status: "OPEN", assignedTo: null, priority: "HIGH", orderNumber: 20431, orderId: "00000000-0000-4000-8000-0000000000o1",
    lastMessageAt: iso(5), createdAt: iso(12), resolvedAt: null,
    messages: [
      { id: 1, authorRole: "USER", authorId: "00000000-0000-4000-8000-0000000000c1", body: "طلبت ٢ شاورما ووصل واحد بس.", createdAt: iso(12) },
      { id: 2, authorRole: "USER", authorId: "00000000-0000-4000-8000-0000000000c1", body: "رقم الطلب ٢٠٤٣١", createdAt: iso(5) },
    ],
  },
  {
    id: "00000000-0000-4000-8000-0000000000t2", number: 1041, accountId: "00000000-0000-4000-8000-0000000000d2", app: "DRIVER", category: "PAYMENT",
    subject: "السحب متأخر", jobType: null, jobId: null, status: "PENDING_USER", assignedTo: "mock-admin", priority: "NORMAL",
    lastMessageAt: iso(60), createdAt: iso(180), resolvedAt: null,
    messages: [
      { id: 3, authorRole: "USER", authorId: "00000000-0000-4000-8000-0000000000d2", body: "طلبت سحب من يومين.", createdAt: iso(180) },
      { id: 4, authorRole: "AGENT", authorId: "mock-admin", body: "تم اعتماد الطلب وهيتحول خلال ٢٤ ساعة.", createdAt: iso(60) },
    ],
  },
];
const wait = () => new Promise((r) => setTimeout(r, 120));
const strip = ({ messages: _m, ...t }: TicketDetail): Ticket => t;

/** يحاكي /v1/admin/support/tickets (وضع NEXT_PUBLIC_USE_MOCKS=1) */
export const supportMocks = {
  async list(f: { status?: string; category?: string; app?: string; mine?: boolean; q?: string }, selfId: string) {
    await wait();
    const q = f.q?.trim();
    const items = tickets
      .filter((t) => (!f.status || t.status === f.status) && (!f.category || t.category === f.category) && (!f.app || t.app === f.app) && (!f.mine || t.assignedTo === selfId) && (!q || String(t.number).includes(q) || t.subject.includes(q)))
      .map(strip);
    return { items, nextCursor: null };
  },
  async get(id: string) {
    await wait();
    return tickets.find((t) => t.id === id)!;
  },
  async reply(id: string, body: string, selfId: string) {
    await wait();
    const msg: TicketMessage = { id: Date.now(), authorRole: "AGENT", authorId: selfId, body, createdAt: new Date().toISOString() };
    tickets = tickets.map((t) => (t.id === id ? { ...t, status: "PENDING_USER", assignedTo: t.assignedTo ?? selfId, lastMessageAt: msg.createdAt, messages: [...t.messages, msg] } : t));
    return msg;
  },
  async setStatus(id: string, status: "OPEN" | "RESOLVED" | "CLOSED") {
    await wait();
    tickets = tickets.map((t) => (t.id === id ? { ...t, status, resolvedAt: status === "OPEN" ? null : new Date().toISOString() } : t));
  },
  async setPriority(id: string, priority: "LOW" | "NORMAL" | "HIGH") {
    await wait();
    tickets = tickets.map((t) => (t.id === id ? { ...t, priority } : t));
  },
  async assign(id: string, selfId: string) {
    await wait();
    tickets = tickets.map((t) => (t.id === id ? { ...t, assignedTo: selfId } : t));
  },
};
