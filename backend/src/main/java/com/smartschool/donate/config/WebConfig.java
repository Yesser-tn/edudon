package com.smartschool.donate.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${UPLOADS_PATH:./uploads/}")
    private String uploadsPath;

    /** Serves uploaded donation photos at /uploads/**. */
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String location = uploadsPath.endsWith("/") ? uploadsPath : uploadsPath + "/";
        registry.addResourceHandler("/uploads/**")
            .addResourceLocations("file:" + location);
    }
}
