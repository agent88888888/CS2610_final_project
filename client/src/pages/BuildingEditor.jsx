import { useRef, useState } from "react";
import resources from "../../../server/game_data/resources.json";
import buildings from "../../../server/game_data/buildings.json";

const actionTypes = [
  ...new Set(buildings.flatMap((building) => (building.actions || []).map((action) => action.type))),
];
const actionTriggers = [
  ...new Set(buildings.flatMap((building) => (building.actions || []).map((action) => action.trigger))),
];

function ResourceAmountEditor({ idPrefix, title, entries, onAdd, onCountChange, onRemove, required = false }) {
  const [selectedResource, setSelectedResource] = useState("");
  const availableResources = resources.filter(
    (resource) => !entries.some((entry) => entry.resourceId === resource.id)
  );

  function addSelectedResource() {
    if (!selectedResource || entries.some((entry) => entry.resourceId === selectedResource)) {
      return;
    }

    onAdd(selectedResource);
    setSelectedResource("");
  }

  return (
    <div className="resource-amount-editor">
      {title && <h3>{title}</h3>}
      <div className="cost-add-controls">
        <label htmlFor={`${idPrefix}-resource`}>Resource</label>
        <select
          id={`${idPrefix}-resource`}
          value={selectedResource}
          onChange={(event) => setSelectedResource(event.target.value)}
          required={required && entries.length === 0}
        >
          <option value="">Select a resource</option>
          {availableResources.map((resource) => (
            <option key={resource.id} value={resource.id}>{resource.name}</option>
          ))}
        </select>
        <button
          type="button"
          className="btn btn-primary"
          onClick={addSelectedResource}
          disabled={!selectedResource}
        >
          Add
        </button>
      </div>

      {entries.map((entry) => {
        const resource = resources.find((item) => item.id === entry.resourceId);
        const countId = `${idPrefix}-count-${entry.resourceId}`;

        return (
          <div className="cost-entry" key={entry.resourceId}>
            <label htmlFor={countId}>{resource.name}</label>
            <input
              id={countId}
              type="number"
              value={entry.count}
              onChange={(event) => onCountChange(entry.resourceId, event.target.value)}
              required={required}
            />
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onRemove(entry.resourceId)}
              aria-label={`Delete ${resource.name} amount`}
            >
              Delete
            </button>
          </div>
        );
      })}
    </div>
  );
}

