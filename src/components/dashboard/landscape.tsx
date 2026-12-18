// Midpoint displacement gives each ridge a fine, uneven silhouette.
// Compute once so the landscape stays still as the clocks tick.
const ridge = (heights: number[]): string => {
  let points = heights;
  for (let depth = 0; depth < 6; depth++) {
    points = points.flatMap((y, i) => {
      const next = points[i + 1];
      if (next === undefined) return [y];
      const noise = Math.sin(i * 71.3 + depth * 13 + y) * 5 * 0.62 ** depth;
      return [y, (y + next) / 2 + noise];
    });
  }
  return `M0 240 L${points.map((y, i) => `${i} ${y.toFixed(1)}`).join(' ')} V240 Z`;
};

const ridges = [
  [180, 152, 148, 121, 129, 94, 113, 86, 112, 91, 118, 108, 131],
  [192, 177, 155, 162, 138, 151, 128, 143, 120, 140, 112, 93, 78],
  [220, 214, 193, 179, 161, 175, 162, 179, 157, 148, 133, 147, 129],
  [238, 227, 214, 196, 204, 190, 200, 191, 176, 182, 164, 156, 138]
].map(ridge);

export const Landscape = (): React.JSX.Element => (
  <svg
    aria-hidden="true"
    viewBox="0 0 768 240"
    className="absolute right-0 bottom-0 h-auto w-full max-sm:max-w-[22.4rem] text-primary [mask-image:linear-gradient(to_right,transparent_15%,black_75%)] sm:w-2/3 sm:[mask-image:linear-gradient(to_right,transparent_30%,black_80%)]"
  >
    <circle cx="548" cy="84" r="45" fill="var(--card)" className="dark:fill-primary" />
    <circle cx="530" cy="70" r="42" className="hidden fill-muted dark:block" />
    {ridges.map((path, i) => <path key={i} d={path} fill="currentColor" opacity={0.14 + i * 0.09} />)}
    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
      <path d="M404 68q6 -1 10 4q2 -6 9 -8 M430 53q4 0 7 3q2 -4 6 -5 M441 78q4 -1 7 2q1 -4 5 -5" />
    </g>
  </svg>
);
