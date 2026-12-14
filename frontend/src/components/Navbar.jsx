import "remixicon/fonts/remixicon.css";
import Button from "./Button";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext/authContext";
import api from "../api/api";

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b5e]";

const NAV_LINKS = [
  { label: "Home", path: "/dashboard" },
  { label: "Library", path: "/library" },
  { label: "Collections", path: "/collections" },
  { label: "Tags", path: "/tags" },
  { label: "Ask Brain", path: "/chat" },
];

function Navbar() {
  const { setUser, user, loading } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleLogout = async () => {
    try {
      await api.post("/logout");
    } finally {
      setUser(null);
      navigate("/login", { replace: true });
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-stone-200 bg-white/80 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link
          to="/dashboard"
          className={`flex items-center gap-2 rounded ${FOCUS_RING}`}
        >
          <i
            className="ri-brain-line text-2xl text-[#0f6b5e]"
            aria-hidden="true"
          ></i>
          <h3 className="text-xl font-extrabold tracking-tight text-stone-900">
            SecondBrain
          </h3>
        </Link>

        {loading ? null : user ? (
          <>
            <div className="hidden items-center gap-2 md:flex">
              {NAV_LINKS.map(({ label, path }) => {
                const current = pathname === path;

                return (
                  <Link
                    key={label}
                    to={path}
                    aria-current={current ? "page" : undefined}
                    className={`border-b-2 px-3 py-1.5 text-sm font-medium transition-colors ${FOCUS_RING} ${
                      current
                        ? "border-[#0f6b5e] text-[#0f6b5e]"
                        : "border-transparent text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-stone-700">
                <i
                  className="ri-account-circle-line text-3xl text-stone-500"
                  aria-hidden="true"
                ></i>
                <p className="hidden text-sm font-medium sm:block">
                  {user.full_name}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className={`cursor-pointer rounded-full border border-stone-300 px-4 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900 ${FOCUS_RING}`}
              >
                Logout
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button title="Login" />
            </Link>
            <Link to="/signup">
              <Button title="Signup" />
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}

export default Navbar;
