package com.example.stt.transcription;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class TranscriptionService {

	private static final int MAX_PAGE_SIZE = 100;

	private static final int DERIVED_TITLE_LENGTH = 60;

	private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "createdAt", "id");

	private final TranscriptionRepository repository;

	public TranscriptionService(TranscriptionRepository repository) {
		this.repository = repository;
	}

	@Transactional(readOnly = true)
	public PageResponse<TranscriptionResponse> list(String query, int page, int size) {
		int pageSize = Math.clamp(size, 1, MAX_PAGE_SIZE);
		// the row offset (page * size) must fit in an int
		int pageNumber = Math.clamp(page, 0, Integer.MAX_VALUE / pageSize);
		Pageable pageable = PageRequest.of(pageNumber, pageSize, NEWEST_FIRST);
		String q = query == null ? "" : query.replace("\0", "").strip();
		Page<Transcription> result = q.isEmpty() ? repository.findAll(pageable)
				: repository.findByTitleContainingIgnoreCaseOrContentContainingIgnoreCase(q, q, pageable);
		return PageResponse.from(result.map(TranscriptionResponse::from));
	}

	@Transactional(readOnly = true)
	public TranscriptionResponse get(Long id) {
		return TranscriptionResponse.from(find(id));
	}

	public TranscriptionResponse create(CreateTranscriptionRequest request) {
		String content = request.content().strip();
		String title = request.title() == null || request.title().isBlank() ? titleFrom(content)
				: request.title().strip();
		int duration = request.durationSeconds() == null ? 0 : request.durationSeconds();
		Transcription saved = repository.save(new Transcription(title, content, duration));
		return TranscriptionResponse.from(saved);
	}

	public TranscriptionResponse update(Long id, UpdateTranscriptionRequest request) {
		Transcription transcription = find(id);
		if (request.title() != null) {
			transcription.setTitle(request.title().strip());
		}
		if (request.content() != null) {
			transcription.setContent(request.content().strip());
		}
		// flush now so that updatedAt in the response is the new value
		return TranscriptionResponse.from(repository.saveAndFlush(transcription));
	}

	public void delete(Long id) {
		repository.delete(find(id));
	}

	private Transcription find(Long id) {
		return repository.findById(id).orElseThrow(() -> new TranscriptionNotFoundException(id));
	}

	// counts code points, so emoji and other non-BMP characters are never cut in half
	private static String titleFrom(String content) {
		String firstLine = content.lines().findFirst().orElse(content).strip();
		if (firstLine.codePointCount(0, firstLine.length()) <= DERIVED_TITLE_LENGTH) {
			return firstLine;
		}
		return firstLine.substring(0, firstLine.offsetByCodePoints(0, DERIVED_TITLE_LENGTH)) + "…";
	}

}
