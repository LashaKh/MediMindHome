import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { verifyAdminJwt } from "../admin-data/index.ts";
import { corsHeaders } from "../_shared/cors.ts";

const bucket = "walkout-audio";
const signedLinkSeconds = 4 * 60 * 60;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { ...corsHeaders, "Cache-Control": "no-store" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || !("action" in body)) {
    return json({ error: "invalid" }, 400);
  }

  const admin = body.action === "admin" || body.action === "close";
  if (admin && !(await verifyAdminJwt(req))) return json({ error: "unauthorized" }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  try {
    if (body.action === "vote") {
      if (!("id" in body) || typeof body.id !== "string" || !uuid.test(body.id)
        || !("clipId" in body) || typeof body.clipId !== "string"
        || !("name" in body) || typeof body.name !== "string") {
        return json({ error: "invalid" }, 400);
      }
      const name = body.name.trim();
      if (!name || Array.from(name).length > 80 || /\p{Cc}/u.test(name)) {
        return json({ error: "invalid" }, 400);
      }
      const { data, error } = await db.rpc("walkout_cast_vote", { p_id: body.id, p_clip: body.clipId, p_name: name });
      if (error) throw error;
      if (data === "closed") return json({ error: "closed" }, 409);
      if (data === "invalid") return json({ error: "invalid" }, 400);
      return json({ saved: true });
    }

    if (body.action === "close") {
      const { error } = await db.rpc("walkout_close_poll");
      if (error) throw error;
    } else if (body.action !== "state" && !admin) {
      return json({ error: "invalid" }, 400);
    }

    const { data: state, error } = await db.rpc("walkout_poll_state", { p_include_names: admin });
    if (error || !state) throw error ?? new Error("Poll is missing");
    if (admin) return json(state);

    const clips: Array<{ id: string }> = state.clips;
    const { data: links, error: linkError } = await db.storage.from(bucket).createSignedUrls(
      clips.map(({ id }) => `${id}.mp3`), signedLinkSeconds,
    );
    if (linkError || !links || links.length !== clips.length || links.some((link) => !link.signedUrl)) {
      throw linkError ?? new Error("A poll audio file is missing");
    }

    const audioByPath = new Map(links.map((link) => [link.path, link.signedUrl]));
    return json({ ...state, clips: clips.map((clip) => ({ ...clip, audio: audioByPath.get(`${clip.id}.mp3`) })) });
  } catch (error) {
    console.error("Walkout poll request failed", error instanceof Error ? error.message : "Supabase request failed");
    return json({ error: "unavailable" }, 500);
  }
});
