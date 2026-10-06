import { HiOutlineHomeModern } from "react-icons/hi2";

function AuthPageLayout({ title, description, children, footer }) {
  return (
    <div className="login-page">
      <main className="login-content">
        <section className="login-welcome" aria-labelledby="login-welcome-title">
          <div className="login-badge">
            <HiOutlineHomeModern aria-hidden="true" />
          </div>
          <h1 id="login-welcome-title">Welcome home</h1>
          <p>
            Sign in to manage 150-152, your family, utilities and documents.
          </p>
        </section>

        <section className="login-card" aria-label={title}>
          <div className="login-card-heading">
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          {children}
          {footer && <div className="signup-line">{footer}</div>}
        </section>
      </main>
    </div>
  );
}

export default AuthPageLayout;
