// App logomark — renders the brand favicon (public/favicon.svg).
export default function Logo({ size = 24, className }) {
  return (
    <img
      src="/favicon.svg"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
    />
  )
}
