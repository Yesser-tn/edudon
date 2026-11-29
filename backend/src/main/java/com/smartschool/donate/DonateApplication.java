package com.smartschool.donate;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
@SpringBootApplication
@EnableScheduling
public class DonateApplication {

	public static void main(String[] args) {
		SpringApplication.run(DonateApplication.class, args);
	}

}
