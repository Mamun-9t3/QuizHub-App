# QuizHub

QuizHub is a college quiz website built with HTML, CSS, JavaScript, jQuery and Bootstrap. Node.js and Express serve the site and API, and MongoDB stores users, quizzes and attempts.

## Run locally

1. Install Node.js 18 or newer and start a local MongoDB server, or use your own MongoDB connection URI.
2. In the `backend` folder, run `npm ci` and copy `.env.example` to `.env`.
3. Set `MONGO_URI` and replace the example `JWT_SECRET` with a random secret. Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` to generate one. Set `ADMIN_EMAIL` and an `ADMIN_PASSWORD` of at least 12 characters.
4. Run `npm run seed` for two sample quizzes and the admin account. Existing quizzes and attempts are preserved. An existing admin account keeps its password.
5. Run `npm start` and open [localhost:3000](http://localhost:3000), or use the port in `.env`. The browser needs internet access for the Bootstrap and jQuery CDN files.

## Demo

- **Student** — Register, select a published quiz, answer questions, submit, view the score and return to the dashboard to see your saved attempt.
- **Admin** — Sign in with the seeded account, create a draft quiz, publish it and check that it appears on the student dashboard. Use the admin dashboard to track attempts and manage quizzes.

The frontend submits selected option indexes to Express. The server grades them using MongoDB's answer key and saves the attempt. Student-facing quiz responses exclude the answer key.

## Deploy on Render with MongoDB Atlas

1. Create an Atlas database user with read/write access to the `quizhub` database. Copy the application's connection string and include `/quizhub` as the database name. URL-encode special characters in the database password if needed.
2. In Render, create a Blueprint and select the private GitHub repository and branch containing `render.yaml`. Authorize Render for this repository if prompted. The blueprint builds the Docker image, uses Render's assigned port, and generates `JWT_SECRET`.
3. Enter `MONGO_URI`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in Render's secret prompts. Use an admin password of at least 12 characters and at most 72 UTF-8 bytes. Add the Render service's [outbound IP ranges](https://render.com/docs/outbound-ip-addresses) to the Atlas project IP access list. If the first deploy fails while access is being configured, redeploy after saving the access list.
4. After the deploy is healthy, open the service URL. Confirm `/healthz` returns `{"ready":true}`. Register a student, complete a quiz, and check the saved score. Sign in separately with the configured admin account and verify quiz management.
5. If you later delete the sample quizzes, they will stay deleted after you disable demo initialization. To do that, remove the `BOOTSTRAP_DEMO` entry from `render.yaml` and remove that environment variable in Render. Keep the same MongoDB connection and JWT signing secret across redeployments.

The Render blueprint selects the free web service plan. Free instances may suspend when idle. MongoDB Atlas stores data outside the web container, so accounts and attempts persist across app redeployments.

## Run the production container with an existing database

From the repository root:

```sh
docker build -t quizhub .
docker run --rm -p 3000:3000 --env-file backend/.env quizhub
```

Use a MongoDB URI reachable from the container. To initialize sample quizzes and the admin account on startup, add `BOOTSTRAP_DEMO=true` to the environment file along with the admin settings.

With a running disposable instance initialized with demo data, run `npm run smoke` from `backend`. The smoke check creates a unique student and a saved attempt. Use `QUIZHUB_URL` to point it at a different disposable instance.
