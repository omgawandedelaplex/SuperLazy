import { useEffect, useState } from "react";
import Login from "./components/Login";
import Navbar from "./components/Navbar";
import { Link, Route, Routes } from "react-router-dom";
import Dashboard from "./components/Dashboard";
import ProtectedRoutes from "./components/ProtectedRoutes";
import Signup from "./components/Signup";
import ItemDetail from "./components/ItemDetail";

function App() {
  return (
    <>
      <div>
        <Navbar />
        <Routes>
          <Route path="/login" element={<Login></Login>}></Route>
          <Route path="/signup" element={<Signup/>}></Route>

          <Route
            path="/dashboard"
            element={
              <ProtectedRoutes>
                <Dashboard />
              </ProtectedRoutes>
            }
          ></Route>
          <Route
            path="/items/:itemId"
            element={
              <ProtectedRoutes>
                <ItemDetail />
              </ProtectedRoutes>
            }
          ></Route>
        </Routes>
      </div>
    </>
  );
}

export default App;
