import { useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router";
import { useRequireUser } from "../hooks/useRequireUser";
import RollingNumber from "../components/RollingNumber";
import buildings from "../../../server/game_data/buildings.json";
import resources from "../../../server/game_data/resources.json";
import "./Kingdom.css";

const totalTurns = 200;
const maxKingdomNameLength = 80;
const workforceColors = ["#286344", "#305c8a", "#80534a", "#67548d", "#22676a"];
const buildingsById = new Map(buildings.map((building) => [building.id, building]));
const shopGroups = [
  { type: "source", name: "Source Buildings" },
  { type: "factory", name: "Factory Buildings" },
  { type: "housing", name: "Housing" },
].map((group) => ({
  ...group,
  buildings: buildings.filter(({ type, cost }) => type === group.type && cost),
}));
const resourceNames = Object.fromEntries(
  resources.map(({ id, name }) => [id, name])
);

function buildingFacts(building) {
  const facts = [];
  if (building.capacity) facts.push({ label: "Housing", value: `${building.capacity} people` });

  const action = building.actions?.find(({ trigger }) => trigger === "onAdvanceTurn");
  if (action?.type === "giveResource") {
    facts.push({
      label: "Output per worker",
      value: `${action.count} ${resourceNames[action.resource] ?? action.resource}`,
    });
  }
  if (action?.type === "craftResource") {
    const formatResources = (entries) => Object.entries(entries ?? {})
      .map(([id, count]) => `${count} ${resourceNames[id] ?? id}`)
      .join(" and ");
    facts.push({ label: "Input per worker", value: formatResources(action.in) });
    facts.push({ label: "Output per worker", value: formatResources(action.out) });
  }

  return facts;
}

const kingdomsUrl = "/api/kingdoms";

function ProjectCosts({ cost, crew, availableResources, availableWorkers }) {
  const requirements = Object.entries(cost).map(([resource, required]) => ({
    id: resource,
    name: resourceNames[resource] ?? resource,
    available: availableResources[resource] ?? 0,
    required,
  }));
  requirements.push({ id: "crew", name: "Workers", available: availableWorkers, required: crew });

  return (
    <ul className="kingdom-material-costs" aria-label="Project requirements">
      {requirements.map(({ id, name, available, required }) => {
        const enough = available >= required;
        return (
          <li key={id}>
            <span>
              <span aria-hidden="true">{available}/{required} {name}</span>
              <span className="kingdom-visually-hidden">
                {name}. {available} available, {required} required. {enough ? "Enough available." : "Shortfall."}
              </span>
            </span>
            <span className={enough ? "kingdom-cost-enough" : "kingdom-cost-short"} aria-hidden="true">
              {enough ? "✓" : "×"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

async function requestKingdoms(url, options) {
  const response = await fetch(url, options);
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error || "Could not complete the kingdom request.");
  }
  return data;
}

function getWorkerAssignments(population, kingdomBuildings) {
  const ownedBuildingIds = new Set(Object.keys(kingdomBuildings));
  return Object.fromEntries(buildings
    .filter(({ id, actions }) => actions && ownedBuildingIds.has(id))
    .map(({ id }) => [id, population[id] ?? 0]));
}

function Kingdom() {
  const user = useRequireUser();
  if (!user) return null;

  return (
    <Routes key={user.id}>
      <Route index element={<KingdomDashboard />} />
      <Route path=":id" element={<SelectedKingdom user={user} />} />
    </Routes>
  );
}

function KingdomDashboard() {
  const navigate = useNavigate();
  const [kingdoms, setKingdoms] = useState(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    requestKingdoms(kingdomsUrl, { signal: controller.signal })
      .then(({ kingdoms }) => {
        if (!controller.signal.aborted) setKingdoms(kingdoms);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, []);

  async function createKingdom(event) {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");

    try {
      const { kingdom } = await requestKingdoms(kingdomsUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      navigate(`/kingdom/${kingdom.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteKingdom(kingdom) {
    if (saving || !window.confirm(`Delete ${kingdom.name} and its saved progress?`)) return;
    setSaving(true);
    setError("");

    try {
      await requestKingdoms(`${kingdomsUrl}/${kingdom.id}`, { method: "DELETE" });
      setKingdoms((current) => current.filter(({ id }) => id !== kingdom.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="kingdom-page kingdom-dashboard">

      <header className="kingdom-header">
        <h1>Your Kingdoms</h1>
      </header>
      {error && <p role="alert" className="error-message">{error}</p>}
      {kingdoms === null ? (
        !error && <p role="status">Loading kingdoms…</p>
      ) : (
        <>
          {kingdoms.length === 0 ? <p>You haven’t created a kingdom yet.</p> : (
            <ul className="kingdom-catalog kingdom-dashboard-list">
              {kingdoms.map((kingdom) => (
                <li key={kingdom.id}>
                  <Link className="kingdom-dashboard-link" to={String(kingdom.id)}>
                    <h2>{kingdom.name}</h2>
                    <span className="kingdom-dashboard-arrow" aria-hidden="true">→</span>
                    <span>{kingdom.turn} of {totalTurns} years completed</span>
                  </Link>
                  <button type="button" className="btn btn-danger" disabled={saving}
                    aria-label={`Delete ${kingdom.name}`} onClick={() => deleteKingdom(kingdom)}>
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form className="kingdom-create" aria-labelledby="kingdom-create-heading" onSubmit={createKingdom}>
            <h2 id="kingdom-create-heading">Create New Kingdom</h2>
            <label htmlFor="kingdom-name">Kingdom Name:</label>
            <div className="kingdom-name-field">
              <input id="kingdom-name" value={name} onChange={(event) => setName(event.target.value)}
                required maxLength={maxKingdomNameLength} disabled={saving}
                aria-describedby="kingdom-name-count" />
              <span id="kingdom-name-count" className="kingdom-name-count">
                {maxKingdomNameLength - name.length} left
              </span>
            </div>
            <button className="btn btn-primary" disabled={saving}>Create kingdom</button>
          </form>
        </>
      )}
    </div>
  );
}

function SelectedKingdom({ user }) {
  const { id } = useParams();
  return <KingdomDetail key={id} id={id} user={user} />;
}

function KingdomDetail({ id, user }) {
  const [kingdom, setKingdom] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    requestKingdoms(`${kingdomsUrl}/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(({ kingdom }) => {
        if (!controller.signal.aborted) setKingdom(kingdom);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [id]);

  if (error) {
    return <><p role="alert" className="error-message">{error}</p><Link to="/kingdom">Your kingdoms</Link></>;
  }
  if (!kingdom) return <p role="status">Loading kingdom…</p>;
  return <KingdomPlay kingdom={kingdom} user={user} onKingdomUpdate={setKingdom} />;
}

function KingdomPlay({ kingdom, user, onKingdomUpdate }) {
  const [buildingTab, setBuildingTab] = useState("owned");
  const [buildingInfo, setBuildingInfo] = useState(null);
  const buildingInfoDialog = useRef(null);
  const completionDialog = useRef(null);
  const [plannedBuildings, setPlannedBuildings] = useState([]);
  const [plannedUpgrades, setPlannedUpgrades] = useState([]);
  const [workers, setWorkers] = useState(() =>
    getWorkerAssignments(kingdom.population, kingdom.buildings)
  );
  const [submittingTurn, setSubmittingTurn] = useState(false);
  const [turnError, setTurnError] = useState("");
  const population = kingdom.population.total ?? 0;
  const children = kingdom.population.children ?? 0;
  const buildingCounts = kingdom.buildings;
  const complete = kingdom.turn >= totalTurns;
  useEffect(() => {
    const dialog = completionDialog.current;
    if (complete && dialog && !dialog.open) dialog.showModal();
  }, [complete]);

  async function submitTurn() {
    if (submittingTurn || complete) return;
    if (!hasProjects && !window.confirm("No builds or upgrades planned. Submit this turn?")) return;
    setSubmittingTurn(true);
    setTurnError("");
    try {
      const { kingdom: updatedKingdom } = await requestKingdoms(
        `${kingdomsUrl}/${encodeURIComponent(kingdom.id)}/advance-turn`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            buildingPurchases: plannedBuildings.map(({ id }) => id),
            buildingUpgrades: plannedUpgrades.map(({ buildingId, becomes }) => ({ buildingId, becomes })),
            workerAssignments: workers,
          }),
        }
      );
      onKingdomUpdate(updatedKingdom);
      setPlannedBuildings([]);
      setPlannedUpgrades([]);
      setWorkers(getWorkerAssignments(updatedKingdom.population, updatedKingdom.buildings));
    } catch (err) {
      setTurnError(err.message);
    } finally {
      setSubmittingTurn(false);
    }
  }
  const constructionAssignments = plannedBuildings.reduce((total, building) =>
    total + (building.constructionWorkers ?? 2), 0);
  const upgradeAssignments = plannedUpgrades.reduce((total, upgrade) =>
    total + (upgrade.constructionWorkers ?? 3), 0);
  const workingAgePopulation = population - children;
  const availableWorkers = workingAgePopulation
    - Object.values(workers).reduce((total, count) => total + count, 0)
    - constructionAssignments
    - upgradeAssignments;
  const ownedBuildings = buildings
    .filter(({ id }) => (buildingCounts[id] ?? 0) > 0)
    .sort((a, b) => Number(a.type === "housing") - Number(b.type === "housing"));
  const housingCapacity = ownedBuildings
    .filter(({ type }) => type === "housing")
    .reduce((total, { id, capacity }) => total + (capacity ?? 0) * buildingCounts[id], 0);
  const workforce = [
    ...ownedBuildings.filter(({ actions }) => actions).map(({ id, name }, index) => ({
      id, name, count: workers[id] ?? 0, color: workforceColors[index % workforceColors.length],
    })),
    { id: "construction", name: "Construction", count: constructionAssignments, color: "#aa671d" },
    { id: "upgrades", name: "Upgrades", count: upgradeAssignments, color: "#8a4970" },
    { id: "available", name: "Unassigned", count: availableWorkers, color: "#b5bbae" },
    { id: "children", name: "Children", count: children, color: "#7798b5" },
  ];
  const constructionCounts = new Map();
  const upgradeCounts = new Map();
  const availableResources = { ...kingdom.resources };
  for (const { id } of plannedBuildings) {
    constructionCounts.set(id, (constructionCounts.get(id) ?? 0) + 1);
  }
  for (const upgrade of plannedUpgrades) {
    const key = `${upgrade.buildingId}:${upgrade.becomes}`;
    const count = upgradeCounts.get(key)?.count ?? 0;
    upgradeCounts.set(key, { ...upgrade, count: count + 1 });
  }
  for (const { cost } of [...plannedBuildings, ...plannedUpgrades]) {
    for (const [resource, amount] of Object.entries(cost)) {
      availableResources[resource] = (availableResources[resource] ?? 0) - amount;
    }
  }
  const hasProjects = plannedBuildings.length > 0 || plannedUpgrades.length > 0;

  function canPlan(cost, crew) {
    return !complete && !submittingTurn && availableWorkers >= crew
      && Object.entries(cost).every(([resource, amount]) => (availableResources[resource] ?? 0) >= amount);
  }

  const buyableBuildingCount = shopGroups
    .flatMap(({ buildings: entries }) => entries)
    .filter(({ cost, constructionWorkers }) => canPlan(cost, constructionWorkers ?? 2))
    .length;

  return (
    <div className="kingdom-page kingdom-detail">
      <section className="kingdom-panel kingdom-resources-sidebar" aria-labelledby="kingdom-resources-heading">
        <h2 id="kingdom-resources-heading">Resources</h2>
        <dl className="kingdom-resource-bar">
          {resources.map(({ id, name }) => (
            <div key={id}>
              <dt>{name}</dt>
              <dd><RollingNumber value={availableResources[id] ?? 0} /></dd>
            </div>
          ))}
        </dl>
      </section>

      <header className="kingdom-header">
        <div className="kingdom-title">
          <h1>{kingdom.name}</h1>
          <p>Ruled by {user.username}</p>
        </div>
        <div className="kingdom-turn">
          <label htmlFor="kingdom-progress">
            {complete ? "Kingdom complete" : (
              <>Year <RollingNumber value={kingdom.turn + 1} /> of {totalTurns}</>
            )}
          </label>
          <progress id="kingdom-progress" value={kingdom.turn} max={totalTurns} />
          {complete && (
            <button type="button" className="btn btn-primary"
              onClick={() => completionDialog.current.showModal()}>
              View Final Results
            </button>
          )}
        </div>
        <dl className="kingdom-score">
          <dt>Total Points</dt>
          <dd>{kingdom.score == null ? "Unavailable" : <RollingNumber value={kingdom.score} />}</dd>
        </dl>
      </header>

      <div className="kingdom-overview">
        <div className="kingdom-main-column">

          <section className="kingdom-panel kingdom-buildings-card" aria-label="Buildings">
            <div className="kingdom-building-tabs" role="tablist" aria-label="Building views">
              <button id="owned-buildings-tab" type="button" role="tab" aria-selected={buildingTab === "owned"}
                aria-controls="owned-buildings-panel" tabIndex={buildingTab === "owned" ? 0 : -1}
                onClick={() => setBuildingTab("owned")}>Current Buildings</button>
              <button id="building-shop-tab" type="button" role="tab" aria-selected={buildingTab === "shop"}
                aria-controls="building-shop-panel" tabIndex={buildingTab === "shop" ? 0 : -1}
                onClick={() => setBuildingTab("shop")}>Building Shop ({buyableBuildingCount})</button>
            </div>
            <div className="kingdom-building-card-content">
              {buildingTab === "owned" ? <div id="owned-buildings-panel" role="tabpanel" aria-labelledby="owned-buildings-tab" tabIndex={0}>
                {/* <h2 id="kingdom-owned-heading">Current Buildings and Workers</h2> */}
                <p>
                  <strong>Population</strong>{" "}
                  <RollingNumber value={population} />/
                  <RollingNumber value={housingCapacity} />{" "}
                  (<RollingNumber value={workingAgePopulation} /> working age)
                </p>
                <div className="kingdom-workforce-bar" role="group" aria-label="Worker assignments">
                  {workforce.filter(({ count }) => count > 0).map(({ id, name, count, color }) => {
                    const label = `${name} ${count} (${Math.round(count * 100 / population)}%)`;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={label}
                        style={{ flexGrow: count, backgroundColor: color }}
                        onClick={(event) => event.currentTarget.focus()}
                      >
                        <span aria-hidden="true">{label}</span>
                      </button>
                    );
                  })}
                </div>
                {ownedBuildings.length === 0 ? <p>No buildings yet.</p> : (
                  <ul className="kingdom-building-list">
                    {ownedBuildings.map(({ id, name, actions, maxWorkers, upgrades }) => {
                      const quantity = buildingCounts[id] ?? 0;
                      const count = workers[id] ?? 0;
                      const capacity = maxWorkers * quantity;
                      const limit = Math.min(availableWorkers + count, capacity);
                      const queued = plannedUpgrades.filter(({ buildingId }) => buildingId === id).length;
                      function assignWorkers(next) {
                        setWorkers({ ...workers, [id]: Math.max(0, Math.min(limit, next)) });
                      }
                      return (
                        <li key={id}>
                          <strong>{name} ×{quantity}</strong>
                          {actions && (
                            <div className="kingdom-worker-control">
                              <label htmlFor={`workers-${id}`}>Workers <span className="kingdom-visually-hidden">for {name}</span></label>
                              <div className="kingdom-worker-stepper">
                                <button
                                  type="button"
                                  className="btn kingdom-worker-minus"
                                  aria-label={`Remove one worker from ${name}`}
                                  disabled={complete || submittingTurn || count <= 0}
                                  onClick={() => assignWorkers(count - 1)}
                                >−</button>
                                <input
                                  id={`workers-${id}`}
                                  type="number"
                                  min="0"
                                  max={limit}
                                  value={count}
                                  disabled={complete || submittingTurn}
                                  onChange={(event) => assignWorkers(Math.trunc(Number(event.target.value)))}
                                />
                                <button
                                  type="button"
                                  className="btn kingdom-worker-plus"
                                  aria-label={`Assign one more worker to ${name}`}
                                  disabled={complete || submittingTurn || count >= limit}
                                  onClick={() => assignWorkers(count + 1)}
                                >+</button>
                              </div>
                              <small>/{capacity} assigned</small>
                            </div>
                          )}
                          {upgrades?.map((upgrade) => {
                            const target = buildingsById.get(upgrade.becomes);
                            if (!target) return null;
                            const crew = upgrade.constructionWorkers ?? 3;
                            const canUpgrade = queued < quantity && canPlan(upgrade.cost, crew);
                            const costsId = `upgrade-costs-${id}-${upgrade.becomes}`;
                            return (
                              <div key={upgrade.becomes} className="kingdom-building-upgrade">
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  aria-disabled={!canUpgrade}
                                  aria-describedby={costsId}
                                  onClick={() => {
                                    if (canUpgrade) {
                                      setPlannedUpgrades((current) => [...current, { ...upgrade, buildingId: id }]);
                                    }
                                  }}
                                >
                                  Upgrade to {target.name}
                                </button>
                                <div id={costsId} className="kingdom-upgrade-costs" role="tooltip">
                                  <ProjectCosts cost={upgrade.cost} crew={crew}
                                    availableResources={availableResources} availableWorkers={availableWorkers} />
                                </div>
                              </div>
                            );
                          })}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div> : <div id="building-shop-panel" role="tabpanel" aria-labelledby="building-shop-tab" tabIndex={0}>
                <section className="kingdom-shop" aria-labelledby="kingdom-buildings-heading">
                  {/* <h2 id="kingdom-buildings-heading">Building Shop</h2> */}
                  {shopGroups.filter(({ buildings }) => buildings.length > 0).map(({ type, name, buildings: entries }) => (
                    <div key={type} className="kingdom-shop-group">
                      <h3>{name}</h3>
                      <ul className="kingdom-catalog">
                        {entries.map((building) => (
                          <li key={building.id}>
                            <div className="kingdom-shop-card-heading">
                              <h4>
                                {building.name}
                              </h4>
                              <button
                                type="button"
                                className="kingdom-building-info"
                                aria-label={`About ${building.name}`}
                                aria-haspopup="dialog"
                                onClick={() => {
                                  setBuildingInfo(building);
                                  buildingInfoDialog.current.showModal();
                                }}
                              >
                                <span aria-hidden="true">i</span>
                              </button>
                            </div>
                            <ProjectCosts cost={building.cost} crew={building.constructionWorkers ?? 2}
                              availableResources={availableResources} availableWorkers={availableWorkers} />
                            <small className="kingdom-shop-owned-count">
                              Owned: {buildingCounts[building.id] ?? 0}
                            </small>
                            <button
                              type="button"
                              className="btn btn-primary"
                              aria-label={`Plan ${building.name}`}
                              disabled={!canPlan(building.cost, building.constructionWorkers ?? 2)}
                              onClick={() => setPlannedBuildings([...plannedBuildings, building])}
                            >
                              Plan
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              </div>}
            </div>

          </section>

        </div>
      </div>

      <section className="kingdom-panel kingdom-submit" aria-labelledby="kingdom-actions-heading">
        <h2 id="kingdom-actions-heading">Submit Turn</h2>
        <p role="status">
          {hasProjects
            ? "Resource totals reflect the cost of planned builds and upgrades."
            : "No builds or upgrades planned."}
        </p>
        {hasProjects && (
          <ul className="kingdom-plans" aria-label="Planned construction and upgrades" tabIndex={0}>
            {buildings.filter(({ id }) => constructionCounts.has(id)).map(({ id, name }) => (
              <li key={id}>
                <span>Construct {name} ×{constructionCounts.get(id)}</span>
                <button
                  type="button"
                  className="btn"
                  aria-label={`Remove one ${name} from construction queue`}
                  disabled={submittingTurn}
                  onClick={() => setPlannedBuildings((current) => {
                    const index = current.findIndex((building) => building.id === id);
                    return current.filter((_, item) => item !== index);
                  })}
                >
                  Remove one
                </button>
              </li>
            ))}
            {[...upgradeCounts].map(([key, { buildingId, becomes, count }]) => (
              <li key={key}>
                <span>Upgrade {buildingsById.get(buildingId).name} to {buildingsById.get(becomes).name} ×{count}</span>
                <button
                  type="button"
                  className="btn"
                  aria-label={`Remove one ${buildingsById.get(becomes).name} upgrade`}
                  disabled={submittingTurn}
                  onClick={() => setPlannedUpgrades((current) => {
                    const index = current.findIndex((upgrade) =>
                      upgrade.buildingId === buildingId && upgrade.becomes === becomes);
                    return current.filter((_, item) => item !== index);
                  })}
                >
                  Remove one
                </button>
              </li>
            ))}
          </ul>
        )}
        {turnError && <p role="alert" className="error-message">{turnError}</p>}
        <div className="kingdom-action-buttons">
          <button type="button" className="btn btn-primary" disabled={complete || submittingTurn}
            onClick={submitTurn}>
            {submittingTurn ? "Submitting…" : "Submit turn"}
          </button>
        </div>
      </section>

      {complete && (
        <dialog ref={completionDialog} className="kingdom-building-dialog kingdom-completion-dialog"
          aria-labelledby="kingdom-completion-title">
          <h2 id="kingdom-completion-title">{kingdom.name} Completed</h2>
          <dl className="kingdom-completion-totals">
            <div><dt>Final Score</dt><dd>{kingdom.score ?? "Unavailable"}</dd></div>
            <div><dt>Population</dt><dd>{population}</dd></div>
          </dl>
          <h3>Final Buildings</h3>
          <dl className="kingdom-completion-buildings">
            {buildings.map(({ id, name }) => (
              <div key={id}><dt>{name}</dt><dd>{buildingCounts[id] ?? 0}</dd></div>
            ))}
          </dl>
          <form method="dialog"><button className="btn btn-primary">Close</button></form>
        </dialog>
      )}

      <dialog ref={buildingInfoDialog} className="kingdom-building-dialog"
        aria-labelledby="kingdom-building-info-title"
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const dialog = event.currentTarget;
          const { left, right, top, bottom } = dialog.getBoundingClientRect();
          const { clientX, clientY } = event;
          if (clientX < left || clientX >= right || clientY < top || clientY >= bottom) {
            dialog.close();
          }
        }}
      >
        <h2 id="kingdom-building-info-title">{buildingInfo?.name}</h2>
        <p>{buildingInfo?.description || "No description available."}</p>
        {buildingInfo && buildingFacts(buildingInfo).length > 0 && (
          <dl className="kingdom-building-facts">
            {buildingFacts(buildingInfo).map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <form method="dialog"><button className="btn">Close</button></form>
      </dialog>

    </div>
  );
}

export default Kingdom;
