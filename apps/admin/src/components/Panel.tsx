import type { PropsWithChildren, ReactNode } from "react";

export function Panel(
  props: PropsWithChildren<{
    title: string;
    subtitle?: string;
    action?: ReactNode;
    className?: string;
  }>,
) {
  return (
    <section className={`panel${props.className ? ` ${props.className}` : ""}`}>
      <div className="panel-head">
        <div>
          <h2>{props.title}</h2>
          {props.subtitle ? <p>{props.subtitle}</p> : null}
        </div>
        {props.action ? <div>{props.action}</div> : null}
      </div>
      {props.children}
    </section>
  );
}
