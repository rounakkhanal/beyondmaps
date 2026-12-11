import React from 'react';
export function SiteDetails({ site, place, onPlace }) {
  return (
    <div className="detail">
      <p className="nepali" lang="ne">
        {site.nepaliName}
      </p>
      <p className="description">{site.description}</p>
      {site.places.length > 0 && (
        <section>
          <h3>Explore the grounds</h3>
          <div className="places">
            {site.places.map((p, i) => (
              <button
                id={'place-' + p.id}
                key={p.id}
                aria-pressed={place?.id === p.id}
                onClick={() => onPlace(p.id)}
              >
                {i + 1}. {p.name}
              </button>
            ))}
          </div>
        </section>
      )}
      {place && (
        <div className="place-note" role="status">
          <b>{place.name}</b>
          <p>{place.note}</p>
        </div>
      )}
      <details key={site.id}>
        <summary>Visitor guide</summary>
        <p>{site.background}</p>
        <dl>
          {site.facts.map(([k, v]) => (
            <React.Fragment key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </React.Fragment>
          ))}
        </dl>
        {[
          ['Entrance gates', site.gates],
          ['Parking and drop-off', site.parking],
        ].map(
          ([title, entries]) =>
            entries && (
              <section key={title}>
                <h3>{title}</h3>
                {entries.map(([k, v]) => (
                  <p key={k}>
                    <b>{k}</b>
                    <br />
                    {v}
                  </p>
                ))}
              </section>
            ),
        )}
        <p>{site.tip}</p>
        <small>Visitor information · {site.verification}</small>
      </details>
      <div className="links">
        <a
          target="_blank"
          rel="noreferrer"
          href={
            'https://www.google.com/maps/dir/?api=1&destination=' +
            [...(place?.location || site.location)].reverse().join(',')
          }
        >
          Directions ↗
        </a>
        <a
          target="_blank"
          rel="noreferrer"
          href={
            'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' +
            [...(place?.location || site.location)].reverse().join(',')
          }
        >
          Street view ↗
        </a>
      </div>
    </div>
  );
}
