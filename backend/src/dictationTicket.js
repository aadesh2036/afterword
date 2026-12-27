import { randomUUID } from 'node:crypto';
import { Session } from './models.js';

// Browsers cannot send the Authorization header during a WebSocket upgrade.
// Exchange it for a short-lived, single-use subprotocol ticket.
const tickets = new Map();
export function issueTicket(req,res) {
  const ticket = 'dictate.' + randomUUID();
  tickets.set(ticket, req.sessionId);
  setTimeout(() => tickets.delete(ticket), 30000).unref();
  res.set('Cache-Control','no-store').json({ticket});
}
export async function redeemTicket(ticket) {
  const id = tickets.get(ticket);
  tickets.delete(ticket);
  return id ? Session.findOne({_id:id,expiresAt:{$gt:new Date()}}) : null;
}
