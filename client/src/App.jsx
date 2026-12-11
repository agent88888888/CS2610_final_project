import { Navigate, Routes, Route } from "react-router";
import { useAuth } from "./hooks/useAuth";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Kingdom from "./pages/Kingdom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import BuildingEditor from "./pages/BuildingEditor";
import DeveloperToolsDisabled from "./pages/DeveloperToolsDisabled";

function App() {
  const { loading } = useAuth();

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/kingdom/*" element={<Kingdom />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/building-editor"
            element={
              import.meta.env.DEV ? (
                <BuildingEditor />
              ) : (
                <Navigate to="/developer-tools-disabled" replace />
              )
            }
          />
          <Route path="/developer-tools-disabled" element={<DeveloperToolsDisabled />} />
        </Routes>
      </main>
    </>
  );
}

export default App;
