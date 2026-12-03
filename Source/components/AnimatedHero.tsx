export function AnimatedHero() {
  return <div className="terminal">
    <div className="terminal-bar mono"><span><i className="signal" /> ENCRYPTED MARKET</span><span>01 / FHE</span></div>
    <svg className="signal-plot" viewBox="0 0 560 326" role="img" aria-label="An illustration of market encryption, not a live price chart">
      <defs>
        <pattern id="terminal-grid" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M34 0H0V34" fill="none" stroke="currentColor" strokeOpacity=".15" /></pattern>
        <pattern id="veil" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8 8 0" fill="none" stroke="currentColor" strokeOpacity=".20" /></pattern>
      </defs>
      <rect x="0" y="0" width="560" height="326" fill="url(#terminal-grid)" />
      <path d="M0 163H560" stroke="currentColor" strokeOpacity=".30" strokeDasharray="5 7" />
      <path className="trace trace-dim" d="M0 267H29V237H62V254H100V217H127V228H155V204H190V216H213V188H248V201H270V163H301" />
      <path className="trace" d="M0 212H40V196H70V205H105V170H134V180H163V138H184V144H216V94H245V115H269V70H300V163" />
      <path className="trace trace-flow" d="M300 163H560" strokeDasharray="4 11" />
      <rect x="353" y="41" width="186" height="246" fill="url(#veil)" stroke="currentColor" strokeOpacity=".36" />
      <path d="M353 53V41H365M527 41H539V53M353 275V287H365M527 287H539V275" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect className="lock-back" x="410" y="127" width="72" height="72" rx="10" />
      <rect x="430" y="157" width="32" height="24" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M436 157v-6a10 10 0 1 1 20 0v6M446 167v5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle className="pulse-ring" cx="300" cy="163" r="8" fill="none" stroke="currentColor" />
      <circle cx="300" cy="163" r="4" fill="currentColor" />
    </svg>
    <div className="terminal-bar mono"><span>ILLUSTRATION</span><span>NO LIVE PRICES</span></div>
  </div>;
}
