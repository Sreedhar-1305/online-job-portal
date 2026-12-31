import { Link } from 'react-router-dom';
import { Dashboard } from '../../components/Dashboard.jsx';

export function AdminPortal() {
  return <Dashboard title="Administrator Portal">
    <section className="panel admin-board">
      <div>
        <h2>Public job board</h2>
        <p>View open roles and search by keyword, location or employment type.</p>
      </div>
      <Link className="button" to="/jobs">View listings</Link>
    </section>
  </Dashboard>;
}
