function BuildingEditor() {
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
      </form>
    </section>
  );
}

export default BuildingEditor;
