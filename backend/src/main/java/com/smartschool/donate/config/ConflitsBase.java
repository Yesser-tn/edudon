package com.smartschool.donate.config;

import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.server.ResponseStatusException;

/** Two people acted at the same instant and the database let only one through: that is not a crash. */
@ControllerAdvice
public class ConflitsBase {

    @ExceptionHandler({DataIntegrityViolationException.class, ConcurrencyFailureException.class})
    public void conflict(Exception e) {
        throw new ResponseStatusException(HttpStatus.CONFLICT, "Cette action vient d'être faite ou n'est plus possible. Rechargez la page.");
    }
}
