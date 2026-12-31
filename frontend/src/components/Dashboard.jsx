import { Landscape } from './Landscape.jsx';

export function Dashboard({title,sections,children}) {
  return <>
    <div className="jobs-banner dashboard-title">
      <h1>{title}</h1>
      <Landscape compact />
    </div>
    {sections && (
      <nav className="section-links" aria-label="Jump to section">
        {Object.entries(sections).map(([id,label]) => <a key={id} href={'#' + id}>{label}</a>)}
      </nav>
    )}
    <div className="dashboard">{children}</div>
  </>;
}

