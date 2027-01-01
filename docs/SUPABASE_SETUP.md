# FinPilot backend and local AI setup

## Connected Supabase project

- Project: `FinPilot`
- Project ref: `jmpegqihlrmcijppyrax`
- Region: Asia Pacific (Mumbai)
- Browser URL and publishable key are in `.env.example`.
- Core finance migration: `finpilot_core_user_data`.
- RLS and private receipt policies are applied.
- The old hosted AI endpoint has been retired; it returns HTTP 410 and performs no inference calls.

The database stores profiles, transactions, commitments, budgets and savings goals. Row Level Security restricts finance rows to the signed-in owner. Receipt files use a private Storage bucket with per-user folder policies. No finance demo data is seeded.

## Run locally on Windows

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
```

Restart Vite after changing environment variables. Do not commit `.env.local`.

## Enable email authentication

In Supabase Dashboard, open Authentication -> Providers and ensure Email is enabled. Under Authentication -> URL Configuration, set:

- Site URL: `http://localhost:5173`
- Redirect URLs: `http://localhost:5173/auth/callback` and `http://localhost:5173/**`

If email confirmation is enabled, a new user must verify their email before signing in.

## Free, on-device AI

FinPilot's money guide does not use an inference API or API key. It has two layers:

1. **Verified finance tools:** local TypeScript functions calculate income, expenses, category changes, spending limits, upcoming bills, bill comparisons and savings progress from the signed-in user's loaded records.
2. **Optional language model:** Qwen 2.5 0.5B Instruct runs in the browser through Transformers.js and WebGPU. The 4-bit model files are downloaded from Hugging Face on first use and cached by the browser. Prompts and financial summaries stay in the browser; no inference request is sent to an AI provider.

### What to expect

- First use requires internet to download the model files. Download size and speed depend on the model files and connection.
- Later sessions should reuse browser cache. Clearing browser site data may require downloading again.
- WebGPU support and available device memory vary by browser and hardware.
- If WebGPU is unavailable or model initialization fails, FinPilot still answers supported questions with deterministic local financial calculations.
- The smaller model is used to explain facts, not perform financial arithmetic. The verified figures displayed by FinPilot are the source of truth.
- There is no OpenAI, Gemini, Groq, Hugging Face Inference API or paid model key to configure.

### Model references

- Transformers.js: https://huggingface.co/docs/transformers.js
- Qwen ONNX model: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct
- Transformers.js downloads and caches model files in the browser. The first download can take a while; subsequent runs are faster.

## Security notes

- Never expose the Supabase service-role key in browser code.
- Finance database tables use RLS and are scoped to the authenticated user.
- Receipt storage is private; object paths begin with the authenticated user's UUID.
- Manual expenses never require a receipt. If optional receipt upload fails, the expense can still be saved.
- CSV files are parsed in the browser; only confirmed transaction rows are written to the database.
- No bank credentials, OTPs, UPI PINs or CVVs are requested.

## Current limitations

- No automatic bank-account connection or live bank statement sync.
- PDF documents are not automatically parsed; CSV import is supported.
- Payment reconciliation is not yet a persistent end-to-end workflow.
- The language model may make mistakes; check the verified figures and original records.

## Local preview without creating an account

Run these commands in the repository root:

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
```

Open the local URL printed by Vite. The public Explore demo link or /preview route shows a read-only sample workspace with fictional activity, bills, spending limits, savings goals and a sample AI guide. The sample is not stored in Supabase and is not connected to anyone's account. Your real /app pages remain private and require a signed-in user.

If Vite chooses a port other than 5173, use the exact printed origin in the Supabase redirect allowlist as well. Restart Vite after editing .env.local.

## Google sign-in setup (one-time project configuration)

The FinPilot login and sign-up screens both include Continue with Google. Before the button can authenticate users, enable Google in the connected Supabase project:

1. In Google Cloud Console, create an OAuth 2.0 Client ID for a Web application. Add http://localhost:5173 under Authorized JavaScript origins while developing locally.
2. Add this exact Authorized redirect URI to the Google OAuth client: https://jmpegqihlrmcijppyrax.supabase.co/auth/v1/callback
3. In Supabase Dashboard, open Authentication > Providers > Google, enable it, and paste the Google Client ID and Client Secret. Save the provider.
4. In Supabase Dashboard, open Authentication > URL Configuration. Set the local Site URL to http://localhost:5173 while developing locally. Add http://localhost:5173/auth/callback and http://localhost:5173/** to the Redirect URLs list.
5. Keep the Google Client Secret in the Supabase Dashboard only. Never add it to .env.local, frontend code, GitHub or a message.

The Google button starts the hosted Supabase OAuth flow and returns to /auth/callback. Email/password sign-up also sends its confirmation link to that route. When email confirmation is enabled, users must click the verification link before signing in. Email sign-up needs only an email address and password; a name is not required.

If login still fails, read the exact message shown on the sign-in page. Common causes are a missing .env.local, an incorrect project URL/key, Email not enabled, a missing local redirect URL, an unverified email, or Google not enabled in the Supabase provider settings.
