import { ArrowRight } from "lucide-react";
import { useFinPilot } from "../../app/providers/FinPilotContext";
import { BrandMark } from "../../components/ui/BrandMark";

/** First-visit cinematic entry shown once per browser tab session. */
export function CinematicWelcome({ onStart }: { onStart: () => void }) {
  const { authReady } = useFinPilot();

  return (
    <main className="fp-cinematic-intro" aria-label="Welcome to FinPilot">
      <div className="fp-intro-noise" aria-hidden="true" />
      <div className="fp-intro-grid" aria-hidden="true" />
      <div className="fp-intro-orbit fp-intro-orbit-one" aria-hidden="true" />
      <div className="fp-intro-orbit fp-intro-orbit-two" aria-hidden="true" />
      <div className="fp-intro-core" aria-hidden="true">
        <div className="fp-intro-core-inner"><BrandMark size={124} /></div>
      </div>
      <div className="fp-intro-copy">
        <span className="fp-intro-kicker">Your money, in focus</span>
        <h1><span>Welcome to</span><strong>FinPilot<span className="fp-intro-period">.</span></strong></h1>
        <p>Bring everyday spending, upcoming bills and savings goals into one clear view.</p>
        <button
          type="button"
          className="fp-intro-enter"
          onClick={onStart}
          disabled={!authReady}
        >
          {authReady ? "Start with FinPilot" : "Getting things ready…"}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </div>
      <div className="fp-intro-foot" aria-hidden="true">
        <span>FINPILOT</span><span>YOUR MONEY, IN FOCUS</span>
      </div>
    </main>
  );
}
