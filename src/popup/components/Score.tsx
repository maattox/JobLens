/** Color band for a 0–100 score. The number is always shown next to it. */
function scoreBand(score: number): string {
  if (score >= 70) return "score-high";
  if (score >= 45) return "score-medium";
  return "score-low";
}

export function ScoreMeter({ score }: { score: number }) {
  return (
    <div className={`score-meter ${scoreBand(score)}`} aria-hidden="true">
      <div className="score-meter-fill" style={{ width: `${score}%` }} />
    </div>
  );
}

export function ScoreBadge({ score }: { score: number }) {
  return (
    <span
      className={`score-badge ${scoreBand(score)}`}
      title={`${score} out of 100`}
    >
      {score}
    </span>
  );
}
