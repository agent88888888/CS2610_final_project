import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useMatch } from "react-router";
import { useAuth } from "../hooks/useAuth";
import logo from "../assets/castle-icon.png";
import menuIcon from "../assets/menu-icon.png";

function Navbar() {
  const { user } = useAuth();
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
  const usesCornerMenu = Boolean(useMatch("/kingdom/:id"));
  const isKingdomDashboard = Boolean(useMatch("/kingdom"));
  const tabFollowsDrawer = location.pathname === "/" || isKingdomDashboard;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.replace("/");
  }

  return (
    <>
      {open && <div className="navbar-backdrop" aria-hidden="true" onClick={closeMenu} />}
      <aside className={open ? "navbar-drawer navbar-drawer-open" : "navbar-drawer"}>
        <nav
          id="site-navigation"
          className={`navbar${usesCornerMenu ? " navbar-kingdom" : ""}`}
          aria-label="Main navigation"
          inert={!open}
        >
          <div className="navbar-brand">
            <Link to="/" onClick={closeMenu}><img src={logo} alt="Home" className="navbar-logo pixel-art" /></Link>
          </div>
          <div className="navbar-links">
            <Link to="/" onClick={closeMenu}>Home</Link>
            {!isAuthPage && (user ? (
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
            ))}
          </div>
        </nav>
      </aside>
      <button
        type="button"
        ref={toggleRef}
        className={`navbar-toggle${usesCornerMenu ? " navbar-toggle-kingdom" : ""}${tabFollowsDrawer ? " navbar-toggle-drawer-tab" : ""}${open ? " navbar-toggle-open" : ""}`}
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="site-navigation"
        onClick={() => setOpen(!open)}
      >
        <span className="navbar-toggle-content">
          <img src={menuIcon} alt="" aria-hidden="true" className="navbar-menu-icon" />
          {usesCornerMenu && (
            <span className="navbar-menu-label" aria-hidden="true">Menu</span>
          )}
        </span>
      </button>
    </>
  );
}

export default Navbar;
