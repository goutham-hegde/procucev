package com.example.stt.transcription;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Partial update: a null field is left unchanged, a blank one is rejected. */
public record UpdateTranscriptionRequest(
		@Size(max = 200) @Pattern(regexp = NOT_BLANK, message = "must not be blank") String title,
		@Size(max = 100_000) @Pattern(regexp = NOT_BLANK, message = "must not be blank") String content) {

	private static final String NOT_BLANK = "(?s).*\\S.*";

}
