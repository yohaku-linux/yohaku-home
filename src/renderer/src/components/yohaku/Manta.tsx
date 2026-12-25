import { useId } from 'react'

export function Manta() {
  const id = useId().replaceAll(':', '')
  return (
    <svg className="yh-manta" aria-hidden="true" viewBox="0 0 200 108" fill="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="var(--manta-crest)" />
          <stop offset="1" stopColor="var(--manta-wing)" />
        </linearGradient>
        <linearGradient id={`${id}tail`} x2="0.7" y2="1">
          <stop stopColor="var(--manta-tail)" />
          <stop offset="1" stopColor="var(--manta-tip)" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M0 27 Q62 35 93 3 Q98 -2 98 7 L104 6 Q104 -3 109 3 Q137 39 200 27 Q177 52 123 57 Q102 65 62 107 Q92 75 88 57 Q29 55 0 27"
      />
      <path
        fill="var(--manta-glint)"
        opacity=".52"
        d="M0 27 Q38 46 61 42 L91 57 Q30 54 0 27 M200 27 Q150 51 132 42 L101 57 Q161 58 200 27"
      />
      <path fill="var(--manta-left)" opacity=".52" d="M54 26 Q86 16 104 6 L94 56 Z" />
      <path fill="var(--manta-right)" opacity=".6" d="M104 6 L138 25 L94 56 Z" />
      <path fill={`url(#${id}tail)`} d="M88 55 L102 56 Q92 83 62 107 Q85 84 91 58Z" />
    </svg>
  )
}
