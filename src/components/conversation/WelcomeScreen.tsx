const principles = [
  {
    title: "Challenge",
    text: "Surface the assumptions that could sink the idea.",
  },
  {
    title: "Research",
    text: "Separate what you know from what you still need to learn.",
  },
  {
    title: "Execute",
    text: "Turn a decision into a short list of next actions.",
  },
] as const;

const prompts = [
  "Pressure-test this business idea before I commit time or money.",
  "Which assumptions in this plan are the most fragile?",
  "What should I research before I choose a direction?",
  "Help me turn this goal into the next few actions.",
] as const;

type WelcomeScreenProps = {
  onPrompt: (prompt: string) => void;
};

export function WelcomeScreen({ onPrompt }: WelcomeScreenProps) {
  return (
    <section className="py-10 md:py-16">
      <p className="text-sm font-medium text-accent">Mybuddy</p>
      <h1 className="mt-3 max-w-xl font-serif text-4xl font-medium leading-[1.15] tracking-tight text-ink md:text-5xl">
        Think it through before you build it.
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
        Evaluate an idea, question the assumptions under it, and leave with a clearer next step.
      </p>

      <ul className="mt-8 grid gap-3 sm:grid-cols-3">
        {principles.map((principle) => (
          <li key={principle.title} className="rounded-2xl border border-line bg-paper px-4 py-4">
            <p className="text-sm font-medium text-ink">{principle.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{principle.text}</p>
          </li>
        ))}
      </ul>

      <div className="mt-8">
        <h2 className="text-sm font-medium text-ink">Start from a prompt</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {prompts.map((prompt) => (
            <li key={prompt}>
              <button
                type="button"
                onClick={() => onPrompt(prompt)}
                className="w-full rounded-2xl border border-line bg-panel px-4 py-3 text-left text-sm leading-relaxed text-ink hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {prompt}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
