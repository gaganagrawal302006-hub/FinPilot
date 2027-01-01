import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, SkipForward } from "lucide-react";
import { BrandMark } from "../../components/ui/BrandMark";

const INTRO_KEY = "finpilot_intro_seen_v2";

export function CinematicWelcome() {
  const skipButtonRef = useRef<HTMLButtonElement>(null);
  const enterLinkRef = useRef<HTMLAnchorElement>(null);
  const [visible, setVisible] = useState(() => {
    if (new URLSearchParams(window.location.search).get("intro") === "1") return true;
    try {
      return window.localStorage.getItem(INTRO_KEY) !== "1";
    } catch {
      // Storage restrictions must never hide the welcome experience.
      return true;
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
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusable = (): (HTMLButtonElement | HTMLAnchorElement)[] => [skipButtonRef.current, enterLinkRef.current].filter((item): item is HTMLButtonElement | HTMLAnchorElement => item !== null);
    skipButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [dismiss, visible]);

  useEffect(() => {
    if (!visible) return undefined;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeout = window.setTimeout(dismiss, reducedMotion ? 900 : 6000);
    return () => window.clearTimeout(timeout);
  }, [dismiss, visible]);

  if (!visible) return null;

  return (
    <div className="fp-cinematic-intro" role="dialog" aria-modal="true" aria-label="Welcome to FinPilot">
      <div className="fp-intro-noise" aria-hidden="true" />
      <div className="fp-intro-grid" aria-hidden="true" />
      <div className="fp-intro-currency-scene" aria-hidden="true">
        <div className="fp-intro-note fp-intro-note-100"><span className="fp-intro-note-value">₹100</span><span className="fp-intro-note-pattern" /></div>
        <div className="fp-intro-note fp-intro-note-200"><span className="fp-intro-note-value">₹200</span><span className="fp-intro-note-pattern" /></div>
        <div className="fp-intro-note fp-intro-note-500"><span className="fp-intro-note-value">₹500</span><span className="fp-intro-note-pattern" /></div>
        <div className="fp-intro-coin fp-intro-coin-one">₹1</div>
        <div className="fp-intro-coin fp-intro-coin-two">₹2</div>
        <div className="fp-intro-coin fp-intro-coin-five">₹5</div>
        <div className="fp-intro-coin fp-intro-coin-ten">₹10</div>
      </div>
      <div className="fp-intro-core" aria-hidden="true">
        <div className="fp-intro-core-inner"><BrandMark size={128} /></div>
      </div>
      <button ref={skipButtonRef} type="button" onClick={dismiss} className="fp-intro-skip">
        <span>Skip intro</span><SkipForward size={15} />
      </button>
      <div className="fp-intro-copy">
        <div className="fp-intro-kicker"><span className="fp-intro-kicker-dot" /> A smarter way to see your money</div>
        <h1><span>Welcome to</span><strong>FinPilot<span className="fp-intro-period">.</span></strong></h1>
        <p>From every little rupee to the bigger picture.<br />Make your next money decision with clarity.</p>
        <Link ref={enterLinkRef} to="/preview" onClick={dismiss} className="fp-intro-enter">Explore FinPilot <ArrowUpRight size={16} /></Link>
      </div>
      <div className="fp-intro-foot"><span>YOUR MONEY, IN FOCUS</span><span>BUILT FOR EVERYDAY LIFE</span></div>
    </div>
  );
}
