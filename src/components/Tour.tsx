import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

export interface TourStep { target: string; title: string; body: string; before?: () => void }

const PAD = 8;

/** A small guided tour: dims the page except the target, with one caption card. No library. */
export function Tour({ steps, onClose }: { steps: TourStep[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const step = steps[i];

  const measure = useCallback(() => {
    const el = document.querySelector(`[data-tour="${step.target}"]`);
    const r = el ? el.getBoundingClientRect() : null;
    setRect((prev) => (prev && r && prev.top === r.top && prev.left === r.left && prev.width === r.width && prev.height === r.height ? prev : r));
  }, [step.target]);

  useLayoutEffect(() => {
    step.before?.();
    const el = document.querySelector(`[data-tour="${step.target}"]`);
    if (el) {
      const r = el.getBoundingClientRect();
      const fits = r.height < window.innerHeight - 220;
      el.scrollIntoView({ block: fits ? 'center' : 'start', behavior: 'auto' });
    }
    measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  // Track the target every frame: robust to scrolling, layout shifts and late renders.
  useEffect(() => {
    let raf = 0;
    const loop = () => { measure(); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [measure]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const next = () => (i < steps.length - 1 ? setI(i + 1) : onClose());

  // Clip very tall targets to the viewport so the hole stays readable.
  const top = rect ? Math.max(rect.top - PAD, 8) : 0;
  const bottom = rect ? Math.min(rect.bottom + PAD, window.innerHeight - 8) : 0;
  const hole = rect ? { top, left: rect.left - PAD, width: rect.width + PAD * 2, height: Math.max(0, bottom - top) } : null;

  // Card goes below the target if there's room, else above, else inside the bottom of the screen.
  const cardW = Math.min(360, window.innerWidth - 32);
  let cardTop = window.innerHeight - 200, cardLeft = 16;
  if (hole) {
    cardLeft = Math.min(Math.max(16, hole.left), window.innerWidth - cardW - 16);
    if (hole.height > 260 && hole.left + hole.width + cardW + 32 < window.innerWidth) {
      cardLeft = hole.left + hole.width + 16;
      cardTop = Math.min(hole.top, window.innerHeight - 220);
    } else if (hole.top + hole.height + 190 < window.innerHeight) cardTop = hole.top + hole.height + 12;
    else if (hole.top > 200) cardTop = hole.top - 190;
  }

  return (
    <>
      {hole && <div className="tour-hole" style={hole} />}
      {!hole && <div className="tour-hole" style={{ top: 0, left: 0, width: 0, height: 0 }} />}
      <div className="tour-card" role="dialog" aria-label={step.title} style={{ top: cardTop, left: cardLeft }}>
        <div className="step">Step {i + 1} of {steps.length}</div>
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        <div className="row between">
          <button className="link small" onClick={onClose}>Skip tour</button>
          <div className="row" style={{ gap: 8 }}>
            {i > 0 && <button onClick={() => setI(i - 1)}>Back</button>}
            <button className="primary" onClick={next}>{i < steps.length - 1 ? 'Next' : 'Done'}</button>
          </div>
        </div>
      </div>
    </>
  );
}
