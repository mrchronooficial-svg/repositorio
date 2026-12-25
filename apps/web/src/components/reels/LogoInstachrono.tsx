// Logo do topo do feed: desenho próprio no estilo da logo atual do Instagram
export function LogoInstachrono({ className, gorro }: { className?: string; gorro: boolean }) {
  return (
    <svg
      role="img"
      aria-label="Instachrono"
      viewBox="0 0 691 150"
      fill="none"
      stroke="currentColor"
      strokeWidth={15}
      strokeLinejoin="bevel"
      overflow="visible"
      className={className}
    >
      <path d="M7.5 13V106M35.5 34V106M35.5 65a23 23.5 0 0 1 46 0V86c0 8 3 12.5 9 12.5c12 0 19-31 33-60c4 20 27 28 27 43c0 11-8 17-19 17c-7 0-12-2-17-5.5M180 18V82c0 11 5 16.5 14 16.5c4 0 7-.6 10-2M162 41.5H204M273.5 34V106M273.5 70a28.5 28.5 0 1 1-57 0a28.5 28.5 0 1 1 57 0M346 50.5a28.5 28.5 0 1 0 0 39M370 13V106M370 65a23 23.5 0 0 1 46 0V106M432 41.5H464C452 57 446 68 446 80c0 12 7 18.5 17 18.5c8 0 14-4 18-10M532 70a28.5 28.5 0 1 1-57 0a28.5 28.5 0 1 1 57 0M556 34V106M556 65a23 23.5 0 0 1 46 0V106M683 70a28.5 28.5 0 1 1-57 0a28.5 28.5 0 1 1 57 0" />
      <path
        d="M0 14V11.5L15 8V14ZM172.5 19V16.5L187.5 13V19ZM362.5 14V11.5L377.5 8V14Z"
        fill="currentColor"
        stroke="none"
      />
      {/* Gorro de Papai Noel (Natal) apoiado no "no" final; passa um pouco da área da logo */}
      {gorro && (
        <image
          href="/gorro-natal.webp"
          x="540"
          y="-84"
          width="172"
          height="132"
          transform="rotate(5 620 34)"
        />
      )}
    </svg>
  );
}
