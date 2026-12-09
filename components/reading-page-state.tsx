import Link from "next/link";
import { useParams } from "next/navigation";

type ReadingPageStateProps =
  | { kind: "loading"; message: string }
  | {
      kind: "failure";
      heading: string;
      message: string;
      pending?: boolean;
      preparing?: boolean;
      onRetry?: () => void;
    };

/** Uses the same reading geometry and controls as lesson content. */
export function ReadingPageState(props: ReadingPageStateProps) {
  const params = useParams<{ id: string }>();
  if (props.kind === "loading") {
    return <main id="main-content" tabIndex={-1} className="reading-shell"><section className="page-state loading-state"><p role="status" className="ui text-sm text-[var(--muted)]">{props.message}</p></section></main>;
  }

  return <main id="main-content" tabIndex={-1} className="reading-shell"><section className="page-state">
    <h1 className="display text-4xl leading-none">{props.heading}</h1>
    <p role={props.pending || props.preparing ? "status" : "alert"} className="ui mt-5 text-sm text-[var(--muted)]">{props.message}</p>
    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
      {props.onRetry ? <button type="button" className="button-primary ui" disabled={props.pending} onClick={props.onRetry}>{props.pending ? "Trying again…" : "Try again"}</button> : null}
      <Link className="button-secondary ui" href={`/course/${params.id}`}>Back to course</Link>
    </div>
  </section></main>;
}
