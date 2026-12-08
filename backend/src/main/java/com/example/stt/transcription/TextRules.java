package com.example.stt.transcription;

/** Validation patterns shared by the request bodies. */
final class TextRules {

	/** PostgreSQL text columns cannot store the NUL character. */
	static final String NO_NUL = "[^\\x00]*";

	static final String NO_NUL_MESSAGE = "contains an unsupported character";

	static final String NOT_BLANK = "(?s).*\\S.*";

	private TextRules() {
	}

}
