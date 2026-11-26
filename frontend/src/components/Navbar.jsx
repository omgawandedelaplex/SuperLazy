import React from "react";
import "remixicon/fonts/remixicon.css";
import Button from "./Button";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext/authContext";
import api from "../api/api"; 

function Navbar() {
  const { setUser, user, loading } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await api.post("/logout");
    } finally {
      setUser(null);
      navigate("/login", { replace: true });
    }
  };

  const navLinks = ["Home", "Library", "Collections", "Tags", "Ask Brain"];

  return (
    <header className=" sticky top-0 z-50 bg-white/80 backdrop-blur border-b border-gray-200">
      <nav className=" mx-auto flex h-16 max-w-7xl items-center justify-between px-6">    
        <Link to="/" className="flex items-center gap-2">
          <i className="ri-brain-line text-2xl text-blue-600"></i>
          <h3 className="text-xl font-extrabold tracking-tight text-gray-900">
            SecondBrain
          </h3>
        </Link>

        {loading ? null : user ? (
          <>
            
            <div className="hidden md:flex items-center gap-1">
              {navLinks.map((item) => (
                <a
                  key={item}
                  href="#"
                  className="rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-blue-50 hover:text-blue-600"
                >
                  {item}
                </a>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-gray-700">
                <i className="ri-account-circle-line text-3xl text-gray-500"></i>
                <p className="hidden sm:block text-sm font-medium">
                  {user.full_name}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 active:scale-95"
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