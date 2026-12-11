import { useState } from "react";
import resources from "../../../server/game_data/resources.json";

function BuildingEditor() {
  const [selectedResource, setSelectedResource] = useState("");
  const [costEntries, setCostEntries] = useState([]);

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
      </form>
    </section>
  );
}

export default BuildingEditor;
