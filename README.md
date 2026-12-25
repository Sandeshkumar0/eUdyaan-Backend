# eUdyaan Backend

The Express/PostgreSQL backend and browser companion for the eUdyaan Android mental-wellness app. It provides account, mood, discussion, appointment and chatbot endpoints.

## Development

1. Copy `.env.example` to `.env` and replace every secret.
2. Set a strong `POSTGRES_PASSWORD`, then run `docker compose up -d`.
3. Install Python classifier requirements:
   `python3 -m pip install -r mental_health_ml/requirements.txt`.
4. Run `npm install`, `npm run check`, `npm test`, then `npm start`.

`DB_SYNC=true` is provided only for a new local development database. Production
deployments must use reviewed migrations and leave `DB_SYNC` disabled.

## Browser frontend

Start the backend with the development steps above, then open
[http://localhost:5000/web/](http://localhost:5000/web/) in your browser. Express
serves the site from `frontend/` at `/web/` and the JSON API at `/api/` on
the same origin. The frontend requires no separate build or server.

Guest visitors can browse public discussions, counsellors, resources, and
guided practices. Student accounts can save mood entries, post, chat with
ManSathi, and book available sessions. The directory, slots, and library display
records from the database, so a fresh database starts with empty listings.
Browser sessions stay in the current tab. Appearance and the anonymous-posting
preference are saved in the browser.

The browser design takes inspiration from the
[eUdyaan Android prototype](https://github.com/Om-Anand-1208/eUdyaan).

## Android-facing API

- `POST /api/auth/signup`, `POST /api/auth/login`, `GET/PATCH /api/auth/me`
- `GET /api/doctors`, doctor availability under `/api/doctors/:id/slots`
- appointments under `/api/appointments`
- community posts under `/api/discussion`
- resources and feedback under `/api/resources`
- mood journal under `/api/moods`
- notifications under `/api/notifications`
- chatbot/direct care chat under `/api/chat`

Protected routes require `Authorization: Bearer <token>`.

## Chatbot response

Send a bot message by omitting `receiverId`:

```json
{
  "message": "exam ka pressure handle nahi ho raha"
}
```

The response contains the stored user message, bot reply, and a `support` object
with a support topic, confidence, support level, and human-review flag. Topics
are routing hints. Explicit self-harm signals can bypass the model and activate
the crisis response. A short follow-up can use the same account's most recent
bot message input from the last 15 minutes. Chat is saved in PostgreSQL.

The human-review flag is a routing hint. The response reports
`humanReviewStatus: "not_monitored"` because no alert or review is dispatched.
Production rejects new automated messages by default while preserving access to
existing history. Set `BOT_ENABLED=true` only after reviewing release readiness
and setting `CRISIS_SUPPORT_MESSAGE` for the service region. Set
`BOT_ENABLED=false` to disable new automated messages in any environment.

The shipped training set contains 8,640 synthetic, non-identifiable messages in
15 categories. Its independent synthetic evaluation is recorded in
`mental_health_ml/artifacts/metrics.json`. The score must not be described as
clinical validation. Before real deployment, obtain clinical/ethics review,
test consented local data across languages and demographic groups, implement a
staff escalation queue, publish retention/deletion policies, and configure
location-appropriate emergency resources.

## Production release requirements

- Use HTTPS at the ingress, a generated JWT secret, a least-privilege database
  account, verified TLS for networked PostgreSQL, encrypted storage and backups,
  and reviewed schema migrations. Rehearse restore and rollback in staging.
- Expose the application through the trusted ingress only and configure
  `TRUST_PROXY_HOPS` to match that path. API limits are per process. Use a
  shared limiter or equivalent ingress controls before adding replicas.
- Community posts and resource feedback are publicly readable. Establish
  moderation and reporting, clarify visibility to users, and set access and
  deletion policies for chat, mood, and appointment records. Verify that
  infrastructure logs avoid request bodies and authorization headers.
- Test identity and access boundaries, clinic workflows, peak traffic and
  classifier failures against the staging deployment. Treat the bundled
  joblib model as executable code and load only the trusted release artifact.
