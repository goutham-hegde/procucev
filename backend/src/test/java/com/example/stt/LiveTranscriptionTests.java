package com.example.stt;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.util.List;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.handler.AbstractWebSocketHandler;

/** Drives the real relay against a stand-in for Gemini, so no API key or network is needed. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
@Import({ TestcontainersConfiguration.class, LiveTranscriptionTests.FakeGeminiConfig.class })
class LiveTranscriptionTests {

	static final int PORT = freePort();

	static final List<String> receivedByGemini = new CopyOnWriteArrayList<>();

	@DynamicPropertySource
	static void properties(DynamicPropertyRegistry registry) {
		registry.add("server.port", () -> PORT);
		registry.add("gemini.api-key", () -> "test-key");
		registry.add("gemini.url", () -> "ws://localhost:" + PORT + "/fake-gemini");
	}

	@Test
	void relaysAudioToGeminiAndTranscriptsBackToTheBrowser() throws Exception {
		LinkedBlockingQueue<String> messages = new LinkedBlockingQueue<>();
		WebSocket browser = HttpClient.newHttpClient()
				.newWebSocketBuilder()
				.buildAsync(URI.create("ws://localhost:" + PORT + "/ws/transcribe"), new WebSocket.Listener() {
					@Override
					public CompletionStage<?> onText(WebSocket ws, CharSequence data, boolean last) {
						messages.add(data.toString());
						ws.request(1);
						return null;
					}
				})
				.get(5, TimeUnit.SECONDS);

		assertThat(next(messages)).contains("\"ready\"");

		browser.sendBinary(java.nio.ByteBuffer.wrap(new byte[] { 1, 2, 3, 4 }), true).get();
		assertThat(next(messages)).contains("\"interim\"", "namaste");

		browser.sendText("{\"type\":\"stop\"}", true).get();
		assertThat(next(messages)).contains("\"final\"", "नमस्ते everyone");
		assertThat(next(messages)).contains("\"done\"");

		assertThat(receivedByGemini).hasSize(3);
		assertThat(receivedByGemini.get(0)).contains("\"setup\"", "inputAudioTranscription", "TEXT");
		assertThat(receivedByGemini.get(1)).contains("AQIDBA==", "audio/pcm;rate=16000");
		assertThat(receivedByGemini.get(2)).contains("audioStreamEnd");
	}

	private static String next(LinkedBlockingQueue<String> messages) throws InterruptedException {
		return messages.poll(10, TimeUnit.SECONDS);
	}

	private static int freePort() {
		try (ServerSocket socket = new ServerSocket(0)) {
			return socket.getLocalPort();
		}
		catch (IOException ex) {
			throw new IllegalStateException(ex);
		}
	}

	@TestConfiguration
	@EnableWebSocket
	static class FakeGeminiConfig {

		@Bean
		WebSocketConfigurer fakeGemini() {
			return registry -> registry.addHandler(new AbstractWebSocketHandler() {
				@Override
				protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
					String text = message.getPayload();
					receivedByGemini.add(text);
					if (text.contains("\"setup\"")) {
						// Gemini may answer with binary frames
						session.sendMessage(new BinaryMessage("{\"setupComplete\":{}}".getBytes()));
					}
					else if (text.contains("audioStreamEnd")) {
						session.sendMessage(new TextMessage(
								"{\"serverContent\":{\"inputTranscription\":{\"text\":\"नमस्ते everyone\"},\"turnComplete\":true}}"));
					}
					else {
						session.sendMessage(new TextMessage(
								"{\"serverContent\":{\"interimInputTranscription\":{\"text\":\"namaste\"}}}"));
					}
				}
			}, "/fake-gemini");
		}

	}

}
