package com.example.stt.transcription;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.stt.TestcontainersConfiguration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class TranscriptionApiTests {

	@Autowired
	MockMvc mvc;

	@Autowired
	TranscriptionRepository repository;

	@BeforeEach
	void clean() {
		repository.deleteAll();
	}

	@Test
	void createsAndReadsHindiAndEnglishText() throws Exception {
		create("""
				{"title": "Standup", "content": "आज meeting 5 बजे है", "durationSeconds": 4}""")
				.andExpect(status().isCreated())
				.andExpect(header().exists("Location"))
				.andExpect(jsonPath("$.content").value("आज meeting 5 बजे है"));

		mvc.perform(get("/api/transcriptions"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalItems").value(1))
				.andExpect(jsonPath("$.items[0].title").value("Standup"));
	}

	@Test
	void takesTitleFromContentWhenMissing() throws Exception {
		create("""
				{"content": "namaste everyone"}""")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.title").value("namaste everyone"));
	}

	@Test
	void searchesTitleAndContentIgnoringCase() throws Exception {
		repository.save(new Transcription("Budget review", "numbers", 1));
		repository.save(new Transcription("Other", "the BUDGET is fine", 1));
		repository.save(new Transcription("Lunch", "idli", 1));

		mvc.perform(get("/api/transcriptions").param("q", "budget"))
				.andExpect(jsonPath("$.totalItems").value(2));
	}

	@Test
	void clampsOutOfRangePaging() throws Exception {
		mvc.perform(get("/api/transcriptions").param("page", "-1").param("size", "5000"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.page").value(0))
				.andExpect(jsonPath("$.size").value(100));
	}

	@Test
	void updatesOnlyTheFieldsSent() throws Exception {
		Long id = repository.save(new Transcription("Old", "unchanged", 1)).getId();

		mvc.perform(patch("/api/transcriptions/{id}", id).contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"title": "New"}"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("New"))
				.andExpect(jsonPath("$.content").value("unchanged"));
	}

	@Test
	void rejectsBlankContent() throws Exception {
		create("""
				{"content": "   "}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.content").exists());

		Long id = repository.save(new Transcription("t", "c", 1)).getId();
		mvc.perform(patch("/api/transcriptions/{id}", id).contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"content": " "}"""))
				.andExpect(status().isBadRequest());
	}

	@Test
	void deletesAndThenReturnsNotFound() throws Exception {
		Long id = repository.save(new Transcription("t", "c", 1)).getId();

		mvc.perform(delete("/api/transcriptions/{id}", id)).andExpect(status().isNoContent());
		mvc.perform(get("/api/transcriptions/{id}", id)).andExpect(status().isNotFound());
		mvc.perform(delete("/api/transcriptions/{id}", id)).andExpect(status().isNotFound());
	}

	@Test
	void treatsSearchWildcardsAsPlainText() throws Exception {
		repository.save(new Transcription("Discount", "50% off", 1));
		repository.save(new Transcription("Other", "500 rupees", 1));

		mvc.perform(get("/api/transcriptions").param("q", "50%"))
				.andExpect(jsonPath("$.totalItems").value(1));
		mvc.perform(get("/api/transcriptions").param("q", "_"))
				.andExpect(jsonPath("$.totalItems").value(0));
	}

	@Test
	void returnsAnEmptyPageForAHugePageNumber() throws Exception {
		mvc.perform(get("/api/transcriptions").param("page", "2147483647"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items").isEmpty());
	}

	@Test
	void rejectsTextMadeOnlyOfUnicodeSpaces() throws Exception {
		create("""
				{"content": "\\u2003\\u3000"}""")
				.andExpect(status().isBadRequest());
	}

	@Test
	void rejectsNulCharactersThatPostgresCannotStore() throws Exception {
		create("""
				{"content": "bad\\u0000text"}""")
				.andExpect(status().isBadRequest());
	}

	@Test
	void rejectsNulCharactersInUpdatesAndIgnoresThemInSearch() throws Exception {
		Long id = repository.save(new Transcription("t", "c", 1)).getId();

		mvc.perform(patch("/api/transcriptions/{id}", id).contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"title": "a\\u0000b"}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.title").exists());
		mvc.perform(get("/api/transcriptions").param("q", "\0"))
				.andExpect(status().isOk());
	}

	private ResultActions create(String json) throws Exception {
		return mvc.perform(post("/api/transcriptions").contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
