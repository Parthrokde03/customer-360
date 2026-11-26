import Workspace from './workspace';
import { headers } from 'next/headers';
import { chatGPTSignInPath, getChatGPTUser } from './chatgpt-auth';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getChatGPTUser();
  const localLogin = true;
  if (user) {
    return <Workspace signedIn userName={user.displayName} userEmail={user.email} localLogin={localLogin} />;
  }

  const params = await searchParams;
  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand">Welspun GCC</div>
        <h1 id="login-title">Sign in to Customer 360°</h1>
        {localLogin ? (
          <form method="post" action="/signin-with-chatgpt" className="login-form">
            
            {params.login === 'invalid' && <p role="alert" className="login-error">The email or password is incorrect. Try again.</p>}
            {params.login === 'locked' && <p role="alert" className="login-error">Too many sign-in attempts. Wait 15 minutes and try again.</p>}
            {params.loggedOut === '1' && <p role="status">You’ve signed out.</p>}
            <label className="form-label">
              Email address
              <input className="form-input" type="email" name="email" autoComplete="username" required />
            </label>
            <label className="form-label">
              Password
              <input className="form-input" type="password" name="password" autoComplete="current-password" required />
            </label>
            <button className="btn-primary" type="submit">Sign in</button>
          </form>
        ) : (
          <a href={chatGPTSignInPath('/')} target="_top" className="btn-primary">Sign in with ChatGPT</a>
        )}
      </section>
    </main>
  );
}
