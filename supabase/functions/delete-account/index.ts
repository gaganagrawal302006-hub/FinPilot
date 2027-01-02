import { createClient } from "npm:@supabase/supabase-js@2.90.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function readKeyDictionary(value: string | undefined): Record<string, string> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
  } catch {
    return {};
  }
}

async function collectUserObjects(
  admin: ReturnType<typeof createClient>,
  prefix: string,
  depth = 0,
): Promise<string[]> {
  if (depth > 5) throw new Error("The account's storage folder is nested too deeply to delete safely.");

  const paths: string[] = [];
  let offset = 0;
  const pageSize = 500;

  while (true) {
    const { data, error } = await admin.storage
      .from("finpilot-receipts")
      .list(prefix, { limit: pageSize, offset });

    if (error) throw new Error("Could not inspect private account files. Nothing else was deleted.");
    const entries = data ?? [];
    for (const entry of entries) {
      if (entry.id === null) {
        paths.push(...await collectUserObjects(admin, prefix + "/" + entry.name, depth + 1));
      } else {
        paths.push(prefix + "/" + entry.name);
      }
    }

    if (entries.length < pageSize) break;
    offset += entries.length;
  }

  return paths;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ ok: false, error: "Use POST to request account deletion." }, 405);
  }

  try {
    const authorization = request.headers.get("Authorization") ?? "";
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return json({ ok: false, error: "Sign in again before deleting your account." }, 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "The confirmation request was invalid." }, 400);
    }
    const confirmation = body && typeof body === "object"
      ? (body as Record<string, unknown>).confirmation
      : undefined;
    if (confirmation !== "DELETE") {
      return json({ ok: false, error: "Type DELETE to confirm account removal." }, 400);
    }

    const projectUrl = Deno.env.get("SUPABASE_URL");
    const publishableKeys = readKeyDictionary(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"));
    const secretKeys = readKeyDictionary(Deno.env.get("SUPABASE_SECRET_KEYS"));
    const publishableKey = publishableKeys.default ?? Deno.env.get("SUPABASE_ANON_KEY");
    const secretKey = secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!projectUrl || !publishableKey || !secretKey) {
      return json({ ok: false, error: "Account deletion is not configured on the server." }, 503);
    }

    const caller = createClient(projectUrl, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user) {
      return json({ ok: false, error: "Your session could not be verified. Sign in again." }, 401);
    }

    const admin = createClient(projectUrl, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const userId = authData.user.id;

    // Supabase Auth refuses to delete a user who still owns Storage objects.
    // The bucket is private and the client upload policy restricts all files
    // to this user's UUID folder, so only that folder is enumerated here.
    const objectPaths = await collectUserObjects(admin, userId);
    for (let index = 0; index < objectPaths.length; index += 100) {
      const batch = objectPaths.slice(index, index + 100);
      if (batch.length === 0) continue;
      const { error } = await admin.storage.from("finpilot-receipts").remove(batch);
      if (error) {
        return json({
          ok: false,
          error: "FinPilot could not remove all private files, so your account was kept. Please retry or contact support.",
        }, 500);
      }
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) {
      return json({
        ok: false,
        error: "Private files were removed, but Supabase could not finish deleting the account. Please retry or contact support.",
      }, 500);
    }

    return json({ ok: true, deleted: true });
  } catch {
    return json({
      ok: false,
      error: "Account deletion could not be completed. Your account may still be active; sign in and check before retrying.",
    }, 500);
  }
});
