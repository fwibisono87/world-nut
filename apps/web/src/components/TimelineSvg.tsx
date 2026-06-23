export function TimelineSvg(props: { view: any }) {
  const placements = () => props.view?.placements ?? [];
  const min = () => Math.min(...placements().map((item: any) => Number(item.sortStart)), 0);
  const max = () => Math.max(...placements().map((item: any) => Number(item.sortEnd ?? item.sortStart)), 1);
  const span = () => Math.max(max() - min(), 1);
  const x = (value: number) => 60 + ((value - min()) / span()) * 860;

  return (
    <svg class="timeline" viewBox="0 0 960 360" role="img" aria-label="Timeline view">
      <line x1="60" y1="180" x2="920" y2="180" stroke="var(--cds-border-strong-01, #8d8d8d)" />
      {placements().map((item: any, index: number) => {
        const start = x(Number(item.sortStart));
        const end = x(Number(item.sortEnd ?? item.sortStart));
        const y = 90 + (index % 6) * 36;
        const isSpan = end > start;
        return (
          <g>
            {isSpan ? (
              <rect x={start} y={y - 8} width={Math.max(end - start, 4)} height="16" fill="var(--cds-interactive, #0f62fe)" opacity="0.7" />
            ) : (
              <circle cx={start} cy={y} r="6" fill="var(--cds-interactive, #0f62fe)" />
            )}
            <line x1={start} y1={y} x2={start} y2="180" stroke="var(--cds-border-subtle-01, #c6c6c6)" />
            <text x={start + 8} y={y + 4} font-size="12" fill="var(--cds-text-primary, #161616)">
              {item.node.name} · {item.formattedDate}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
