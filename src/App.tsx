// Screen state machine (SPEC §3.1: a simple state machine instead of a router):
// home → prompt → live → report → (retry) live → compare;  report/compare → card;  describe_picture → describe.
// The demo (SPEC §12.3) runs the same screens with hard-coded data and no mic or API.
// Back (the on-screen button, the browser button or Android's back gesture) goes to parentOf(screen): every inner
// screen keeps one history entry above home, so the gesture steps back inside the app instead of leaving it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { prefetchSession } from './api/client';
import { DEMO, demoTopicOf, type DemoTopic } from './data/demoFixtures';
import { EXPERTS, type ExpertId } from './data/experts';
import { presetScenario, type Scenario } from './content/topics';
import { DemoBanner } from './components/bits';
import { COPY } from './copy';
import type { CardData } from './lib/card';
import { toUtterances, type Utterance } from './lib/utterances';
import { Compare } from './screens/Compare';
import { DescribeReport } from './screens/DescribeReport';
import { Home } from './screens/Home';
import { Live } from './screens/Live';
import { Prompt } from './screens/Prompt';
import { Report } from './screens/Report';
import { WordCard } from './screens/WordCard';
import { DemoPractice } from './state/demo';
import { Practice, type PracticeLike } from './state/practice';

interface Attempt {
  /** The previous try; set on retries, which end in the comparison. */
  before?: Utterance[];
  /** Expert script read aloud on this try (SPEC §4.8-2). */
  script?: string;
  /** This chain started from an expert script (the report's retry becomes "now in your own words"). */
  expert?: boolean;
  demo?: DemoTopic;
}

type Screen =
  | { name: 'home' }
  | { name: 'prompt'; scenario: Scenario }
  | { name: 'live'; scenario: Scenario; prediction: number | null; practice: PracticeLike; attempt: Attempt }
  | { name: 'report'; scenario: Scenario; prediction: number | null; run: Utterance[]; attempt: Attempt }
  | { name: 'compare'; scenario: Scenario; prediction: number | null; before: Utterance[]; after: Utterance[]; attempt: Attempt }
  | { name: 'describe'; scenario: Scenario; prediction: number | null; run: Utterance[]; previous: number | null }
  | { name: 'card'; card: CardData; demo: boolean; back: Screen };

/** Where "back" goes. A live run is abandoned; a demo goes straight home (it started there). */
function parentOf(s: Screen): Screen {
  switch (s.name) {
    case 'home':
    case 'prompt':
    case 'report':
    case 'compare':
    case 'describe':
      return { name: 'home' };
    case 'live':
      return s.attempt.demo ? { name: 'home' } : { name: 'prompt', scenario: s.scenario };
    case 'card':
      return s.back;
  }
}

/** The demo's guided steps: first try → report → retry → compare. The word card is a side trip (null). */
function demoStep(s: Screen): number | null {
  if (s.name === 'live') return s.attempt.before ? 3 : 1;
  if (s.name === 'report') return 2;
  if (s.name === 'compare') return 4;
  return null;
}

function isDemo(s: Screen): boolean {
  if (s.name === 'live') return s.practice.demo;
  if (s.name === 'report' || s.name === 'compare') return !!s.attempt.demo;
  return s.name === 'card' && s.demo;
}

const inHistory = () => (history.state as { app?: boolean } | null)?.app === true;

