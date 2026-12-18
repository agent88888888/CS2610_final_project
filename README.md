# Kingdom Builder

Kingdom Builder is a browser-based strategy game about growing a kingdom over **200 turns, one year per turn**. Balance food, housing, and labor while producing materials, expanding your settlement, and upgrading its buildings. The public leaderboard shows the ten highest-scoring kingdoms and their progress.

The project is built with React and Vite, an Express API, and PostgreSQL. It is designed for players who enjoy resource management and competing for high scores.

## Run Locally

You’ll need Node.js, npm, and a running PostgreSQL instance. For the guided setup, install the `psql` command-line client as well.

### Set Up the Database

From the repository root, run the interactive setup script:

```bash
./setup.sh
```

The script prompts for project and database settings, installs dependencies, creates or reuses the database, writes `.env`, and applies the migrations. It also updates the package name and description with the values you enter.

If you already have a PostgreSQL database and credentials, you can set up the app manually:

```bash
npm install
cp .env.example .env
```

Edit `DATABASE_URL` in `.env` to point to your database. Then run:

```bash
npm run migrate
```

### Start the Game

Run each command in a separate terminal from the repository root:

```bash
npm run server-dev
```

```bash
npm run client-dev
```

Open [http://localhost:3000](http://localhost:3000). Express serves the page and API, and Vite supplies the React frontend during development. If you changed `PORT` in `.env`, use that port in your browser.

To run the production build locally, use the same database setup, then run:

```bash
npm run build
npm start
```

## How to Play

1. **Create a kingdom.** You can browse the leaderboard without an account. Register or sign in, then open **Kingdoms** from the menu to create a kingdom. The dashboard lets you return to your saved kingdoms or delete them.
2. **Assign workers.** Use **Current Buildings** to assign working-age citizens to production. Farms produce food, lumberyards produce logs, and mines produce ore. Sawmills turn logs into wooden beams, and smelters turn ore into metal bars. Children count toward population and consume food, and they can join the workforce when they grow up.
3. **Plan construction and upgrades.** Open the **Building Shop** to queue a new building. Queue upgrades from the building’s row in **Current Buildings**. Each project reserves materials and workers. Check marks and crosses show which requirements you can meet, and you can remove projects from the turn queue to free their materials and workers.
4. **Submit the turn.** Review the queue and click **Submit Turn** to advance one year and save your progress. You can advance a year with production assignments alone by confirming the empty construction queue. New buildings and improved production become available for the following turn. Construction crews are free for other work after the turn resolves.
5. **Keep the kingdom fed and housed.** Each living citizen needs one food per turn. People can starve if the kingdom runs short. Housing limits population growth, so build Log Cabins or upgrade them to Timber Frame Houses as you expand.

A new kingdom starts with **20 people**, four Log Cabins, a Farm, a Lumberyard, and a Mine. Try assigning **three workers to the Farm** on the first turn. They produce 30 food, enough to feed the starting population and build a reserve.

## Scoring and Final Results

Each submitted turn updates your score using the surviving population and owned buildings. Children are worth **2 points** each, adults **3 points** each, and buildings contribute their catalog point value. Upgraded buildings currently award **3 points** each.

The leaderboard shows the score, owner, turns completed, building count, and population for each ranked kingdom. At the end of turn 200, the kingdom detail page opens **Final Results** with your final score, population, and counts by building type.

## Project Scope

The current game includes persistent kingdoms, worker assignments, resource production and refining, construction, upgrades, population growth and starvation, and the public leaderboard. Trading, friends lists, seasonal rules, random events, and citizen happiness remain ideas from the original proposal.

Clay and Carter designed the game together. Clay focused on the Express API and leaderboard, Carter focused on PostgreSQL and authentication, and both contributed to the game rules and React interface. Codex assisted with implementation under their direction.
