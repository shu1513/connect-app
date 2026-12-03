# The hidden member

A small program of its own (plan 77, `plans/77-bad-connection-refund.md`). It is not part of the
website and not part of the always-on helper. With Tom as the host and Maria as the customer:

1. Every 5 seconds it asks the app "which calls should I be in right now?" The app answers with
   the calls whose room is open and that have Tom or Maria in the room, and an entry pass for
   each. With the founder's switch on "off" the answer is always "none".
2. It joins each of those rooms at the video service (LiveKit) with its pass. The pass makes it
   a hidden member: Tom and Maria are not shown it, and it may send no picture, sound or message.
3. The video service only tells a member about the people it is signed up for. So it signs up
   for one stream of Tom and one of Maria (their sound, or their picture when they joined with
   the microphone off), **with the stream switched off first**, so that no sound and no picture
   is sent to it.
4. The video service then tells it how good each person's connection is: excellent, good, poor
   or lost. It passes "this call, this person, this grade, this time" to the app, and repeats
   each person's current grade every 30 seconds while it is connected.
5. It leaves when nobody real is in the room any more, when the app no longer names the call,
   and when it has not been able to reach the app for a minute.

It makes no decision. Every rule (which calls, whose lines are kept, how they are counted) is
in the app, in `src/lib/quality-member/`.

## What it must never do

- It never plays, opens, keeps or passes on sound or picture. The file has no part that could.
- If anything still arrives on a stream 10 seconds after signing up for it (the video service
  sends 5 seconds of its own empty filler at the start, then nothing), it drops that sign-up
  at once and tells the app, and the app emails the founder.
- It holds no key of the video service and no database password.

## Its two settings

| Setting | What it is |
| --- | --- |
| `CONNECT_APP_URL` | The app's address, for example `https://connect.example`. On this computer: `http://localhost:3000`. |
| `QUALITY_MEMBER_SECRET` | One long random secret (32 characters or more). The app must be started with the same value; without it the app answers "not found" to this program. |

A new secret can be made with `openssl rand -base64 48`.

## Running it on this computer

```bash
cd quality-member
CONNECT_APP_URL=http://localhost:3000 QUALITY_MEMBER_SECRET=the-same-secret-as-the-app go run .
```

Nothing happens until the switch at `/admin/connection` is set to "Record only". It needs Go
(the version named in `go.mod`; a newer Go fetches it by itself).

## Checking it

```bash
gofmt -l .      # prints nothing when the layout is right
go vet ./...
go test ./...
```

These run on GitHub for every pull request. The two tools that try it for real are in the
project's `scripts/` folder and are described in the main `README.md`:
`quality-member-check.ts` (the app's side) and `quality-member-real-check.ts` (two browsers in
a real call, with this program joining).

## Where it will run when the app is live

On a computer that is switched on day and night, like the always-on helper. No hosting company
is chosen yet; that is a go-live step. If the program is not running, calls work exactly as
without it: they only have no record.
