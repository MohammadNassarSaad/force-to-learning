import {
  parseDisplayMarkdownBlocks,
  type InlineToken
} from "@force-to-learning/shared";

function renderTokens(tokens: InlineToken[]) {
  return tokens.map((token, idx) => {
    if (token.type === "code") {
      return (
        <code key={idx} dir="ltr" className="inline-code-pill mx-0.5">
          {token.value}
        </code>
      );
    }
    if (token.type === "bold") {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {token.value}
        </strong>
      );
    }
    return <span key={idx}>{token.value}</span>;
  });
}

export function InlineMarkdownText({ text }: { text: string }) {
  const blocks = parseDisplayMarkdownBlocks(text);
  return (
    <div className="space-y-1.5 leading-relaxed">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          const sizeClass =
            block.level === 1
              ? "text-base font-semibold text-slate-900"
              : block.level === 2
                ? "text-sm font-semibold text-slate-900"
                : "text-sm font-semibold text-slate-800";
          return (
            <div key={idx} className={sizeClass}>
              {renderTokens(block.tokens)}
            </div>
          );
        }
        if (block.type === "bullet") {
          return (
            <div key={idx} className="flex items-start gap-2 pr-1">
              <span className="text-slate-400 select-none">•</span>
              <div className="flex-1">{renderTokens(block.tokens)}</div>
            </div>
          );
        }
        if (block.type === "ordered") {
          return (
            <div key={idx} className="flex items-start gap-2 pr-1">
              <span className="text-slate-500 font-mono text-xs pt-0.5 select-none">
                {block.index}.
              </span>
              <div className="flex-1">{renderTokens(block.tokens)}</div>
            </div>
          );
        }
        if (block.type === "blockquote") {
          return (
            <blockquote
              key={idx}
              className="border-r-2 border-slate-300 pr-3 text-slate-600"
            >
              {renderTokens(block.tokens)}
            </blockquote>
          );
        }
        if (block.type === "codeblock") {
          return (
            <div
              key={idx}
              dir="ltr"
              className="my-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-left"
            >
              {block.language && (
                <div className="border-b border-slate-200 px-3 py-1 font-mono text-[11px] font-semibold text-slate-500">
                  {block.language}
                </div>
              )}
              <pre className="overflow-x-auto px-3 py-2 font-mono text-xs text-slate-900 whitespace-pre">
                {block.code}
              </pre>
            </div>
          );
        }
        if (block.type === "table") {
          return (
            <div
              key={idx}
              className="my-2 overflow-x-auto rounded-lg border border-slate-200 bg-white"
            >
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100">
                    {block.headers.map((cellTokens, colIdx) => (
                      <th
                        key={colIdx}
                        className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap"
                        style={{ textAlign: block.alignments[colIdx] ?? "right" }}
                      >
                        {renderTokens(cellTokens)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={rIdx > 0 ? "border-t border-slate-200" : undefined}
                    >
                      {row.map((cellTokens, colIdx) => (
                        <td
                          key={colIdx}
                          className="px-3 py-2 align-top text-slate-800"
                          style={{ textAlign: block.alignments[colIdx] ?? "right" }}
                        >
                          {renderTokens(cellTokens)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={idx}>{renderTokens(block.tokens)}</p>;
      })}
    </div>
  );
}
