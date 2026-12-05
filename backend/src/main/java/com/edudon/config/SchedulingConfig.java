package com.edudon.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Background jobs (cleanup, availability checks, message reminders). They send real
 * emails, so they can be switched off with JOBS_ENABLED=false on a test copy of the data.
 * They assume a single backend instance: running two would send every reminder twice.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "app.jobs.enabled", havingValue = "true", matchIfMissing = true)
public class SchedulingConfig {
}
