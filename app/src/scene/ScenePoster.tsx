/** Drone silhouette shown while the 3D code downloads and until the first frame renders. */
export function ScenePoster({ ready = false }: { ready?: boolean }) {
  return (
    <div className={ready ? "scene-poster ready" : "scene-poster"} aria-hidden="true">
      <svg viewBox="0 0 800 480" role="presentation">
        <path d="M180 130 610 350M610 130 180 350" stroke="#426255" strokeWidth="34" strokeLinecap="round" />
        <path d="M310 205 480 205 510 285 280 285Z" fill="#173c32" stroke="#426255" strokeWidth="3" />
        {[[180, 130], [610, 130], [180, 350], [610, 350]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="43" fill="#27322e" stroke="#91a49a" strokeWidth="8" />)}
      </svg>
      <span>Подготовка свободной сборки…</span>
    </div>
  );
}
