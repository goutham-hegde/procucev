package com.example.stt.transcription;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Partial update: a null field is left unchanged, a blank one is rejected. */
public record UpdateTranscriptionRequest(
		@Size(max = 200)
		@Pattern(regexp = TextRules.NOT_BLANK, message = "must not be blank")
		@Pattern(regexp = TextRules.NO_NUL, message = TextRules.NO_NUL_MESSAGE) String title,
		@Size(max = 100_000)
		@Pattern(regexp = TextRules.NOT_BLANK, message = "must not be blank")
		@Pattern(regexp = TextRules.NO_NUL, message = TextRules.NO_NUL_MESSAGE) String content) {
}
