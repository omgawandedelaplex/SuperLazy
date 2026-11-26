import React, { useRef, useState } from "react";
import Button from "./Button";
import api from "../api/api";
import { useAuth } from "../AuthContext/authContext";
import { useNavigate } from "react-router-dom";

function Signup() {
  let [submitting, setSubmitting] = useState(false);
  let [error, setError] = useState("");
  let [email, setEmail] = useState("");
  let [full_name, setName] = useState("");
  let [password, setPassword] = useState("");
  let { user, setUser, loading } = useAuth();
  let navigate = useNavigate();
  let handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    
    try {
      await api.post("/register", { full_name, email, password });
      navigate("/login", { replace: true });
      setName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(err.response?.data.detail || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
    console.log(user);
    console.log(loading);
  };

  return (
    <>
      <div className="flex justify-center items-center h-1/2 mt-30">
        <form onSubmit={handleSubmit}>
          <div className="border-2 rounded-md border-gray-600 w-xl h-1/2 p-4 flex flex-col gap-2 md:max-w-xl">
            <h1 className="text-center font-bold">Sign UP TO SecondBrain</h1>
            <input
              onChange={(e) => {
                setName(e.target.value);
              }}
              value={full_name}
              className="border rounded-xl p-2"
              placeholder="Enter your Full Name"
              type="text"
              required
            />
            <input
              onChange={(e) => {
                setEmail(e.target.value);
              }}
              value={email}
              className="border rounded-xl p-2"
              placeholder="Enter your Email"
              type="email"
              required
              autoComplete="email"
            />
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="border rounded-xl p-2"
              placeholder="Enter your password"
              type="password"
              required
              autoComplete="current-password"
            />
            {error && (
              <p className=" text-red-600 text-sm " role="alert">
                {" "}
                {error}
              </p>
            )}
            <Button
              title={submitting ? "signing un..." : "SignUp"}
              type="submit"
              disabled={submitting}
            />
          </div>
        </form>
      </div>
    </>
  );
}

export default Signup;
