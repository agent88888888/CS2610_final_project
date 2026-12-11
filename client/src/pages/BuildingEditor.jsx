import { useRef, useState } from "react";
import resources from "../../../server/game_data/resources.json";
import buildings from "../../../server/game_data/buildings.json";

const actionTypes = [
  ...new Set(buildings.flatMap((building) => (building.actions || []).map((action) => action.type))),
];
const actionTriggers = [
  ...new Set(buildings.flatMap((building) => (building.actions || []).map((action) => action.trigger))),
];

function ActionResourceList({ actionKey, direction, entries, onAdd, onCountChange, onRemove }) {
  const [selectedResource, setSelectedResource] = useState("");
  const availableResources = resources.filter(
    (resource) => !entries.some((entry) => entry.resourceId === resource.id)
  );
  const title = direction === "in" ? "Input Resources (in)" : "Output Resources (out)";

  function addSelectedResource() {
    if (!selectedResource || entries.some((entry) => entry.resourceId === selectedResource)) {
      return;
    }

    onAdd(selectedResource);
    setSelectedResource("");
  }

  return (
    <div className="action-resource-list">
      <h3>{title}</h3>
      <div className="cost-add-controls">
        <label htmlFor={`action-${actionKey}-${direction}-resource`}>Resource</label>
        <select
          id={`action-${actionKey}-${direction}-resource`}
          value={selectedResource}
          onChange={(event) => setSelectedResource(event.target.value)}
          required={entries.length === 0}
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
        const countId = `action-${actionKey}-${direction}-count-${entry.resourceId}`;

        return (
          <div className="cost-entry" key={entry.resourceId}>
            <label htmlFor={countId}>{resource.name}</label>
            <input
              id={countId}
              type="number"
              value={entry.count}
              onChange={(event) => onCountChange(entry.resourceId, event.target.value)}
              required
            />
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onRemove(entry.resourceId)}
              aria-label={`Delete ${resource.name} ${direction} amount`}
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
  const [selectedResource, setSelectedResource] = useState("");
  const [costEntries, setCostEntries] = useState([]);
  const [actionEntries, setActionEntries] = useState([]);
  const nextActionKey = useRef(1);

  const availableResources = resources.filter(
    (resource) => !costEntries.some((entry) => entry.resourceId === resource.id)
  );

  function addCostEntry() {
    if (!selectedResource || costEntries.some((entry) => entry.resourceId === selectedResource)) {
      return;
    }

    setCostEntries((entries) => [...entries, { resourceId: selectedResource, count: "" }]);
    setSelectedResource("");
  }

  function updateCostCount(resourceId, count) {
    setCostEntries((entries) =>
      entries.map((entry) =>
        entry.resourceId === resourceId ? { ...entry, count } : entry
      )
    );
  }

  function removeCostEntry(resourceId) {
    setCostEntries((entries) => entries.filter((entry) => entry.resourceId !== resourceId));
  }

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

  return (
    <section className="building-editor-page">
      <h1>Building Editor</h1>
      <form>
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

          <div className="cost-add-controls">
            <label htmlFor="cost-resource">Resource</label>
            <select
              id="cost-resource"
              value={selectedResource}
              onChange={(event) => setSelectedResource(event.target.value)}
            >
              <option value="">Select a resource</option>
              {availableResources.map((resource) => (
                <option key={resource.id} value={resource.id}>
                  {resource.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-primary"
              onClick={addCostEntry}
              disabled={!selectedResource}
            >
              Add
            </button>
          </div>

          {costEntries.map((entry) => {
            const resource = resources.find((item) => item.id === entry.resourceId);

            return (
              <div className="cost-entry" key={entry.resourceId}>
                <label htmlFor={`cost-count-${entry.resourceId}`}>{resource.name}</label>
                <input
                  id={`cost-count-${entry.resourceId}`}
                  type="number"
                  value={entry.count}
                  onChange={(event) => updateCostCount(entry.resourceId, event.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => removeCostEntry(entry.resourceId)}
                  aria-label={`Delete ${resource.name} cost`}
                >
                  Delete
                </button>
              </div>
            );
          })}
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
                  <ActionResourceList
                    actionKey={entry.key}
                    direction="in"
                    entries={entry.in}
                    onAdd={(resourceId) => addActionResource(entry.key, "in", resourceId)}
                    onCountChange={(resourceId, count) =>
                      updateActionResourceCount(entry.key, "in", resourceId, count)
                    }
                    onRemove={(resourceId) => removeActionResource(entry.key, "in", resourceId)}
                  />
                  <ActionResourceList
                    actionKey={entry.key}
                    direction="out"
                    entries={entry.out}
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
      </form>
    </section>
  );
}

export default BuildingEditor;
