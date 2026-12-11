import { useState } from "react";
import { Link, Route, Routes, useParams } from "react-router";
import { useRequireUser } from "../hooks/useRequireUser";
import buildings from "../../../server/game_data/buildings.json";
import resources from "../../../server/game_data/resources.json";
import "./Kingdom.css";

const sampleKingdom = {
  id: 1,
  name: "Alder Vale",
  turn: 35,
  population: 20,
  score: 120,
  resources: { logs: 18, ore: 12, food: 45, wooden_beams: 15 },
  buildings: { farm: 1, lumberyard: 1, log_cabin: 4 },
  workers: { farm: 5, lumberyard: 5 },
};
const totalTurns = 200;
const constructionWorkers = 2;
const resourceNames = Object.fromEntries(
  resources.map(({ id, name }) => [id, name])
);

function Kingdom() {
  const user = useRequireUser();
  return user ? <KingdomDashboard key={user.username} user={user} /> : null;
}

function KingdomDashboard({ user }) {
  const [kingdoms, setKingdoms] = useState([sampleKingdom]);
  const [name, setName] = useState("");

  function createKingdom(event) {
    event.preventDefault();
    if (!name.trim()) return;
    setKingdoms([...kingdoms, {
      ...sampleKingdom,
      id: kingdoms.length + 1,
      name: name.trim(),
      turn: 0,
      score: 0,
    }]);
    setName("");
  }

  return (
    <Routes>
      <Route index element={
        <div className="kingdom-page">
          <h1>Your kingdoms</h1>
          <p>Preview kingdoms are kept until you reload or sign out.</p>
          <ul className="kingdom-catalog">
            {kingdoms.map((kingdom) => (
              <li key={kingdom.id}>
                <h2><Link to={String(kingdom.id)}>{kingdom.name}</Link></h2>
                <p>{kingdom.turn} of {totalTurns} years completed</p>
              </li>
            ))}
          </ul>
          <form className="kingdom-create" onSubmit={createKingdom}>
            <label htmlFor="kingdom-name">Kingdom name</label>
            <input id="kingdom-name" value={name} onChange={(event) => setName(event.target.value)} required />
            <button className="btn btn-primary">Create kingdom</button>
          </form>
        </div>
      } />
      <Route path=":id" element={<SelectedKingdom kingdoms={kingdoms} user={user} save={(updated) => {
        setKingdoms((current) => current.map((kingdom) => kingdom.id === updated.id ? updated : kingdom));
      }} />} />
    </Routes>
  );
}

function SelectedKingdom({ kingdoms, user, save }) {
  const { id } = useParams();
  const kingdom = kingdoms.find((entry) => String(entry.id) === id);
  return kingdom
    ? <KingdomPlay key={id} kingdom={kingdom} user={user} save={save} />
    : <p>Kingdom unavailable. <Link to="/kingdom">Your kingdoms</Link></p>;
}

