/** What the brown zone shading means, and how to turn or tilt the map. */
export default function MapKey() {
  return (
    <div className="map-key">
      <p>
        <span className="zone-swatch" aria-hidden />
        <span>
          Zone <span lang="th">ย.10</span> (very high density residential): checked in full
        </span>
      </p>
      <p className="hint">
        <span className="mouse">Control + drag to turn or tilt the view</span>
        <span className="touch">Two fingers to turn or tilt</span>
      </p>
    </div>
  );
}
