# Local Docker runner

This development-only runner accepts code from `/exam`, mounts a temporary source directory read-only, runs one disposable container, and returns stdout, stderr, exit code, and duration. It does not call an LLM.

## Build the image

From the repository root, run:

```powershell
docker build --tag ipass-runner:local --file runner/Dockerfile runner
```

The image contains Python 3, GCC (C17), G++ (C++17), and OpenJDK 21. Docker Desktop must be running with Linux containers enabled.

## Start the web app

```powershell
npm run dev
```

Open `http://localhost:3000/exam`, choose a language, edit the code, select a public sample case, and click **รันตัวอย่าง**. The API is enabled only when Next.js runs in development mode.

Each run uses a fresh container with networking disabled, a read-only root filesystem, a read-only source mount, a 512 MB memory cap, a 64-process cap, dropped Linux capabilities, and a 12-second development timeout. These are local proof-of-concept safeguards, not approved exam grading policy. The runner is not ready for a public deployment or untrusted multi-user access.
