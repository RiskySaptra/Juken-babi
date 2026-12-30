type Props = {
  label: string;
  value: string;
  unit: string;
  change: string;
  icon: string;
};

export function MetricCard({ label, value, unit, change, icon }: Props) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <div className="metric-value">
        {value}
        <small>{unit}</small>
      </div>
      <div className="metric-change">
        <i /> {change}
      </div>
      <div className="sparkline">
        <svg viewBox="0 0 112 24" preserveAspectRatio="none">
          <path d="M0 18 C10 18 9 15 16 16 S24 10 31 13 39 9 46 12 55 6 62 10 73 8 78 12 91 4 98 9 105 5 112 7" />
        </svg>
      </div>
    </div>
  );
}
