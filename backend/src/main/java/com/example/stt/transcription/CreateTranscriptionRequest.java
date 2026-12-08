package com.example.stt.transcription;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** Title and duration are optional; a missing title is taken from the start of the content. */
public record CreateTranscriptionRequest(
		@Size(max = 200) @Pattern(regexp = TextRules.NO_NUL, message = TextRules.NO_NUL_MESSAGE) String title,
		@NotBlank @Size(max = 100_000)
		@Pattern(regexp = TextRules.NO_NUL, message = TextRules.NO_NUL_MESSAGE) String content,
		@PositiveOrZero Integer durationSeconds) {
}
