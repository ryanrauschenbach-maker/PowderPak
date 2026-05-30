// /api/gmail — server-side Gmail proxy
// Replaces window.cowork.callMcpTool from the Cowork dashboards.
// Accepts the same args (query, pageSize) and returns the same shape ({ threads: [...] }).
// Auth: requires NextAuth session (allowed emails only).
import { google } from "googleapis";
import { getServerSession } from "next-auth";
import { authOptions } from "./auth/[...nextauth]";

let gmailClient = null;

function getGmail() {
  if (gmailClient) return gmailClient;
  const oauth2 = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauth2.setCredentials({ refresh_token: process.env.GMAIL_REFRESH_TOKEN });
  gmailClient = google.gmail({ version: "v1", auth: oauth2 });
  return gmailClient;
}

export default async function handler(req, res) {
  // Auth gate
  const session = await getServerSession(req, res, authOptions);
  if (!session) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const { query, pageSize, threadId, action } = req.method === "POST" ? req.body : req.query;
  const gmail = getGmail();

  try {
    // get_thread style call
    if (action === "get_thread" || threadId) {
      const resp = await gmail.users.threads.get({
        userId: "me",
        id: threadId,
        format: "full"
      });
      const thread = resp.data;
      return res.json({
        id: thread.id,
        messages: (thread.messages || []).map(m => {
          const headers = (m.payload?.headers || []).reduce((acc, h) => { acc[h.name.toLowerCase()] = h.value; return acc; }, {});
          return {
            id: m.id,
            date: headers.date ? new Date(headers.date).toISOString() : null,
            sender: headers.from || "",
            subject: headers.subject || "",
            snippet: m.snippet || "",
            labelIds: m.labelIds || [],
            toRecipients: (headers.to || "").split(",").map(s => s.trim()).filter(Boolean)
          };
        })
      });
    }

    // search_threads style call (default)
    const resp = await gmail.users.threads.list({
      userId: "me",
      q: query || "",
      maxResults: Math.min(Number(pageSize) || 25, 50)
    });
    const threadStubs = resp.data.threads || [];
    // Fetch first message of each thread (METADATA only, fast)
    const threads = await Promise.all(threadStubs.map(async (t) => {
      try {
        const detail = await gmail.users.threads.get({
          userId: "me",
          id: t.id,
          format: "metadata",
          metadataHeaders: ["From", "To", "Subject", "Date", "Cc"]
        });
        const msgs = detail.data.messages || [];
        return {
          id: t.id,
          messages: msgs.slice(0, 1).map(m => {
            const headers = (m.payload?.headers || []).reduce((acc, h) => { acc[h.name.toLowerCase()] = h.value; return acc; }, {});
            return {
              id: m.id,
              date: headers.date ? new Date(headers.date).toISOString() : null,
              sender: headers.from || "",
              subject: headers.subject || "",
              snippet: m.snippet || "",
              labelIds: m.labelIds || [],
              toRecipients: (headers.to || "").split(",").map(s => s.trim()).filter(Boolean)
            };
          })
        };
      } catch (e) {
        return { id: t.id, messages: [] };
      }
    }));
    return res.json({ threads });
  } catch (err) {
    console.error("Gmail API error:", err);
    return res.status(500).json({ error: err.message || "Gmail API error" });
  }
}

export const config = {
  api: { bodyParser: { sizeLimit: "1mb" } }
};
