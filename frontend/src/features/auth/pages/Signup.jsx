import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import api from "../../../api/api";
import AuthLayout, {
  ErrorMessage,
  Field,
  PasswordField,
  SubmitButton,
  getErrorMessage,
} from "../../../components/layout/AuthLayout";

function Signup() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await api.post("/register", { full_name: fullName, email, password });
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start asking questions about your videos."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-teal-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field
          label="Full name"
          id="full-name"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your name"
          autoComplete="name"
          required
          autoFocus
        />
        <Field
          label="Email"
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
        <PasswordField
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Create a password"
          autoComplete="new-password"
          minLength={8}
          hint="Use at least 8 characters."
          required
        />

        <ErrorMessage>{error}</ErrorMessage>

        <SubmitButton loading={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </SubmitButton>
      </form>
    </AuthLayout>
  );
}

export default Signup;