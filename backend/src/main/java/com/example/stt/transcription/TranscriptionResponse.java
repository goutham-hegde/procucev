package com.example.stt.transcription;

import java.time.Instant;

public record TranscriptionResponse(Long id, String title, String content, int durationSeconds, Instant createdAt,
		Instant updatedAt) {

	static TranscriptionResponse from(Transcription t) {
		return new TranscriptionResponse(t.getId(), t.getTitle(), t.getContent(), t.getDurationSeconds(),
				t.getCreatedAt(), t.getUpdatedAt());
	}

}
