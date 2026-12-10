const BULB_COLORS = ['#F7A21B', '#66C11E', '#FFFFFF', '#F07A10', '#6FA0F0']
const BULBS = 18
const STEP = 80
const WIDTH = BULBS * STEP

const wire = Array.from(
  { length: BULBS },
  (_, i) => `Q ${i * STEP + STEP / 2} 26 ${(i + 1) * STEP} 4`,
).join(' ')

// Cordão de luzes decorativo: a animação (.luz) e o reduced-motion ficam em index.css.
export function StringLights() {
  return (
    <svg
      aria-hidden="true"
      className="block h-6 w-full sm:h-7"
      viewBox={`0 0 ${WIDTH} 28`}
      preserveAspectRatio="none"
    >
      <path d={`M0 4 ${wire}`} fill="none" stroke="#2A3A6B" strokeWidth="1.5" />
      <g>
        {Array.from({ length: BULBS }, (_, i) => (
          <circle
            key={i}
            className="luz"
            cx={i * STEP + STEP / 2}
            cy="17"
            r="4.5"
            fill={BULB_COLORS[i % BULB_COLORS.length]}
          />
        ))}
      </g>
    </svg>
  )
}
