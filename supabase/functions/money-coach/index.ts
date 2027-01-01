import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve((_request: Request) => {
  return new Response(
    JSON.stringify({
      error: "This hosted AI endpoint has been retired. FinPilot Money Agent now runs locally in the browser and does not require an AI API key.",
    }),
    {
      status: 410,
      headers: { "Content-Type": "application/json" },
    },
  );
});
