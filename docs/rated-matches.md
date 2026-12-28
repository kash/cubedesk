# Rated 1v1 results

A rated 3×3 match or rematch ends at three round wins. The lower adjusted time wins a round. Equal times and two DNFs award no point. New custom matches also default to three wins and keep their configured target on rematch.

## Reading a result

Check `match.end_reason` along with `aborted`, `winner_id` and the participant flags. Older matches may have no recorded reason. The change leaves historical ratings and results intact.

| End reason | Outcome |
| --- | --- |
| `SCORE` | A player reached the target. |
| `RESIGNATION`, `DISCONNECT`, `INACTIVITY`, `SOLVE_TIMEOUT` | Before either player saves a result, the match is unplayed. After the first accepted result, including a DNF, the departing or timed-out player loses. |
| `ABORT` | A player left before the first result. If a result was saved while the confirmation was open, the server rejects the abort. |
| `EMPTY_ROOM`, `EXPIRED`, `ACCOUNT_DELETED` | No contest. |

An unplayed match or no contest awards no win, loss, game count or Elo. Only players marked as having abandoned two unplayed rated matches in five minutes get a 30-second delay before rejoining the public queue. Cancelling a search before pairing is free.

Disconnects have a 30-second grace period. Once one player saves a result, the other has 90 seconds to start that round. A running solve has a 120-second limit. Repeated starts keep the original deadline. The server rechecks presence and deadlines before a forfeit.

## Integrity and follow-up

- [CD-56](https://linear.app/kashg/issue/CD-56) covers rated solve authority. The server checks the active participant, game session, expected seeded scramble, round order and timer start. It requires a raw 3×3 time of 1–120 seconds, checks the device duration within 500 ms and derives the scored time from the raw time and a single penalty. The match row lock serializes submissions. Ordinary edits, bulk changes and game session deletion cannot rewrite rated results.
- [CD-61](https://linear.app/kashg/issue/CD-61) covers settlement and activity. The deciding write, participant results, winner, game counts, ratings and Elo logs commit together. PostgreSQL holds starts, disconnects and saved results. Redis throttles heartbeat checks and warnings. An additional unique constraint on Elo logs would require checking existing data for duplicate match and player pairs first.
- The timer still reports its own duration. A client can imitate timer events, report a plausible time or calculate future scrambles from the match ID. The checks cannot verify physical solves. Unusual results alone do not establish cheating.
- Heartbeats drive inactivity checks. If every client disappears and the server restarts, the disconnect timeout can be lost. An unresolved match expires on a later read after one day. Socket notifications are best effort after commit. Reopening the match reloads the saved result.
