package com.example.stt.live;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
class WebSocketConfig implements WebSocketConfigurer {

	private final TranscribeWebSocketHandler handler;

	private final String[] allowedOrigins;

	WebSocketConfig(TranscribeWebSocketHandler handler,
			@Value("${app.allowed-origins:http://localhost:5173}") String[] allowedOrigins) {
		this.handler = handler;
		this.allowedOrigins = allowedOrigins;
	}

	@Override
	public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
		// the app's own origin is always allowed; this adds the Vite dev server
		registry.addHandler(handler, "/ws/transcribe").setAllowedOrigins(allowedOrigins);
	}

}
