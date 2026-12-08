package com.example.stt.live;

/** Events coming back from the speech-to-text service. */
public interface TranscriptListener {

	/** The service accepted the session and audio can be sent. */
	void onReady();

	/** Provisional text for the words being spoken; replaced by the next interim or final. */
	void onInterim(String text);

	/** Settled text for one segment of speech. */
	void onFinal(String text);

	void onTurnComplete();

	/** The connection ended. {@code reason} is empty after a normal close. */
	void onClosed(String reason);

}