function KingdomPlay({ kingdom, user, save }) {
  const [plannedBuildings, setPlannedBuildings] = useState([]);
  const [workers, setWorkers] = useState(kingdom.workers);
  const complete = kingdom.turn >= totalTurns;
  const availableWorkers = kingdom.population
    - Object.values(workers).reduce((total, count) => total + count, 0)
    - plannedBuildings.length * constructionWorkers;
  const workplaces = buildings.filter(({ id, actions }) => kingdom.buildings[id] && actions);
  const constructionCounts = new Map();
  const availableResources = { ...kingdom.resources };
  for (const { id, cost } of plannedBuildings) {
    constructionCounts.set(id, (constructionCounts.get(id) ?? 0) + 1);
    for (const [resource, amount] of Object.entries(cost)) {
      availableResources[resource] = (availableResources[resource] ?? 0) - amount;
    }
  }

  function submitTurn() {
    if (!plannedBuildings.length && !window.confirm("No construction planned. Submit this turn?")) {
      return;
    }

    const ownedBuildings = { ...kingdom.buildings };
    for (const { id } of plannedBuildings) {
      ownedBuildings[id] = (ownedBuildings[id] ?? 0) + 1;
    }

    const nextResources = { ...availableResources };
    for (const building of workplaces) {
      const batches = Math.floor((workers[building.id] ?? 0) / building.minWorkers);
      for (const action of building.actions) {
        if (action.trigger !== "onAdvanceTurn") continue;
        if (action.type === "giveResource") {
          nextResources[action.resource] = (nextResources[action.resource] ?? 0) + action.count * batches;
        }
        if (action.type === "craftResource") {
          const availableBatches = Math.min(batches, ...Object.entries(action.in).map(
            ([resource, count]) => Math.floor((nextResources[resource] ?? 0) / count)
          ));
          for (const [resource, count] of Object.entries(action.in)) {
            nextResources[resource] = (nextResources[resource] ?? 0) - count * availableBatches;
          }
          for (const [resource, count] of Object.entries(action.out)) {
            nextResources[resource] = (nextResources[resource] ?? 0) + count * availableBatches;
          }
        }
      }
    }

    save({ ...kingdom, turn: kingdom.turn + 1, buildings: ownedBuildings, resources: nextResources, workers });
    setPlannedBuildings([]);
  }

  return (
    <div className="kingdom-page">
      <Link to="/kingdom">Your kingdoms</Link>
      <header className="kingdom-header">
        <div>
          <h1>{kingdom.name}</h1>
          <p>Ruled by {user.username}</p>
        </div>
        <div className="kingdom-turn">
          <label htmlFor="kingdom-progress">
            {complete ? "Kingdom complete" : `Year ${kingdom.turn + 1} of ${totalTurns}`}
          </label>
          <progress id="kingdom-progress" value={kingdom.turn} max={totalTurns} />
        </div>
      </header>

      <p className="kingdom-preview-note">
        Preview rules use {constructionWorkers} workers per planned building and one production batch per group of minimum workers.
      </p>

      <section aria-labelledby="kingdom-details-heading">
        <h2 id="kingdom-details-heading">Kingdom details</h2>
        <dl className="kingdom-resources">
          <div><dt>Population</dt><dd>{kingdom.population}</dd></div>
          <div><dt>Total points</dt><dd>{kingdom.score}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="kingdom-resources-heading">
        <h2 id="kingdom-resources-heading">Resources</h2>
        <dl className="kingdom-resources">
          {resources.map(({ id, name }) => (
            <div key={id}>
              <dt>{name}</dt>
              <dd>{availableResources[id] ?? 0}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="kingdom-owned-heading">
        <h2 id="kingdom-owned-heading">Buildings</h2>
        <ul className="kingdom-catalog">
          {buildings.filter(({ id }) => kingdom.buildings[id]).map(({ id, name }) => (
            <li key={id}>{name} × {kingdom.buildings[id]}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="kingdom-workers-heading">
        <h2 id="kingdom-workers-heading">Workers</h2>
        <p>{availableWorkers} available · {plannedBuildings.length * constructionWorkers} assigned to construction</p>
        <ul className="kingdom-catalog">
          {workplaces.map(({ id, name, minWorkers, maxWorkers }) => {
            const count = workers[id] ?? 0;
            const limit = Math.min(availableWorkers + count, maxWorkers * kingdom.buildings[id]);
            return (
              <li key={id}>
                <label htmlFor={`workers-${id}`}>{name} workers</label>
                <input
                  id={`workers-${id}`}
                  type="number"
                  min="0"
                  max={limit}
                  value={count}
                  disabled={complete}
                  onChange={(event) => {
                    const next = Math.trunc(Number(event.target.value));
                    setWorkers({ ...workers, [id]: Math.max(0, Math.min(limit, next)) });
                  }}
                />
                <p>{minWorkers} workers per production batch</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="kingdom-buildings-heading">
        <h2 id="kingdom-buildings-heading">Building shop</h2>
        <ul className="kingdom-catalog">
          {buildings.filter(({ cost }) => cost).map((building) => (
            <li key={building.id}>
              <h3>{building.name}</h3>
              <p>
                {Object.entries(building.cost)
                  .map(([resource, amount]) => `${amount} ${resourceNames[resource]}`)
                  .join(" · ")}
              </p>
              <button
                type="button"
                className="btn btn-primary"
                disabled={complete || availableWorkers < constructionWorkers || Object.entries(building.cost).some(
                  ([resource, amount]) => (availableResources[resource] ?? 0) < amount
                )}
                onClick={() => setPlannedBuildings([...plannedBuildings, building])}
              >
                Plan {building.name}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="kingdom-actions-heading">
        <h2 id="kingdom-actions-heading">Turn actions</h2>
        <p role="status">
          {plannedBuildings.length
            ? "Resource totals reflect the cost of planned construction."
            : "No construction planned."}
        </p>
        {plannedBuildings.length > 0 && (
          <ul className="kingdom-plans">
            {buildings.filter(({ id }) => constructionCounts.has(id)).map(({ id, name }) => (
              <li key={id}>
                <span>Construct {name} ×{constructionCounts.get(id)}</span>
                <button
                  type="button"
                  className="btn"
                  aria-label={`Remove one ${name} from construction queue`}
                  onClick={() => setPlannedBuildings((current) => {
                    const index = current.findIndex((building) => building.id === id);
                    return current.filter((_, item) => item !== index);
                  })}
                >
                  Remove one
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="kingdom-action-buttons">
          <button type="button" className="btn btn-primary" disabled={complete} onClick={submitTurn}>Submit turn</button>
        </div>
      </section>
    </div>
  );
}

export default Kingdom;
