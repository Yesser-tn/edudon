package com.smartschool.donate.config;

import java.util.Map;
import java.util.Objects;

import org.springframework.boot.web.error.ErrorAttributeOptions;
import org.springframework.boot.web.servlet.error.DefaultErrorAttributes;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.validation.BindingResult;
import org.springframework.web.context.request.WebRequest;

import com.smartschool.donate.service.Traductions;

/** Error messages in the language of the request (Accept-Language). */
@Component
public class ErreursTraduites extends DefaultErrorAttributes {

    @Override
    public Map<String, Object> getErrorAttributes(WebRequest request, ErrorAttributeOptions options) {
        Map<String, Object> attributes = super.getErrorAttributes(request, options);
        Throwable error = getError(request);
        if (attributes.get("message") instanceof String message) {
            // Only messages written for members go out; others describe code or SQL.
            if (error != null && !(error instanceof ResponseStatusException) && !(error instanceof BindingResult)
                && !(error instanceof AccessDeniedException) && !(error instanceof AuthenticationException)) {
                message = error instanceof MaxUploadSizeExceededException ? "Image trop volumineuse (max 10 Mo)"
                    : Integer.valueOf(500).equals(attributes.get("status")) ? "Une erreur est survenue. Réessayez dans un instant."
                    : "Les informations saisies ne sont pas valides";
            }
            // "Validation failed for object…" is meant for developers: show what the field says instead.
            if (getError(request) instanceof BindingResult result) {
                message = result.getAllErrors().stream().map(e -> e.getDefaultMessage()).filter(Objects::nonNull)
                    .findFirst().orElse("Les informations saisies ne sont pas valides");
            }
            attributes.put("message", Traductions.pour(request.getLocale(), message));
        }
        return attributes;
    }
}
