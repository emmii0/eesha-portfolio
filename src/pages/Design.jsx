import { design } from '../content/design.js';
import PondPage from '../components/PondPage.jsx';

export default function Design() {
  return (
    <PondPage title="Design" intro="Posters, graphics and visual experiments.">
      {design.length === 0 ? (
        <p className="empty">Coming soon. The first pieces are still drying.</p>
      ) : (
        <div className="cards">
          {design.map((d) => (
            <figure className="card" key={d.image}>
              <img src={d.image} alt={d.title} loading="lazy" />
              <figcaption>
                <h2>{d.title}</h2>
                {d.caption && <p>{d.caption}</p>}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </PondPage>
  );
}
