import React from "react";
import { useAuth } from "../AuthContext/authContext";
import { Navigate } from "react-router-dom";

function ProtectedRoutes({ children }) {
  let { user, loading } = useAuth();
  if (loading) return <p>Loading....</p>;
  if (!user) return <Navigate to="/login" replace/>;
  return children;
}

export default ProtectedRoutes;
