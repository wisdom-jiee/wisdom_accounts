import { money } from '../types';

export default function BarPanel({
  title,
  subtitle,
  values,
}: {
  title: string;
  subtitle: string;
  values: [string, number][];
}) {
  const max = Math.max(...values.map(([, v]) => v), 0);
  return (
    <section className="panel">
      <h3>{title}</h3>
      <p>{subtitle}</p>
      {values.length ? (
        values.slice(0, 8).map(([key, value]) => (
          <div className="barrow" key={key}>
            <div className="barlabel">
              <span>{key}</span>
              <b>{money(value)}</b>
            </div>
            <div className="bar" role="img" aria-label={`${key} ${money(value)}`}>
              <i style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
            </div>
          </div>
        ))
      ) : (
        <div className="empty">暂无数据</div>
      )}
    </section>
  );
}
