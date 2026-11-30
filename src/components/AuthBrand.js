import Logo from "./Logo";

export default function AuthBrand() {
  return (
    <aside className="login-brand">
      <Logo variant="brand" />

      <div className="login-hero">
        <h1 className="login-hero__title">
          Run your nursery, keep every parent in the loop.
        </h1>
        <p className="login-hero__text">
          Admin dashboard for accounts, classes, students and daily insights.
        </p>
      </div>

      <div className="login-brand__footer">© 2026 Kidoo</div>
      <span className="login-circle login-circle--big" />
      <span className="login-circle login-circle--orange" />
    </aside>
  );
}
