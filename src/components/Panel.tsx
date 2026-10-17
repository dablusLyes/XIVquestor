import type { ReactNode } from 'react';

interface Props {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}

// Lodestone-style box: dark header strip with a gold diamond title, white body.
export default function Panel({ title, aside, children, className }: Props) {
  return (
    <section className={`panel ${className ?? ''}`}>
      <header className="panel-head">
        <h2>
          <Diamond />
          {title}
        </h2>
        {aside && <span className="panel-aside">{aside}</span>}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}

export function Diamond() {
  return (
    <svg className="diamond" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M5 0 10 5 5 10 0 5z" />
    </svg>
  );
}
