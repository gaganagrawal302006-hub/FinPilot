import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, SkipForward, Sparkles } from "lucide-react";
import { BrandMark } from "../../components/ui/BrandMark";

const INTRO_KEY = "finpilot_intro_seen_v1";

export function CinematicWelcome() {
  const [visible, setVisible] = useState(() => {
    try {
      return window.localStorage.getItem(INTRO_KEY) !== "1";
    } catch {
      return false;
    }
  });

  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(INTRO_KEY, "1");
    } catch {
      // The welcome layer can still be dismissed when storage is unavailable.
    }
    setVisible(false);
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeout = window.setTimeout(dismiss, reducedMotion ? 250 : 3600);
    return () => window.clearTimeout(timeout);
  }, [dismiss, visible]);

  if (!visible) return null;

  return <div className="fp-cinematic-intro" role="dialog" aria-modal="true" aria-label="Welcome to FinPilot">
    <div className="fp-intro-noise" aria-hidden="true"/>
    <div className="fp-intro-grid" aria-hidden="true"/>
    <div className="fp-intro-orbit fp-intro-orbit-one" aria-hidden="true"/>
    <div className="fp-intro-orbit fp-intro-orbit-two" aria-hidden="true"/>
    <div className="fp-intro-core" aria-hidden="true"><div className="fp-intro-core-inner"><BrandMark size={66}/></div></div>
    <svg className="fp-intro-lightning" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-80 110 L360 250 L255 350 L670 410 L500 545 L905 610" />
      <path d="M1520 85 L1080 230 L1195 340 L780 430 L970 555 L610 650" />
      <path d="M710 -80 L680 190 L770 280 L680 390 L780 510 L720 900" />
      <path d="M-30 720 L370 590 L470 700 L760 540" />
    </svg>
    <button type="button" onClick={dismiss} className="fp-intro-skip"><span>Skip intro</span><SkipForward size={15}/></button>
    <div className="fp-intro-copy">
      <div className="fp-intro-kicker"><Sparkles size={14}/> A clearer way to see your money</div>
      <h1><span>Welcome to</span><strong>FinPilot<span className="fp-intro-period">.</span></strong></h1>
      <p>Bring the moving pieces together.<br/>Make your next money decision with clarity.</p>
      <Link to="/preview" onClick={dismiss} className="fp-intro-enter">Explore FinPilot <ArrowUpRight size={16}/></Link>
    </div>
    <div className="fp-intro-foot"><span>YOUR MONEY, IN FOCUS</span><span>BUILT FOR EVERYDAY LIFE</span></div>
  </div>;
}
