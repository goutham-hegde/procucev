package com.example.stt.live;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * One live transcription session with the Gemini Live API over a WebSocket.
 *
 * @see <a href="https://ai.google.dev/api/live">Live API reference</a>
 */
class GeminiLiveClient implements WebSocket.Listener {

	private static final Logger log = LoggerFactory.getLogger(GeminiLiveClient.class);

	private static final String AUDIO_MIME_TYPE = "audio/pcm;rate=16000";

	private final ObjectMapper json;

	private final TranscriptListener listener;

	private final String model;

	// a message can arrive in several fragments, as text or as binary
	private final ByteArrayOutputStream fragments = new ByteArrayOutputStream();

	// java.net.http allows only one send at a time, so sends are chained
	private CompletableFuture<WebSocket> sends;

	GeminiLiveClient(ObjectMapper json, TranscriptListener listener, String model) {
		this.json = json;
		this.listener = listener;
		this.model = model;
	}

	synchronized void connect(HttpClient http, URI url, String apiKey) {
		URI withKey = URI.create(url + "?key=" + apiKey);
		sends = http.newWebSocketBuilder()
				.connectTimeout(Duration.ofSeconds(10))
				.buildAsync(withKey, this);
		send(Map.of("setup", Map.of(
				"model", "models/" + model,
				"generationConfig", Map.of("responseModalities", List.of("TEXT")),
				// no language codes means automatic detection, including mixed Hindi and English
				"inputAudioTranscription", Map.of())));
		sends.whenComplete((ws, error) -> {
			if (error != null) {
				// log only the type: the message may contain the URL with the key
				log.warn("Could not connect to Gemini: {}", error.getClass().getSimpleName());
				listener.onClosed("Could not connect to the transcription service");
			}
		});
	}

	void sendAudio(byte[] pcm) {
		send(Map.of("realtimeInput", Map.of("audio",
				Map.of("data", Base64.getEncoder().encodeToString(pcm), "mimeType", AUDIO_MIME_TYPE))));
	}

	void endAudio() {
		send(Map.of("realtimeInput", Map.of("audioStreamEnd", true)));
	}

	synchronized void close() {
		if (sends != null) {
			sends.thenAccept(ws -> ws.sendClose(WebSocket.NORMAL_CLOSURE, "done")
					.whenComplete((ignored, error) -> ws.abort()));
		}
	}

	private synchronized void send(Object message) {
		String text = json.writeValueAsString(message);
		sends = sends.thenCompose(ws -> ws.sendText(text, true));
	}

	@Override
	public CompletionStage<?> onText(WebSocket ws, CharSequence data, boolean last) {
		return receive(ws, data.toString().getBytes(StandardCharsets.UTF_8), last);
	}

	@Override
	public CompletionStage<?> onBinary(WebSocket ws, ByteBuffer data, boolean last) {
		byte[] bytes = new byte[data.remaining()];
		data.get(bytes);
		return receive(ws, bytes, last);
	}

	private CompletionStage<?> receive(WebSocket ws, byte[] bytes, boolean last) {
		fragments.writeBytes(bytes);
		if (last) {
			String message = fragments.toString(StandardCharsets.UTF_8);
			fragments.reset();
			try {
				dispatch(json.readTree(message));
			}
			catch (RuntimeException ex) {
				log.warn("Could not handle a message from Gemini", ex);
			}
		}
		ws.request(1);
		return null;
	}

	private void dispatch(JsonNode message) {
		if (message.has("setupComplete")) {
			listener.onReady();
			return;
		}
		JsonNode content = message.path("serverContent");
		String interim = content.path("interimInputTranscription").path("text").asString("");
		if (!interim.isEmpty()) {
			listener.onInterim(interim);
		}
		String settled = content.path("inputTranscription").path("text").asString("");
		if (!settled.isEmpty()) {
			listener.onFinal(settled);
		}
		if (content.path("turnComplete").asBoolean(false)) {
			listener.onTurnComplete();
		}
	}

	@Override
	public CompletionStage<?> onClose(WebSocket ws, int statusCode, String reason) {
		if (statusCode != WebSocket.NORMAL_CLOSURE) {
			log.warn("Gemini closed the session: {} {}", statusCode, reason);
			listener.onClosed("The transcription service ended the session");
		}
		else {
			listener.onClosed("");
		}
		return null;
	}

	@Override
	public void onError(WebSocket ws, Throwable error) {
		log.warn("Gemini connection error: {}", error.getClass().getSimpleName());
		listener.onClosed("Lost the connection to the transcription service");
	}

}
