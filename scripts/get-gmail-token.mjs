// One-time helper to generate a Gmail OAuth refresh token.
// Run locally: node scripts/get-gmail-token.mjs
// 1. Set GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET in .env.local first
// 2. This prints a URL — open it, sign in as chempack2@gmail.com, approve
// 3. Paste the code shown on the redirect page back into the terminal
// 4. The refresh token is printed — paste into .env.local as GMAIL_REFRESH_TOKEN

import { google } from "googleapis";
import readline from "readline";
import fs from "fs";

// Load .env.local
try {
  const env = fs.readFileSync(".env.local", "utf8");
  env.split("\n").forEach(l => {
    const m = l.match(/^([A-Z_]+)=(.*)$/);
    if (m) process.env[m[1]] = m[2];
  });
} catch (e) {}

const oauth2 = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  "urn:ietf:wg:oauth:2.0:oob"  // out-of-band redirect (manual code copy)
);

const url = oauth2.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: ["https://www.googleapis.com/auth/gmail.readonly"]
});

console.log("\n1) Open this URL in your browser and sign in as chempack2@gmail.com:\n");
console.log(url);
console.log("\n2) Approve, then copy the code shown.\n");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question("Paste the code here: ", async (code) => {
  rl.close();
  try {
    const { tokens } = await oauth2.getToken(code.trim());
    console.log("\n=== SUCCESS ===");
    console.log("Add this to .env.local and Vercel env vars:\n");
    console.log("GMAIL_REFRESH_TOKEN=" + tokens.refresh_token);
    console.log("");
  } catch (e) {
    console.error("Failed:", e.message);
  }
});
