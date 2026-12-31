import { Link } from 'react-router-dom';
import { HomeArtwork } from './HomeArtwork.jsx';

export function Home() {
  return <section className="entry">
    <HomeArtwork />
    <div className="auth-panel welcome">
      <h1>Online Job Portal</h1>
      <p>Explore openings, follow your applications or find your next hire.</p>
      <Link className="button" to="/jobs">Browse jobs</Link>
      <div className="paths">
        <Link to="/job-seeker/login"><strong>Job seeker sign in</strong><span>Résumés and applications</span></Link>
        <Link to="/login"><strong>Employer sign in</strong><span>Post jobs and review candidates</span></Link>
      </div>
      <nav className="login-links"><Link to="/register">Create an account</Link><Link to="/admin/login">Admin sign in</Link></nav>
    </div>
  </section>;
}

