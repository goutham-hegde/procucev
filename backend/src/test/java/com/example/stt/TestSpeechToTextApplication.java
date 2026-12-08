package com.example.stt;

import org.springframework.boot.SpringApplication;

public class TestSpeechToTextApplication {

	public static void main(String[] args) {
		SpringApplication.from(SpeechToTextApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
