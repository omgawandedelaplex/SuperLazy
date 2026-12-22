import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import api from "../../../api/api";
import { useAuth } from "../../../context/useAuth";
import AuthLayout, {
  ErrorMessage,
  Field,
  PasswordField,
  SubmitButton,
  getErrorMessage,
} from "../../../components/layout/AuthLayout";

const SIGNUP_PATH = "/signup"; // change if your signup route is different

function Login() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { setUser } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await api.post("/login", { email, password });
      const me = await api.get("/me");
      setUser(me.data);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to chat with your videos."
      footer={
        <>
          New to SecondBrain?{" "}
          <Link to={SIGNUP_PATH} className="font-medium text-teal-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field
          label="Email"
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
          autoFocus
        />
        <PasswordField
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Your password"
          autoComplete="current-password"
          required
        />

        <ErrorMessage>{error}</ErrorMessage>

        <SubmitButton loading={submitting}>
          {submitting ? "Signing in..." : "Sign in"}
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}

export default Login;