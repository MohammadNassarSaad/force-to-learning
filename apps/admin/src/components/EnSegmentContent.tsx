import {
  inferCodeLanguage,
  parsePlainTextTable,
  type SegmentType
} from "@force-to-learning/shared";

export function EnSegmentContent({
  enText,
  segmentType = "text",
  className = ""
}: {
  enText: string;
  segmentType?: SegmentType;
  className?: string;
}) {
  if (segmentType === "code") {
    const lang = inferCodeLanguage(enText) ?? "code";
    return (
      <div
        dir="ltr"
        className={`flex-1 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-left ${className}`}
      >
        <div className="border-b border-slate-200 bg-slate-100 px-3 py-1 font-mono text-[11px] font-semibold text-slate-600">
          {lang}
        </div>
        <pre className="overflow-x-auto px-3.5 py-2.5 font-mono text-xs leading-relaxed text-slate-900 whitespace-pre">
          {enText}
        </pre>
      </div>
    );
  }

  const table = segmentType === "text" ? parsePlainTextTable(enText) : null;
  if (table) {
    return (
      <div
        dir="ltr"
        className={`flex-1 overflow-x-auto rounded-lg border border-slate-200 bg-white text-left ${className}`}
      >
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-100">
              {table.headers.map((cell, colIdx) => (
                <th
                  key={colIdx}
                  className="px-3 py-2 text-left font-semibold text-slate-900 whitespace-nowrap"
                >
                  {cell.text}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={rIdx > 0 ? "border-t border-slate-200" : undefined}
              >
                {row.map((cell, colIdx) => (
                  <td
                    key={colIdx}
                    className={`px-3 py-2 align-top text-slate-800 ${
                      colIdx === 0 ? "font-medium text-slate-900" : ""
                    }`}
                  >
                    {cell.text}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <p dir="ltr" className={`text-base font-semibold text-slate-900 leading-relaxed flex-1 ${className}`}>
      {enText}
    </p>
  );
}