function BuildingEditor() {
  const [submitMessage, setSubmitMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [costEntries, setCostEntries] = useState([]);
  const [actionEntries, setActionEntries] = useState([]);
  const [upgradeEntries, setUpgradeEntries] = useState([]);
  const nextActionKey = useRef(1);
  const nextUpgradeKey = useRef(1);

  function addActionEntry() {
    const key = nextActionKey.current++;
    setActionEntries((entries) => [
      ...entries,
      { key, trigger: "", type: "", resource: "", count: "", in: [], out: [] },
    ]);
  }

  function updateActionEntry(key, field, value) {
    setActionEntries((entries) =>
      entries.map((entry) => (entry.key === key ? { ...entry, [field]: value } : entry))
    );
  }

  function removeActionEntry(key) {
    setActionEntries((entries) => entries.filter((entry) => entry.key !== key));
  }

  function addUpgradeEntry() {
    const key = nextUpgradeKey.current++;
    setUpgradeEntries((entries) => [...entries, { key, becomes: "", cost: [] }]);
  }

  function updateUpgradeEntry(key, field, value) {
    setUpgradeEntries((entries) =>
      entries.map((entry) => (entry.key === key ? { ...entry, [field]: value } : entry))
    );
  }

  function removeUpgradeEntry(key) {
    setUpgradeEntries((entries) => entries.filter((entry) => entry.key !== key));
  }

  function addResourceAmount(setEntries, resourceId) {
    setEntries((entries) =>
      entries.some((entry) => entry.resourceId === resourceId)
        ? entries
        : [...entries, { resourceId, count: "" }]
    );
  }

  function updateResourceAmount(setEntries, resourceId, count) {
    setEntries((entries) =>
      entries.map((entry) => entry.resourceId === resourceId ? { ...entry, count } : entry)
    );
  }

  function removeResourceAmount(setEntries, resourceId) {
    setEntries((entries) => entries.filter((entry) => entry.resourceId !== resourceId));
  }

  function updateUpgradeCost(upgradeKey, operation, resourceId, count) {
    setUpgradeEntries((entries) =>
      entries.map((entry) => {
        if (entry.key !== upgradeKey) return entry;
        if (operation === "add") {
          if (entry.cost.some((item) => item.resourceId === resourceId)) return entry;
          return { ...entry, cost: [...entry.cost, { resourceId, count: "" }] };
        }
        if (operation === "remove") {
          return { ...entry, cost: entry.cost.filter((item) => item.resourceId !== resourceId) };
        }
        return {
          ...entry,
          cost: entry.cost.map((item) =>
            item.resourceId === resourceId ? { ...item, count } : item
          ),
        };
      })
    );
  }

  function addActionResource(actionKey, direction, resourceId) {
    setActionEntries((entries) =>
      entries.map((entry) =>
        entry.key === actionKey && !entry[direction].some((item) => item.resourceId === resourceId)
          ? { ...entry, [direction]: [...entry[direction], { resourceId, count: "" }] }
          : entry
      )
    );
  }

  function updateActionResourceCount(actionKey, direction, resourceId, count) {
    setActionEntries((entries) =>
      entries.map((entry) =>
        entry.key === actionKey
          ? {
              ...entry,
              [direction]: entry[direction].map((item) =>
                item.resourceId === resourceId ? { ...item, count } : item
              ),
            }
          : entry
      )
    );
  }

  function removeActionResource(actionKey, direction, resourceId) {
    setActionEntries((entries) =>
      entries.map((entry) =>
        entry.key === actionKey
          ? {
              ...entry,
              [direction]: entry[direction].filter((item) => item.resourceId !== resourceId),
            }
          : entry
      )
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitMessage("");

    const formData = new FormData(event.currentTarget);
    const optionalNumber = (name) => {
      const value = formData.get(name);
      return value === "" ? undefined : Number(value);
    };
    const amountsToObject = (entries) => Object.fromEntries(
      entries.filter((entry) => entry.count !== "")
        .map((entry) => [entry.resourceId, Number(entry.count)])
    );

    const building = {
      id: formData.get("id").trim(),
      type: formData.get("type"),
      name: formData.get("name").trim(),
      description: formData.get("description").trim(),
      cost: amountsToObject(costEntries),
    };

    const minWorkers = optionalNumber("minWorkers");
    const maxWorkers = optionalNumber("maxWorkers");
    const capacity = optionalNumber("capacity");
    if (minWorkers !== undefined) building.minWorkers = minWorkers;
    if (maxWorkers !== undefined) building.maxWorkers = maxWorkers;
    if (capacity !== undefined) building.capacity = capacity;

    if (actionEntries.length > 0) {
      building.actions = actionEntries.map((entry) => {
        const action = { trigger: entry.trigger, type: entry.type };
        if (entry.type === "giveResource") {
          action.resource = entry.resource;
          action.count = Number(entry.count);
        } else if (entry.type === "craftResource") {
          action.in = amountsToObject(entry.in);
          action.out = amountsToObject(entry.out);
        }
        return action;
      });
    }

    if (upgradeEntries.length > 0) {
      building.upgrades = upgradeEntries.map((entry) => ({
        becomes: entry.becomes,
        cost: amountsToObject(entry.cost),
      }));
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/game-data/buildings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(building),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Could not save the building.");
      }
      setSubmitMessage(result.message || "Building saved.");
    } catch (error) {
      setSubmitMessage(error.message || "Could not save the building.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="building-editor-page">
      <h1>Building Editor</h1>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="building-id">ID</label>
          <p className="field-description">A unique id, no caps, underscores</p>
          <input id="building-id" name="id" type="text" required />
        </div>

        <div className="form-group">
          <label htmlFor="building-type">Type</label>
          <p className="field-description">The general type of building</p>
          <select id="building-type" name="type" defaultValue="" required>
            <option value="" disabled>
              Select a type
            </option>
            <option value="source">Source</option>
            <option value="housing">Housing</option>
            <option value="factory">Factory</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="building-name">Name</label>
          <p className="field-description">The displayed name</p>
          <input id="building-name" name="name" type="text" required />
        </div>

        <div className="form-group">
          <label htmlFor="building-description">Description</label>
          <p className="field-description">The displayed description</p>
          <input id="building-description" name="description" type="text" />
        </div>

        <div className="form-group">
          <label htmlFor="building-min-workers">Min Workers</label>
          <p className="field-description">For sources and factories only</p>
          <input id="building-min-workers" name="minWorkers" type="number" />
        </div>

        <div className="form-group">
          <label htmlFor="building-max-workers">Max Workers</label>
          <p className="field-description">For sources and factories only</p>
          <input id="building-max-workers" name="maxWorkers" type="number" />
        </div>

        <div className="form-group">
          <label htmlFor="building-capacity">Capacity</label>
          <p className="field-description">For housing only</p>
          <input id="building-capacity" name="capacity" type="number" />
        </div>

        <section className="cost-card" aria-labelledby="building-cost-heading">
          <h2 id="building-cost-heading">Cost</h2>
          <p className="field-description">Resources required to build this building.</p>
          <ResourceAmountEditor
            idPrefix="building-cost"
            entries={costEntries}
            onAdd={(resourceId) => addResourceAmount(setCostEntries, resourceId)}
            onCountChange={(resourceId, count) => updateResourceAmount(setCostEntries, resourceId, count)}
            onRemove={(resourceId) => removeResourceAmount(setCostEntries, resourceId)}
          />
        </section>

        <section className="cost-card" aria-labelledby="building-actions-heading">
          <h2 id="building-actions-heading">Actions</h2>
          <p className="field-description">Effects this building applies during the game.</p>
          <button type="button" className="btn btn-primary" onClick={addActionEntry}>
            Add Action
          </button>

          {actionEntries.map((entry) => (
            <div className="action-entry" key={entry.key}>
              <div className="action-field">
                <label htmlFor={`action-trigger-${entry.key}`}>Trigger</label>
                <select
                  id={`action-trigger-${entry.key}`}
                  value={entry.trigger}
                  onChange={(event) => updateActionEntry(entry.key, "trigger", event.target.value)}
                  required
                >
                  <option value="">Select a trigger</option>
                  {actionTriggers.map((trigger) => (
                    <option key={trigger} value={trigger}>{trigger}</option>
                  ))}
                </select>
              </div>

              <div className="action-field">
                <label htmlFor={`action-type-${entry.key}`}>Type</label>
                <select
                  id={`action-type-${entry.key}`}
                  value={entry.type}
                  onChange={(event) => updateActionEntry(entry.key, "type", event.target.value)}
                  required
                >
                  <option value="">Select an action type</option>
                  {actionTypes.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {entry.type === "giveResource" && (
                <>
                  <div className="action-field">
                    <label htmlFor={`action-resource-${entry.key}`}>Resource</label>
                    <select
                      id={`action-resource-${entry.key}`}
                      value={entry.resource}
                      onChange={(event) => updateActionEntry(entry.key, "resource", event.target.value)}
                      required
                    >
                      <option value="">Select a resource</option>
                      {resources.map((resource) => (
                        <option key={resource.id} value={resource.id}>{resource.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="action-field">
                    <label htmlFor={`action-count-${entry.key}`}>Count</label>
                    <input
                      id={`action-count-${entry.key}`}
                      type="number"
                      value={entry.count}
                      onChange={(event) => updateActionEntry(entry.key, "count", event.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              {entry.type === "craftResource" && (
                <div className="action-resource-fields">
                  <ResourceAmountEditor
                    idPrefix={`action-${entry.key}-in`}
                    title="Input Resources (in)"
                    entries={entry.in}
                    required
                    onAdd={(resourceId) => addActionResource(entry.key, "in", resourceId)}
                    onCountChange={(resourceId, count) =>
                      updateActionResourceCount(entry.key, "in", resourceId, count)
                    }
                    onRemove={(resourceId) => removeActionResource(entry.key, "in", resourceId)}
                  />
                  <ResourceAmountEditor
                    idPrefix={`action-${entry.key}-out`}
                    title="Output Resources (out)"
                    entries={entry.out}
                    required
                    onAdd={(resourceId) => addActionResource(entry.key, "out", resourceId)}
                    onCountChange={(resourceId, count) =>
                      updateActionResourceCount(entry.key, "out", resourceId, count)
                    }
                    onRemove={(resourceId) => removeActionResource(entry.key, "out", resourceId)}
                  />
                </div>
              )}

              <button
                type="button"
                className="btn btn-danger"
                onClick={() => removeActionEntry(entry.key)}
                aria-label="Delete action"
              >
                Delete Action
              </button>
            </div>
          ))}
        </section>

        <section className="cost-card" aria-labelledby="building-upgrades-heading">
          <h2 id="building-upgrades-heading">Upgrades</h2>
          <p className="field-description">Buildings this building can upgrade into.</p>
          <button type="button" className="btn btn-primary" onClick={addUpgradeEntry}>
            Add Upgrade
          </button>

          {upgradeEntries.map((entry) => (
            <div className="upgrade-entry" key={entry.key}>
              <div className="action-field">
                <label htmlFor={`upgrade-becomes-${entry.key}`}>Becomes</label>
                <select
                  id={`upgrade-becomes-${entry.key}`}
                  value={entry.becomes}
                  onChange={(event) => updateUpgradeEntry(entry.key, "becomes", event.target.value)}
                  required
                >
                  <option value="">Select a building</option>
                  {buildings.map((building) => (
                    <option key={building.id} value={building.id}>{building.name}</option>
                  ))}
                </select>
              </div>

              <div className="upgrade-cost">
                <h3>Upgrade Cost</h3>
                <ResourceAmountEditor
                  idPrefix={`upgrade-${entry.key}-cost`}
                  entries={entry.cost}
                  onAdd={(resourceId) => updateUpgradeCost(entry.key, "add", resourceId)}
                  onCountChange={(resourceId, count) =>
                    updateUpgradeCost(entry.key, "count", resourceId, count)
                  }
                  onRemove={(resourceId) => updateUpgradeCost(entry.key, "remove", resourceId)}
                />
              </div>

              <button
                type="button"
                className="btn btn-danger"
                onClick={() => removeUpgradeEntry(entry.key)}
                aria-label="Delete upgrade"
              >
                Delete Upgrade
              </button>
            </div>
          ))}
        </section>

        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Save Building"}
        </button>
        {submitMessage && <p role="status">{submitMessage}</p>}
      </form>
    </section>
  );
}

export default BuildingEditor;
