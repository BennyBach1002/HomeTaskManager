import { Link } from 'react-router-dom';
import { HiLockClosed, HiOutlineLockClosed } from 'react-icons/hi2';
import AppLayout from '../components/AppLayout';

function LoginPage() {
  return (
    <AppLayout contentClassName="login-screen">
      <div className="login-card">
        <div className="login-badge">
          <HiOutlineLockClosed className="icon-base" />
        </div>
        <h1>Welcome home</h1>
        <p>Sign in to manage 150-152, your family, utilities and documents.</p>

        <form className="login-form">
          <label className="login-field">
            <span>Email address</span>
            <input type="email" defaultValue="bang.bach@example.com" />
          </label>

          <label className="login-field">
            <span>Password</span>
            <div className="password-row">
              <input type="password" defaultValue="********" />
              <span className="field-icon"><HiLockClosed className="icon-base" /></span>
            </div>
          </label>

          <div className="login-inline-row">
            <label className="checkbox-row">
              <input type="checkbox" defaultChecked />
              <span>Remember me</span>
            </label>
            <Link to="/profile" className="text-link">Forgot password?</Link>
          </div>

          <Link to="/" className="primary-button login-button">Log in</Link>
        </form>

        <div className="divider">or continue with</div>
        <button className="secondary-button login-secondary" type="button">Use device passkey</button>
        <div className="signup-line">New to HomeFlow? <Link to="/" className="text-link">Create an account</Link></div>
      </div>
    </AppLayout>
  );
}

export default LoginPage;
