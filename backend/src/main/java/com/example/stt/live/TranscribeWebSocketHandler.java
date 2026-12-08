package com.example.stt.live;

import java.io.IOException;
import java.net.http.HttpClient;
import java.nio.ByteBuffer;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

import jakarta.annotation.PreDestroy;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.AbstractWebSocketHandler;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import tools.jackson.databind.ObjectMapper;

/**
 * Bridges a browser and Gemini, so that the API key never leaves the server.
 * <p>
 * Browser to server: binary frames of 16 kHz 16-bit mono PCM, then {@code {"type":"stop"}}.
 * Server to browser: {@code ready}, {@code interim}, {@code final}, {@code error} and {@code done}.
 */
@Component
@EnableConfigurationProperties(GeminiProperties.class)
public class TranscribeWebSocketHandler extends AbstractWebSocketHandler {

	private static final Logger log = LoggerFactory.getLogger(TranscribeWebSocketHandler.class);

	// the transcription model accepts at most 10 minutes, so stop a little earlier
	private static final Duration MAX_RECORDING = Duration.ofSeconds(9 * 60 + 30);

	// Gemini sends no "last transcript" marker, so after a stop we wait for it to go quiet
	private static final Duration STOP_TIMEOUT = Duration.ofSeconds(5);

	private static final Duration QUIET_PERIOD = Duration.ofMillis(1200);

	// used when everything heard so far is already final
	private static final Duration SETTLED_STOP_TIMEOUT = Duration.ofSeconds(2);

	private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(15);

	private final ObjectMapper json;

	private final GeminiProperties gemini;

	private final Semaphore slots;

	private final HttpClient http = HttpClient.newHttpClient();

	private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();

	private final Map<String, Recording> recordings = new ConcurrentHashMap<>();

	public TranscribeWebSocketHandler(ObjectMapper json, GeminiProperties gemini,
			@Value("${app.max-live-sessions:3}") int maxSessions) {
		this.json = json;
		this.gemini = gemini;
		this.slots = new Semaphore(maxSessions);
	}

	@Override
	public void afterConnectionEstablished(WebSocketSession session) {
		WebSocketSession browser = new ConcurrentWebSocketSessionDecorator(session, 5_000, 256 * 1024);
		if (gemini.apiKey() == null || gemini.apiKey().isBlank()) {
			reject(browser, "The server has no Gemini API key configured");
			return;
		}
		if (!slots.tryAcquire()) {
			reject(browser, "Too many people are recording right now. Please try again shortly");
			return;
		}
		Recording recording = new Recording(browser);
		recordings.put(session.getId(), recording);
		recording.start();
	}

	@Override
	protected void handleBinaryMessage(WebSocketSession session, BinaryMessage message) {
		Recording recording = recordings.get(session.getId());
		if (recording != null) {
			ByteBuffer payload = message.getPayload();
			byte[] pcm = new byte[payload.remaining()];
			payload.get(pcm);
			recording.audio(pcm);
		}
	}

	@Override
	protected void handleTextMessage(WebSocketSession session, TextMessage message) {
		Recording recording = recordings.get(session.getId());
		if (recording != null && message.getPayload().contains("\"stop\"")) {
			recording.stop();
		}
	}

	@Override
	public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
		Recording recording = recordings.remove(session.getId());
		if (recording != null) {
			recording.release();
			slots.release();
		}
	}

	@PreDestroy
	void shutdown() {
		scheduler.shutdownNow();
		http.shutdownNow();
	}

	private void reject(WebSocketSession browser, String reason) {
		send(browser, Map.of("type", "error", "message", reason));
		close(browser);
	}

	private void send(WebSocketSession browser, Map<String, String> message) {
		try {
			if (browser.isOpen()) {
				browser.sendMessage(new TextMessage(json.writeValueAsString(message)));
			}
		}
		catch (IOException | RuntimeException ex) {
			log.debug("Could not send to the browser", ex);
		}
	}

	private void close(WebSocketSession browser) {
		try {
			browser.close(CloseStatus.NORMAL);
		}
		catch (IOException ex) {
			log.debug("Could not close the browser connection", ex);
		}
	}

	/** State of one browser connection and its Gemini session. */
	private final class Recording implements TranscriptListener {

		private final WebSocketSession browser;

		private final GeminiLiveClient client;

		private ScheduledFuture<?> timeLimit;

		private ScheduledFuture<?> finishTimer;

		private ScheduledFuture<?> readyTimer;

		private boolean stopping;

		// true while there is interim text that has not become final
		private boolean unsettled;

		private boolean finished;

		Recording(WebSocketSession browser) {
			this.browser = browser;
			this.client = new GeminiLiveClient(json, this, gemini.model());
		}

		synchronized void start() {
			client.connect(http, gemini.url(), gemini.apiKey().strip());
			timeLimit = scheduler.schedule(this::stop, MAX_RECORDING.toSeconds(), TimeUnit.SECONDS);
			readyTimer = scheduler.schedule(() -> onClosed("The transcription service did not respond"),
					CONNECT_TIMEOUT.toSeconds(), TimeUnit.SECONDS);
		}

		synchronized void audio(byte[] pcm) {
			if (!stopping && !finished) {
				client.sendAudio(pcm);
			}
		}

		synchronized void stop() {
			if (!stopping && !finished) {
				stopping = true;
				client.endAudio();
				finishAfter(unsettled ? STOP_TIMEOUT : SETTLED_STOP_TIMEOUT);
			}
		}

		@Override
		public synchronized void onReady() {
			readyTimer.cancel(false);
			send(browser, Map.of("type", "ready"));
		}

		@Override
		public synchronized void onInterim(String text) {
			unsettled = true;
			send(browser, Map.of("type", "interim", "text", text));
			if (stopping) {
				finishAfter(STOP_TIMEOUT);
			}
		}

		@Override
		public synchronized void onFinal(String text) {
			unsettled = false;
			send(browser, Map.of("type", "final", "text", text));
			if (stopping) {
				finishAfter(QUIET_PERIOD);
			}
		}

		@Override
		public synchronized void onTurnComplete() {
			if (stopping) {
				finishAfter(QUIET_PERIOD);
			}
		}

		@Override
		public synchronized void onClosed(String reason) {
			if (finished) {
				return;
			}
			if (!stopping && !reason.isEmpty()) {
				send(browser, Map.of("type", "error", "message", reason));
			}
			finish();
		}

		private synchronized void finishAfter(Duration delay) {
			if (finished) {
				return;
			}
			if (finishTimer != null) {
				finishTimer.cancel(false);
			}
			finishTimer = scheduler.schedule(this::finish, delay.toMillis(), TimeUnit.MILLISECONDS);
		}

		private synchronized void finish() {
			if (!finished) {
				send(browser, Map.of("type", "done"));
				release();
				TranscribeWebSocketHandler.this.close(browser);
			}
		}

		synchronized void release() {
			finished = true;
			if (timeLimit != null) {
				timeLimit.cancel(false);
			}
			if (readyTimer != null) {
				readyTimer.cancel(false);
			}
			if (finishTimer != null) {
				finishTimer.cancel(false);
			}
			client.close();
		}

	}

}
