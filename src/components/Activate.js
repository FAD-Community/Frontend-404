import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import AuthBrand from "./AuthBrand";
import { useAuth } from "../context/AuthContext";
import {
  AlertTriangleIcon,
  CheckIcon,
  InfoIcon,
  LockIcon,
  ShieldIcon,
  UserIcon,
} from "./Icons";
import {
  getInvitationApi,
} from "../features/auth/services/invitations.api";

const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (value) => value.length >= 8 },
  { label: "Contains a letter", test: (value) => /[A-Za-z]/.test(value) },
  { label: "Contains a number", test: (value) => /\d/.test(value) },
  { label: "Contains a symbol", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

const getInvitationErrorState = (status) => {
  if (status === 403) return "inactive";
  if (status === 404) return "not-found";
  if (status === 410) return "expired";
  return "error";
};

const formatExpiry = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

function EmailIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function DetailRow({ Icon, label, value, pill }) {
  return (
    <div className="act-row">
      <Icon size={16} className="act-row__icon" />
      <div className="act-row__text">
        <span className="act-row__label">{label}</span>
        <span className="act-row__value">{value || "—"}</span>
      </div>
      {pill && <span className="act-pill">{pill}</span>}
      <LockIcon size={13} className="act-row__lock" />
    </div>
  );
}

function ActivationMessage({ title, children, action }) {
  return (
    <section className="act-message" role="status">
      <div className="act-message__icon">
        <InfoIcon size={24} />
      </div>
      <h1>{title}</h1>
      <p>{children}</p>
      {action}
    </section>
  );
}

export default function Activate() {
  const { token: routeToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { acceptInvitation, user } = useAuth();
  const token = routeToken || searchParams.get("token") || "";

  const [invitation, setInvitation] = useState(null);
  const [pageState, setPageState] = useState("loading");
  const [step, setStep] = useState("details");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setInvitation(null);
    setError("");
    setStep("details");
    setPassword("");
    setConfirmPassword("");
    setPageState(token ? "loading" : "missing-token");

    if (token) {
      getInvitationApi(token, { signal: controller.signal })
        .then((result) => {
          if (!active) return;
          setInvitation(result);
          setPageState("ready");
        })
        .catch((requestError) => {
          if (!active || requestError.name === "AbortError") return;
          setError(
            requestError.data?.detail ||
              requestError.message ||
              "We couldn’t verify this invitation. Please try again."
          );
          setPageState(getInvitationErrorState(requestError.status));
        });
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [token, loadAttempt]);

  const passwordChecks = useMemo(
    () => PASSWORD_RULES.map((rule) => rule.test(password)),
    [password]
  );
  const passedRules = passwordChecks.filter(Boolean).length;
  const strengthTone =
    passedRules === 4 ? "strong" : passedRules >= 3 ? "good" : passedRules >= 2 ? "fair" : "weak";
  const passwordsMatch =
    confirmPassword.length > 0 && confirmPassword === password;
  const confirmMismatch =
    confirmPassword.length > 0 && confirmPassword !== password;
  const canSubmit =
    passedRules === PASSWORD_RULES.length && passwordsMatch && !submitting;

  const handleAccept = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    setError("");
    try {
      await acceptInvitation(token, password);
      setPageState("success");
    } catch (requestError) {
      if (requestError.authStage === "profile") {
        setError(
          "Your invitation was accepted, but we couldn’t load your account. Please sign in with your new password."
        );
        setPageState("activation-profile-error");
      } else {
        const message =
          requestError.data?.detail ||
          requestError.message ||
          "We couldn’t activate your account. Please try again.";
        const failureState = getInvitationErrorState(requestError.status);
        setError(message);
        if (failureState !== "error") setPageState(failureState);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const signInAction = (
    <button
      type="button"
      className="login-btn act-action"
      onClick={() => navigate("/login", { replace: true })}
    >
      Go to sign in
    </button>
  );

  if (pageState === "loading") {
    return (
      <div className="login-page">
        <AuthBrand />
        <main className="login-main act-main">
          <div className="act-message" role="status">
            <span className="act-spinner" aria-hidden="true" />
            <p>Checking your invitation…</p>
          </div>
        </main>
      </div>
    );
  }

  if (pageState === "missing-token" || pageState === "not-found") {
    return (
      <div className="login-page">
        <AuthBrand />
        <main className="login-main act-main">
          <ActivationMessage
            title="Invitation not found"
            action={signInAction}
          >
            {error || "This invitation link is incomplete or invalid."}
          </ActivationMessage>
        </main>
      </div>
    );
  }

  if (pageState === "expired") {
    return (
      <div className="login-page">
        <AuthBrand />
        <main className="login-main act-main">
          <ActivationMessage
            title="This invitation has expired or was already used"
            action={signInAction}
          >
            {error ||
              "Ask your nursery administrator to send you a new invitation link."}
          </ActivationMessage>
        </main>
      </div>
    );
  }

  if (pageState === "inactive") {
    return (
      <div className="login-page">
        <AuthBrand />
        <main className="login-main act-main">
          <ActivationMessage
            title="This account is inactive"
            action={signInAction}
          >
            {error || "Please contact your nursery administrator for help."}
          </ActivationMessage>
        </main>
      </div>
    );
  }

  if (pageState === "error") {
    return (
      <div className="login-page">
        <AuthBrand />
        <main className="login-main act-main">
          <ActivationMessage
            title="We couldn’t open this invitation"
            action={
              <button
                type="button"
                className="login-btn act-action"
                onClick={() => setLoadAttempt((attempt) => attempt + 1)}
              >
                Try again
              </button>
            }
          >
            {error}
          </ActivationMessage>
        </main>
      </div>
    );
  }

  if (pageState === "activation-profile-error") {
    return (
      <div className="login-page">
        <AuthBrand />
        <main className="login-main act-main">
          <ActivationMessage
            title="Your account is active"
            action={signInAction}
          >
            {error}
          </ActivationMessage>
        </main>
      </div>
    );
  }

  if (pageState === "success") {
    const isAdmin = (user?.role || invitation.role) === "Admin";
    const successAction = isAdmin ? (
      <button
        type="button"
        className="login-btn act-action"
        onClick={() => navigate("/dashboard", { replace: true })}
      >
        Continue to dashboard
      </button>
    ) : null;
    return (
      <div className="login-page">
        <AuthBrand />
        <main className="login-main act-main">
          <ActivationMessage
            title="Your account is active"
            action={successAction}
          >
            Welcome, {user?.fullName || invitation.fullName}.{" "}
            {isAdmin
              ? "Your account is ready to use."
              : "You can now sign in to the Kidoo mobile app."}
          </ActivationMessage>
        </main>
      </div>
    );
  }

  const firstName = invitation.fullName?.trim().split(/\s+/)[0] || "there";
  const expiry = formatExpiry(invitation.expiresAt);

  if (step === "details") {
    return (
      <div className="login-page">
        <AuthBrand />
        <main className="login-main act-main">
          <section className="act-welcome">
            <span className="act-step">Step 1 of 2 · Confirm your details</span>
            <h1 className="act-welcome__title">Welcome, {firstName}!</h1>
            <p className="act-welcome__text">
              {invitation.nurseryName
                ? `${invitation.nurseryName} invited you to Kidoo.`
                : "Your nursery invited you to Kidoo."}{" "}
              Check your details before creating a password.
            </p>

            <div className="act-card" aria-label="Your invitation details">
              <DetailRow
                Icon={UserIcon}
                label="Full name"
                value={invitation.fullName}
              />
              <DetailRow
                Icon={ShieldIcon}
                label="Role"
                value={invitation.role}
                pill={invitation.role}
              />
              <DetailRow
                Icon={EmailIcon}
                label="Email"
                value={invitation.email}
              />
              <DetailRow
                Icon={UserIcon}
                label="Username"
                value={invitation.username}
              />
            </div>

            <p className="act-info">
              <InfoIcon size={16} />
              <span>
                These details are set by your nursery and can’t be changed here.
                {invitation.invitedBy ? ` Invited by ${invitation.invitedBy}.` : ""}
                {expiry ? ` Link expires ${expiry}.` : ""}
              </span>
            </p>

            <button
              type="button"
              className="login-btn act-continue"
              onClick={() => setStep("password")}
            >
              Continue
            </button>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="login-page">
      <AuthBrand />
      <main className="login-main act-main">
        <form className="act-form" onSubmit={handleAccept} noValidate>
          <span className="act-step">Step 2 of 2 · Secure your account</span>
          <h1 className="login-card__title">Create a password</h1>
          <p className="act-form__sub">
            You’ll use it with <strong>{invitation.username}</strong> to log in.
          </p>

          <label className="act-label" htmlFor="new-password">
            New password
          </label>
          <div className="act-input">
            <LockIcon size={16} className="act-input__icon" />
            <input
              id="new-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              autoFocus
            />
            <button
              type="button"
              className="act-eye"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          <div
            className="act-meter"
            role="progressbar"
            aria-label="Password strength"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round((passedRules / PASSWORD_RULES.length) * 100)}
          >
            <span
              className={`act-meter__fill act-meter__fill--${strengthTone}`}
              style={{ width: `${(passedRules / PASSWORD_RULES.length) * 100}%` }}
            />
          </div>

          <ul className="act-rules">
            {PASSWORD_RULES.map((rule, index) => (
              <li
                key={rule.label}
                className={`act-rule${passwordChecks[index] ? " act-rule--ok" : ""}`}
              >
                {passwordChecks[index] ? <CheckIcon size={14} /> : <InfoIcon size={14} />}
                {rule.label}
              </li>
            ))}
          </ul>

          <label
            className="act-label act-label--confirm"
            htmlFor="confirm-password"
          >
            Confirm password
          </label>
          <div
            className={`act-input${confirmMismatch ? " act-input--error" : ""}`}
          >
            <LockIcon size={16} className="act-input__icon" />
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              aria-invalid={confirmMismatch}
            />
            <button
              type="button"
              className="act-eye"
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              aria-label={showConfirmPassword ? "Hide password" : "Show password"}
            >
              {showConfirmPassword ? "Hide" : "Show"}
            </button>
          </div>

          {confirmMismatch && (
            <p className="act-error" role="alert">
              <AlertTriangleIcon size={14} /> Passwords don’t match.
            </p>
          )}
          {error && (
            <p className="act-error" role="alert">
              <AlertTriangleIcon size={14} /> {error}
            </p>
          )}

          <div className="act-form__actions">
            <button
              type="button"
              className="btn-outline act-back"
              onClick={() => setStep("details")}
              disabled={submitting}
            >
              Back
            </button>
            <button
              type="submit"
              className="login-btn act-submit"
              disabled={!canSubmit}
            >
              {submitting ? "Activating…" : "Create password"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
