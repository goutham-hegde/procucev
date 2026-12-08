package com.example.stt.transcription;

import java.net.URI;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/transcriptions")
public class TranscriptionController {

	private final TranscriptionService service;

	public TranscriptionController(TranscriptionService service) {
		this.service = service;
	}

	@GetMapping
	public PageResponse<TranscriptionResponse> list(@RequestParam(required = false) String q,
			@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
		return service.list(q, page, size);
	}

	@GetMapping("/{id}")
	public TranscriptionResponse get(@PathVariable Long id) {
		return service.get(id);
	}

	@PostMapping
	public ResponseEntity<TranscriptionResponse> create(@Valid @RequestBody CreateTranscriptionRequest request) {
		TranscriptionResponse created = service.create(request);
		return ResponseEntity.created(URI.create("/api/transcriptions/" + created.id())).body(created);
	}

	@PatchMapping("/{id}")
	public TranscriptionResponse update(@PathVariable Long id,
			@Valid @RequestBody UpdateTranscriptionRequest request) {
		return service.update(id, request);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		service.delete(id);
	}

}
