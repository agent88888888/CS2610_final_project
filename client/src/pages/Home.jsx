import { useEffect, useState } from "react";
import "./Home.css";

function Home() {
  const [kingdoms, setKingdoms] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadLeaderboard() {
      try {
        const response = await fetch("/api/leaderboard", { signal: controller.signal });
        if (!response.ok) throw new Error("Leaderboard request failed.");
        const data = await response.json();
        if (!controller.signal.aborted) setKingdoms(data.kingdoms);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }

    loadLeaderboard();
    return () => controller.abort();
  }, []);

  return (
    <section className="leaderboard" aria-labelledby="leaderboard-title">
      <header>
        <h1 id="leaderboard-title">Kingdom Leaderboard</h1>
        <p>Top 10 Kingdoms By Score</p>
      </header>
      {error && <p className="error-message" role="alert">Could not load the leaderboard.</p>}
      {kingdoms === null && !error && <p role="status">Loading leaderboard…</p>}
      {kingdoms?.length === 0 && <p>No kingdoms yet.</p>}
      {kingdoms?.length > 0 && (
        <div className="leaderboard-table" role="region" aria-labelledby="leaderboard-title" tabIndex={0}>
          <table aria-labelledby="leaderboard-title">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Kingdom</th>
                <th scope="col">Owner</th>
                <th scope="col">Score</th>
                <th scope="col">Turns Completed</th>
                <th scope="col">Buildings</th>
                <th scope="col">Population</th>
              </tr>
            </thead>
            <tbody>
              {kingdoms.map((kingdom, index) => (
                <tr key={kingdom.id}>
                  <td>{index + 1}</td>
                  <th scope="row">{kingdom.name}</th>
                  <td>{kingdom.owner}</td>
                  <td className="leaderboard-score">{kingdom.score.toLocaleString()}</td>
                  <td>{kingdom.turn}</td>
                  <td>{kingdom.buildingCount.toLocaleString()}</td>
                  <td>{kingdom.population.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default Home;
