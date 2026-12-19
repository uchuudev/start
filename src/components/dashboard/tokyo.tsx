const skyline = [26, 41, 37, 52, 31, 46, 63, 40, 34, 53, 26, 45, 33, 68, 42, 38, 48, 30, 57, 35, 41, 62, 36, 54, 40];

export const Tokyo = (): React.JSX.Element => (
  <svg aria-hidden="true" viewBox="0 0 500 200" className="tokyo">
    <defs>
      <pattern id="windows" width="9" height="13" patternUnits="userSpaceOnUse">
        <path stroke="var(--window)" strokeWidth="5" opacity="0.18" d="M1 2h4M3 9h3" />
        <path stroke="var(--window)" strokeWidth="3" d="M1 2h4M3 9h3" />
      </pattern>
    </defs>
    <circle cx="229" cy="82" r="55" fill="var(--sun)" />
    <path d="M93 64h108m-69 6h51m62 23h73m-48-6h70" stroke="var(--sky)" strokeWidth="3" />
    <path d="M0 164Q107 144 171 78l25 1q60 57 174 82" fill="var(--mountain)" />
    <path d="M134 110l37-32 25 1 39 31-28-12 5 11-20-18-6 14-7-12-23 21 9-17z" fill="#fff" />
    <path d="M0 165l90-25 33 6 82-24 68 14 43-19 184 54v29H0" fill="var(--far)" />
    <g stroke="var(--tower)" fill="none" strokeWidth="3">
      <path d="M307 180Q343 132 343 49Q346 133 380 180M343 49V13M329 135h29l-24-24h18zM320 156l37-20 10 20-38-20" />
      <path strokeWidth="7" d="M338 55h11m-19 51h26m-32 34h39" />
      <path stroke="#fff" d="M341 32h4m-5 12h6m-7 32h9m-14 39h20" />
    </g>
    {[0, 1].map((layer) => (
      <g key={layer} fill={layer ? 'var(--near)' : 'var(--far)'}>
        {skyline.map((_, i) => {
          const height = skyline[(i + layer * 7) % skyline.length] - layer * 20;
          return (
            <g key={i} transform={`translate(${i * 20} ${200 - height})`}>
              <rect width="21" height={height} />
              <rect x="4" y="-5" width="9" height="6" />
              {i % 3 !== 0 && (
                <rect className="hidden dark:block" x="2" y="4" width="15" height={height - 5} fill="url(#windows)" opacity="0.48" />
              )}
            </g>
          );
        })}
      </g>
    ))}
  </svg>
);
