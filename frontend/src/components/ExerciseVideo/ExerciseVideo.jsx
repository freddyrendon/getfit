import { useState } from "react";

import styles from "./ExerciseVideo.module.css";

const REPO_ISSUES = "https://github.com/freddyrendon/getfit/issues/new";

const youtubeSearchUrl = (name) =>
	`https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise proper form`).replaceAll("%20", "+")}`;

// Shows a thumbnail first and loads YouTube only when the user taps play:
// faster on phones, and nothing from YouTube loads until it's wanted.
export default function ExerciseVideo({ video, name }) {
	const [playing, setPlaying] = useState(false);

	if (!video) {
		return (
			<div className={styles.none}>
				<p>No video for this exercise yet.</p>
				<a className="button button-primary" href={youtubeSearchUrl(name)} target="_blank" rel="noopener noreferrer">
					Watch how on YouTube
					<span className="visually-hidden"> (opens in a new tab)</span>
				</a>
			</div>
		);
	}

	const report = `${REPO_ISSUES}?title=${encodeURIComponent(`Wrong video: ${name}`)}`;
	return (
		<figure className={styles.video}>
			<div className={styles.frame}>
				{playing ? (
					<iframe
						src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?autoplay=1&rel=0`}
						title={video.title}
						allow="autoplay; encrypted-media; picture-in-picture"
						allowFullScreen
					/>
				) : (
					<button type="button" className={styles.play} aria-label={`Play video: ${video.title}`} onClick={() => setPlaying(true)}>
						<img src={`https://i.ytimg.com/vi/${encodeURIComponent(video.youtubeId)}/hqdefault.jpg`} alt="" loading="lazy" />
						<span className={styles.icon} aria-hidden="true">
							<svg viewBox="0 0 24 24" width="28" height="28">
								<path fill="currentColor" d="M8 5v14l11-7z" />
							</svg>
						</span>
					</button>
				)}
			</div>
			<figcaption className={styles.caption}>
				<span>
					{video.title} · {video.channel}
				</span>
				<a href={report} target="_blank" rel="noopener noreferrer">
					Wrong video?
				</a>
			</figcaption>
		</figure>
	);
}
