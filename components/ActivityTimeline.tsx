import type { ComplianceEvent } from "@/lib/types";

type TimelineEvent = ComplianceEvent & { worksiteName?: string };

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

type ActivityTimelineProps = {
  events: TimelineEvent[];
  limit?: number;
};

export default function ActivityTimeline({ events, limit }: ActivityTimelineProps) {
  const shown = limit ? events.slice(0, limit) : events;

  if (shown.length === 0) {
    return <p className="text-sm text-muted">No activity recorded yet.</p>;
  }

  const rows = shown.map((event, index) => {
    const dateLabel = formatDate(event.timestamp);
    const previousLabel = index > 0 ? formatDate(shown[index - 1].timestamp) : null;
    return { event, dateLabel, showDateHeader: dateLabel !== previousLabel };
  });

  return (
    <ol className="flex flex-col">
      {rows.map(({ event, dateLabel, showDateHeader }) => {
        return (
          <li key={event.id}>
            {showDateHeader && <p className="mb-1 mt-3 text-xs font-semibold text-muted first:mt-0">{dateLabel}</p>}
            <div className="flex gap-3 border-l border-border py-2 pl-4">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-foreground">
                  {formatClock(event.timestamp)} — {event.title}
                </span>
                <span className="text-sm text-muted">{event.details}</span>
                <span className="text-xs text-muted">
                  {event.worksiteName ? <span className="font-medium">{event.worksiteName}</span> : null}
                  {event.worksiteName && event.regulation ? " · " : null}
                  {event.regulation}
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
