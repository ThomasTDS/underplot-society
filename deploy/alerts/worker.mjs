// Cloudflare Worker that emails security alerts to the project mailbox (free:
// Workers and Email Routing). Deployed by deploy_worker.py.
//
// - POST /alert, with the shared secret: a server's alert (security_alerts.py).
// - Every hour: Cloudflare's WAF events of the last hour, mailed when they pass
//   WAF_HOURLY_THRESHOLD.
//
// Bindings: MAILER (send_email, fixed to the verified mailbox), ALERT_TO, ALERT_FROM,
// ZONE_ID, WAF_HOURLY_THRESHOLD; secrets ALERT_SECRET and ANALYTICS_TOKEN (a
// read-only token: Zone Analytics Read).
import { EmailMessage } from "cloudflare:email";
import { authorized, parseAlert, rawEmail, wafAlert, wafQuery, wafSummary } from "./alerts.mjs";

const notFound = () => new Response("Not found", { status: 404 });

async function send(env, subject, lines) {
  const raw = rawEmail({ from: env.ALERT_FROM, to: env.ALERT_TO, subject, lines });
  await env.MAILER.send(new EmailMessage(env.ALERT_FROM, env.ALERT_TO, raw));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    // Anything else, or without the secret, looks like nothing is here.
    if (request.method !== "POST" || pathname !== "/alert") return notFound();
    if (!(await authorized(request.headers.get("Authorization"), env.ALERT_SECRET))) return notFound();

    const alert = parseAlert(await request.json().catch(() => null));
    if (!alert) return new Response("Bad request", { status: 400 });
    await send(env, `[${alert.environment}] ${alert.subject}`, alert.lines);
    return new Response("Sent", { status: 202 });
  },

  async scheduled(controller, env) {
    const since = new Date(controller.scheduledTime - 60 * 60 * 1000);
    try {
      const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.ANALYTICS_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify(wafQuery(env.ZONE_ID, since)),
      });
      const alert = wafAlert(wafSummary(await response.json()), Number(env.WAF_HOURLY_THRESHOLD));
      if (alert) await send(env, alert.subject, alert.lines);
    } catch (error) {
      // A broken check must not go unnoticed: it says so, instead of staying quiet.
      await send(env, "WAF check failed", [`The hourly WAF check failed: ${error.message}`]);
    }
  },
};
