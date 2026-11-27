import { FieldLabel } from '../components/req';
import Workspace from './workspace';
import { headers } from 'next/headers';
import { chatGPTSignInPath, getChatGPTUser } from './chatgpt-auth';
import { SetPassword } from '../components/set-password';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getChatGPTUser();
  const localLogin = true;
  if (user?.mustChangePassword) return <SetPassword name={user.displayName} email={user.email} />;
  if (user) {
    return <Workspace signedIn userName={user.displayName} userEmail={user.email} localLogin={localLogin} />;
  }

  const params = await searchParams;
  return (
    <main className="login-page">
      <section className="login-hero" aria-hidden="true">
        <div className="login-hero-brand">W<span>WELSPUN<small>GLOBAL CAPABILITY CENTER</small></span></div>
        <div className="login-hero-copy">
          <p className="login-eyebrow">Customer 360°</p>
          <h2>One customer.<br />One memory.<br /><em>One GCC view.</em></h2>
          <p>Every leadership conversation, commitment and concern in one place — so the next meeting starts where the last one ended.</p>
        </div>
        <ul className="login-points">
          <li>Pre-meeting briefs in one click</li>
          <li>Commitments tracked to closure</li>
          <li>Role-based access for every leader</li>
        </ul>
      </section>
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand">Welspun GCC</div>
        <h1 id="login-title">Sign in</h1>
        <p className="login-sub">Use the work account your administrator set up for you.</p>
        {localLogin ? (
          <form method="post" action="/signin-with-chatgpt" className="login-form">
            {params.login === 'invalid' && <p role="alert" className="login-error">The email or password is incorrect. Try again.</p>}
            {params.login === 'locked' && <p role="alert" className="login-error">Too many sign-in attempts. Wait 15 minutes and try again.</p>}
            {params.login === 'expired' && <p role="alert" className="login-error">Your temporary password has expired. Ask your administrator to send a new one.</p>}
            {params.loggedOut === '1' && <p role="status" className="login-note">You’ve signed out.</p>}
            <label className="form-label">
              <FieldLabel>Work email</FieldLabel>
              <input className="form-input" type="email" name="email" autoComplete="username" placeholder="name@welspun.com" required />
            </label>
            <label className="form-label">
              <FieldLabel>Password</FieldLabel>
              <input className="form-input" type="password" name="password" autoComplete="current-password" placeholder="Enter your password" required />
            </label>
            <button className="btn-primary" type="submit">Sign in</button>
            <p className="login-help">New here? Sign in with the temporary password from your invitation email. Forgot your password? Ask your workspace administrator to reset it.</p>
          </form>
        ) : (
          <a href={chatGPTSignInPath('/')} target="_top" className="btn-primary">Sign in with ChatGPT</a>
        )}
      </section>
    </main>
  );
}
