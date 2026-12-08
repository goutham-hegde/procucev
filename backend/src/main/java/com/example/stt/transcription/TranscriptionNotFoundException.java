package com.example.stt.transcription;

public class TranscriptionNotFoundException extends RuntimeException {

	public TranscriptionNotFoundException(Long id) {
		super("Transcription " + id + " not found");
	}

}
