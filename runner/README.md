# Local Docker runner

This development-only runner accepts code from signed-in users at `/exam` and returns stdout, stderr, exit code, and duration. Each container receives the UTF-8 source followed by sample input through Docker stdin. It reads the declared byte count into a fixed filename in its private `/tmp` and leaves the remaining input for the program.

Docker Desktop needs no Windows folder sharing for this runner. Dismiss any pending sharing prompt from a previous run with **No** and start a new run. This transport change uses the existing runner image.

## Build the image

From the repository root, run:

```powershell
docker build --tag ipass-runner:local --file runner/Dockerfile runner
```

The image contains Python 3, GCC (C17), G++ (C++17), and OpenJDK 21. Docker Desktop must be running with Linux containers enabled.

## Start the web app

```powershell
npm.cmd run dev -- --hostname 127.0.0.1
```

Open `http://localhost:3000/exam`, choose a language, edit the code, select a public sample case, and click **รันตัวอย่าง**. The API is enabled only when Next.js runs in development mode.

## Optional LLM review

Set the server variables in an ignored environment file and restart Next.js. Use the approved OpenAI-compatible API root ending in `/v1` for `LLM_BASE_URL`, the model ID for `LLM_MODEL`, and its bearer key for `LLM_API_KEY`.

**รันตัวอย่าง** runs one public sample. **ส่งคำตอบให้ LLM ตรวจ** runs all three samples in separate containers for the sum of two integers. The selected tab determines which raw result is shown.

The JSON request accepts only `language`, `sourceCode`, `exampleIndex` (zero-based) and `review` (boolean). The server supplies the inputs, reference results, fixed filenames and commands. It rejects file uploads, extra fields, bodies over 160 KiB and source over 100 KiB.

- **รันตัวอย่าง** returns only the selected Docker result. **ส่งคำตอบให้ LLM ตรวจ** requests direct similarity estimates using review prompt V4. The model supplies `logic_similarity`, `output_similarity`, `case_percentages` in sample order and `confident`. The only review response fields are `percent` and `locked`. The lowest model estimate determines eligibility. The browser displays only this percentage.
- The server validates the response and checks exact matches against raw stdout. Missing or inconsistent estimates are discarded. There is no fallback scoring formula. Estimates may vary between requests.
- The model receives filtered source, public inputs, expected outputs, execution status and masked stdout. Spaces, tabs, CR and LF are preserved. Outputs over 2,048 UTF-16 units skip review. The lexical filter can lose meaning for complex syntax and cannot guarantee immunity to prompt injection.

A failed review remains retryable. Use **รันตัวอย่าง** to see Docker results separately.

## Demo credit

Set `IPASS_DEMO_THRESHOLD` (default 95, greater than 0 and at most 100) and `IPASS_DEMO_ROUND` (default midterm) in the server environment. Restart the development server after changing them. A new round ID starts a separate set of awards. Every case, the overall output and the algorithm must each meet the threshold. A pass earns 100 points once and blocks further model reviews across languages, tabs and reloads.

The single-server demo stores awards under `.ipass-local/awards` keyed by account email, round and problem. It saves no source code. A pending review blocks simultaneous requests. After a crash, a request after five minutes clears a stale reservation. This is local demo storage, separate from Supabase and official exam records.

Each run uses a fresh container with networking disabled, a read-only root filesystem, a writable 128 MB temporary filesystem for source and executables, a 512 MB memory cap, a 64-process cap, dropped Linux capabilities, and a 12-second development timeout. These are local proof-of-concept safeguards. The runner is not ready for a public deployment or untrusted multi-user access.
