export function MarqueeBanner() {
  const labels = ["ARBITRUM SEPOLIA", "ENCRYPTED STAKES", "FHE BY FHENIX", "FIVE MARKETS PER UTC DAY", "TEST TOKENS ONLY"];
  return <aside className="marquee" aria-label={labels.join(", ")}>
    <div className="marquee-track" aria-hidden="true">
      {[0, 1, 2, 3].map((repeat) => <div className="marquee-group" key={repeat}>
        {labels.map((label) => <span key={label}>{label} <b>✳</b></span>)}
      </div>)}
    </div>
  </aside>;
}
