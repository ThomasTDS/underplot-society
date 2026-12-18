import type { Game } from "@/lib/content-api";
import type { WalkthroughLabels } from "./WalkthroughCard";
import styles from "./walkthroughs.module.css";

/**
 * The game at the top of a walkthrough. Only the details filled in the panel show;
 * with none at all, nothing does.
 */
export function GameDetails({ game, labels }: { game: Game; labels: WalkthroughLabels }) {
  const rows: [string, string | null][] = [
    [labels.platform, game.platform],
    [labels.genres, game.genres.length > 0 ? game.genres.join(" · ") : null],
    [labels.developer, game.developer],
    [labels.publisher, game.publisher],
    [labels.releaseYear, game.releaseYear === null ? null : String(game.releaseYear)],
    [labels.franchise, game.franchise],
    [labels.alternativeNames, game.alternativeNames],
  ];
  const filled = rows.filter((row): row is [string, string] => row[1] !== null);
  if (filled.length === 0) return null;

  return (
    <section className={styles.game} aria-labelledby="game-details" data-kind="walkthrough">
      {/* Named for screen readers; on screen the details speak for themselves. */}
      <h2 id="game-details" className="visually-hidden">
        {labels.game}
      </h2>
      <dl className={styles.gameList}>
        {filled.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
