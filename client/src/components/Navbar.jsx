import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router";
import { useAuth } from "../hooks/useAuth";
import logo from "../assets/castle-icon.png";

function Navbar() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);

  function closeMenu() {
    setOpen(false);
    toggleRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;

    function handleEscape(event) {
      if (event.key === "Escape") closeMenu();
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open]);

  const isAuthPage =
    location.pathname === "/login" || location.pathname === "/register";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    closeMenu();
    setUser(null);
    navigate("/login");
  }

  return (
    <>
      {open && <div className="navbar-backdrop" aria-hidden="true" onClick={closeMenu} />}
      <aside className={open ? "navbar-drawer navbar-drawer-open" : "navbar-drawer"}>
        <button
          type="button"
          ref={toggleRef}
          className="navbar-toggle"
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
          aria-controls="site-navigation"
          onClick={() => setOpen(!open)}
        >
          <span aria-hidden="true">{open ? "‹" : "›"}</span>
        </button>
        <nav id="site-navigation" className="navbar" aria-label="Main navigation" inert={!open}>
          <div className="navbar-brand">
            <Link to="/" onClick={closeMenu}><img src={logo} alt="Home" className="navbar-logo pixel-art" /></Link>
          </div>
          {!isAuthPage && (
            <div className="navbar-links">
              <Link to="/" onClick={closeMenu}>Home</Link>
              {user ? (
                <>
                  <Link to="/kingdom" onClick={closeMenu}>Kingdoms</Link>
                  <span className="navbar-user">Hi, {user.username}</span>
                  <button onClick={handleLogout} className="btn btn-logout">
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={closeMenu}>Login</Link>
                  <Link to="/register" onClick={closeMenu}>Register</Link>
                </>
              )}
            </div>
          )}
        </nav>
      </aside>
    </>
  );
}

export default Navbar;
