import { projects } from '../content/projects.js';
import { isSafeUrl } from '../isSafeUrl.js';
import PondPage from '../components/PondPage.jsx';

export default function Projects() {
  return (
    <PondPage title="Projects" intro="Things I've built for courses, hackathons and myself.">
      <div className="cards">
        {projects.map((p) => (
          <article className="card" key={p.title}>
            {p.image && <img src={p.image} alt="" loading="lazy" />}
            <h2>{p.title}</h2>
            <p>{p.text}</p>
            {p.tags?.length > 0 && (
              <ul className="tags" aria-label="Tags">
                {p.tags.map((t) => <li key={t}>{t}</li>)}
              </ul>
            )}
            {p.play && isSafeUrl(p.play) && (
              <a href={p.play} target="_blank" rel="noreferrer" aria-label={`Play ${p.title}`}>Play →</a>
            )}
            {p.link && isSafeUrl(p.link) && (
              <a href={p.link} target="_blank" rel="noreferrer" aria-label={`View code for ${p.title}`}>View code →</a>
            )}
          </article>
        ))}
      </div>
    </PondPage>
  );
}
