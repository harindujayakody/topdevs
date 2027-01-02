import { useState } from "react";
import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { CONTRIBUTE, OPT_OUT, REPO } from "./views";

const questions: {
  ask: string;
  answer: string;
  link?: [string, string];
}[] = [
  {
    ask: "How are Sri Lankan developers ranked?",
    answer:
      "By points earned this week from public GitHub work: 3 per commit, 5 per pull request, 2 per issue and 3 per code review. From 4 January 2027, days in a row also earn points, and work past the weekly limits earns a small bonus. Everyone starts from zero each Monday.",
    link: ["See every ranking factor", "/ranking-factors"],
  },
  {
    ask: "When does the week start and end?",
    answer:
      "It starts on Monday at 12:00 AM and ends on Sunday at 11:59 PM, Sri Lanka time. The top 10 then move to Past winners after a final count on Monday morning.",
  },
  {
    ask: "What does the tick next to a name mean?",
    answer:
      "That person signed in with GitHub, so the account is theirs. It doesn’t confirm where they live or how skilled they are. Choose Join with GitHub to get yours.",
  },
  {
    ask: "I never signed up. Why am I listed?",
    answer:
      "Most people were added from public GitHub data. We only read public activity, never private repositories.",
  },
  {
    ask: "How do I remove my profile?",
    answer:
      "Post the ready-made opt-out issue from your own GitHub account. Your profile is removed automatically within a minute or two and won’t be added again. Nobody else can remove you.",
    link: ["Open the opt-out issue", OPT_OUT],
  },
  {
    ask: "Why don’t my latest commits show?",
    answer:
      "Everyone is recounted in turn, which takes up to two hours. Commits count on a repository’s main branch, and commits in forks don’t count.",
  },
  {
    ask: "What is a dormant profile?",
    answer:
      "One with no public activity in the last 60 days. It has no points or rank until there is new activity. We check weekly, or you can join with GitHub to return right away.",
  },
  {
    ask: "Do stars and followers earn points?",
    answer:
      "No. They have their own all-time lists, and the most starred repositories are in Top projects.",
  },
  {
    ask: "Is TopDevs part of GitHub?",
    answer:
      "No. It’s an independent project that uses GitHub’s public data, and its source is public.",
    link: ["View the source", REPO],
  },
  {
    ask: "Can I help build TopDevs?",
    answer:
      "Yes. Fork the repository on GitHub, make your change and open a pull request. Tests run on it automatically, and the owner reviews it before it goes in.",
    link: ["Read the contribution guide", CONTRIBUTE],
  },
];
const facts = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map(({ ask, answer }) => ({
    "@type": "Question",
    name: ask,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};
export function Faq() {
  const [open, setOpen] = useState(-1);
  return (
    <section
      id="faq"
      className="mt-16 grid scroll-mt-20 gap-x-12 gap-y-5 border-t pt-10 lg:mt-20 lg:grid-cols-[1fr_2fr]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(facts) }}
      />
      <div>
        <h2 className="text-2xl sm:text-3xl">Frequently asked questions</h2>
        <p className="mt-3 max-w-prose text-muted-foreground">
          How the Sri Lankan top developers list works. Something else?{" "}
          <a
            className="text-foreground underline underline-offset-4"
            href={REPO + "/issues/new"}
          >
            Ask in an issue
          </a>
          .
        </p>
      </div>
      <div className="divide-y overflow-hidden rounded-lg border bg-card [--ios:cubic-bezier(0.32,0.72,0,1)]">
        {questions.map(({ ask, answer, link }, i) => (
          <div key={ask}>
            <h3 className="font-sans text-base font-semibold tracking-normal">
              <button
                id={"faq-" + i}
                aria-expanded={open === i}
                aria-controls={"answer-" + i}
                onClick={() => setOpen(open === i ? -1 : i)}
                className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-muted focus-visible:-outline-offset-2 sm:px-6"
              >
                {ask}
                <ChevronDown
                  aria-hidden
                  className={cn(
                    "size-5 shrink-0 text-muted-foreground transition-transform duration-400 ease-(--ios)",
                    open === i && "rotate-180",
                  )}
                />
              </button>
            </h3>
            {/* <details> can't animate its height in Safari or Firefox; a grid row can. */}
            <div
              id={"answer-" + i}
              role="region"
              aria-labelledby={"faq-" + i}
              inert={open !== i}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-400 ease-(--ios)",
                open === i
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <p className="max-w-prose px-4 pt-1 pb-5 leading-relaxed text-muted-foreground sm:px-6">
                  {answer}
                  {link && (
                    <>
                      {" "}
                      <a
                        className="text-foreground underline underline-offset-4"
                        href={link[1]}
                      >
                        {link[0]}
                      </a>
                      .
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
