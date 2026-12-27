# ReplyDesk | Support

Open a high-priority ticket, assign it to an agent and save a response. Resolve the ticket and filter the inbox by status.

**Node.js 24 · SQLite · JavaScript · No external packages**

## Try it locally

Use Node.js 24 or newer. On Windows, double-click Start.cmd. Alternatively run the following from this directory.

```sh
node server.mjs
```

Visit http://127.0.0.1:4413 and keep the terminal running. Press Ctrl+C to stop. The first launch creates data.sqlite with fictional records. Changes survive restarts.

## How it works

Tickets and conversation entries are linked by a foreign key. Replies preserve the author at posting time. Resolved conversations must be reopened to accept new replies. Messages stay local.

- **GET /api** returns the workspace as JSON.
- **POST /api** validates the action and writes inside a transaction. See test.mjs for request examples.
- **PORT** overrides the port and **DB_FILE** sets the database path.

## Verification

Run `node --test test.mjs` for HTTP integration tests against a fresh in-memory database.

## Scope

Local single-user portfolio app by Abubakar Shahid. Use sample data only. There is no login, remote delivery or payment processing. Keep this server on loopback.