const hintsOf = (run: Utterance[]) => [...new Set(run.flatMap((u) => u.marks.map((m) => m.alternatives[0]).filter(Boolean)))].slice(0, 6);

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [starting, setStarting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  /** Mode 2: covered elements of the latest try, shown as "last time" on the next one. */
  const describeScore = useRef<number | null>(null);
  const current = useRef(screen);
  const skipPop = useRef(false);
  const finishRef = useRef<() => void>(() => {});

  useEffect(() => {
    current.current = screen;
    // Keep exactly one history entry above home while inside the app.
    if (screen.name !== 'home' && !inHistory()) history.pushState({ app: true }, '');
    if (screen.name === 'home' && inHistory()) {
      skipPop.current = true;
      history.back();
    }
  }, [screen]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen.name]);

  useEffect(() => {
    const onPop = () => {
      if (skipPop.current) {
        skipPop.current = false;
        return;
      }
      const s = current.current;
      if (s.name === 'home') return;
      if (s.name === 'live') void s.practice.abort();
      setMicError(null);
      setScreen(parentOf(s));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  /** The on-screen back button: the same path as the browser's back. */
  const back = useCallback(() => {
    if (inHistory()) return history.back();
    const s = current.current;
    if (s.name === 'live') void s.practice.abort();
    setScreen(parentOf(s));
  }, []);

  const start = useCallback((scenario: Scenario, prediction: number | null, attempt: Attempt = {}) => {
    if (attempt.demo) {
      const fx = DEMO[attempt.demo];
      setScreen({ name: 'live', scenario, prediction, practice: new DemoPractice(attempt.before ? fx.second : fx.first, () => finishRef.current()), attempt });
      return;
    }
    setStarting(true);
    setMicError(null);
    prefetchSession();
    Practice.start(scenario)
      .then((practice) => setScreen({ name: 'live', scenario, prediction, practice, attempt }))
      .catch((e: unknown) => {
        const denied = e instanceof DOMException && ['NotAllowedError', 'NotFoundError', 'SecurityError'].includes(e.name);
        setMicError(denied ? COPY.micDenied : COPY.micFailed);
        setScreen({ name: 'prompt', scenario });
      })
      .finally(() => setStarting(false));
  }, []);

  const demo = useCallback(
    (from: Scenario | null, prediction: number | null = null) => {
      const topic = demoTopicOf(from?.topic ?? 'sanhao');
      start(presetScenario(topic), prediction, { demo: topic });
    },
    [start],
  );

  const finish = useCallback(async () => {
    if (screen.name !== 'live' || finishing) return;
    setFinishing(true);
    const st = await screen.practice.finish();
    setFinishing(false);
    if (current.current !== screen) return; // left while the last lines were settling
    const run = toUtterances(st.rows);
    const { scenario, prediction, attempt } = screen;
    if (scenario.topic === 'describe_picture') {
      setScreen({ name: 'describe', scenario, prediction, run, previous: describeScore.current });
      describeScore.current = null;
    } else if (attempt.before) setScreen({ name: 'compare', scenario, prediction, before: attempt.before, after: run, attempt });
    else setScreen({ name: 'report', scenario, prediction, run, attempt });
  }, [screen, finishing]);

  useEffect(() => {
    finishRef.current = () => void finish();
  });

  const onScore = useCallback((n: number) => {
    describeScore.current = n;
  }, []);

  const home = () => setScreen({ name: 'home' });
  const pick = (scenario: Scenario) => {
    setMicError(null);
    describeScore.current = null;
    setScreen({ name: 'prompt', scenario });
  };

  const view = render();
  if (!isDemo(screen)) return view;
  const exitDemo = () => {
    if (screen.name === 'live') void screen.practice.abort();
    home();
  };
  const step = demoStep(screen);
  const next =
    screen.name === 'report'
      ? { label: '下一步：換個說法', onClick: () => start(screen.scenario, screen.prediction, { before: screen.run, demo: screen.attempt.demo }) }
      : screen.name === 'compare'
        ? { label: '換你自己試試', onClick: home }
        : undefined;
  return (
    <>
      <DemoBanner step={step} next={next} onExit={exitDemo} />
      {view}
    </>
  );

  function render() {
  switch (screen.name) {
    case 'home':
      return <Home onPick={pick} onDemo={() => demo(null)} />;
    case 'prompt':
      return (
        <Prompt
          scenario={screen.scenario}
          starting={starting}
          micError={micError}
          onBack={back}
          onStart={(prediction) => start(screen.scenario, prediction)}
          onExpert={(id: ExpertId, prediction) => {
            const e = EXPERTS.find((x) => x.id === id)!;
            start(e.scenario, prediction, { script: e.script, expert: true });
          }}
          onDemo={() => demo(screen.scenario)}
        />
      );
    case 'live':
      return (
        <Live
          practice={screen.practice}
          scenario={screen.scenario}
          finishing={finishing}
          onBack={back}
          onFinish={() => void finish()}
          onDemo={() => void screen.practice.abort().then(() => demo(screen.scenario, screen.prediction))}
          hints={screen.attempt.before ? hintsOf(screen.attempt.before) : []}
          script={screen.attempt.script}
        />
      );
    case 'report':
      return (
        <Report
          scenario={screen.scenario}
          prediction={screen.prediction}
          run={screen.run}
          demo={screen.attempt.demo ? DEMO[screen.attempt.demo] : null}
          expert={!!screen.attempt.expert}
          onRetry={() => start(screen.scenario, screen.prediction, { before: screen.run, demo: screen.attempt.demo })}
          onCard={(card) => setScreen({ name: 'card', card, demo: !!screen.attempt.demo, back: screen })}
          onPick={pick}
          onHome={home}
          onBack={back}
        />
      );
    case 'compare':
      return (
        <Compare
          scenario={screen.scenario}
          before={screen.before}
          after={screen.after}
          onRetry={() => start(screen.scenario, screen.prediction, { before: screen.after, demo: screen.attempt.demo })}
          onCard={(card) => setScreen({ name: 'card', card, demo: !!screen.attempt.demo, back: screen })}
          onHome={home}
          onBack={back}
        />
      );
    case 'describe':
      return (
        <DescribeReport
          run={screen.run}
          previous={screen.previous}
          onScore={onScore}
          onRetry={() => start(screen.scenario, screen.prediction)}
          onHome={home}
          onBack={back}
        />
      );
    case 'card':
      return <WordCard card={screen.card} onBack={back} onPick={pick} />;
  }
  }
}
