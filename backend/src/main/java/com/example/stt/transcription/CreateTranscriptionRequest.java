package com.example.stt.transcription;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** Title and duration are optional; a missing title is taken from the start of the content. */
public record CreateTranscriptionRequest(
		@Size(max = 200) String title,
		@NotBlank @Size(max = 100_000) String content,
		@PositiveOrZero Integer durationSeconds) {
}
